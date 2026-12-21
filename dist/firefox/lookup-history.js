/*
SPDX-License-Identifier: CPAL-1.0

The contents of this file are subject to the Common Public Attribution
License Version 1.0 (the “License”); you may not use this file except in
compliance with the License. You may obtain a copy of the License at
https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
Public License Version 1.1 but Sections 14 and 15 have been added to cover
use of software over a computer network and provide for limited attribution
for the Original Developer.
In addition, Exhibit A has been modified to be consistent with Exhibit B.

Software distributed under the License is distributed on an “AS IS” basis,
WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
the specific language governing rights and limitations under the License.

The Original Code is AynAyn Lookup.
The Initial Developer of the Original Code is Zeev Belkin. All portions of
the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
Zeev Belkin. All Rights Reserved.
*/
import { AynAyn } from "./common-module.js";

// Only the background context opens this database. In hosted mode a result
// iframe can have a different storage partition from the extension worker.
const DB_NAME = "aynayn-lookup-history";
const STORE = "entries";
const META = "metadata";
const UNSTARRED_LIMIT = 256;
let database;
let initialization;

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      const entries = db.createObjectStore(STORE, { keyPath: "id" });
      entries.createIndex("lookupKey", "lookupKey", { unique: true });
      entries.createIndex("order", "order", { unique: true });
      // Starred records have no key in this index.
      entries.createIndex("unstarredOrder", "unstarredOrder");
      db.createObjectStore(META);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = initialization = undefined;
      };
      resolve(db);
    };
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function transaction(db, stores, mode, work) {
  const tx = db.transaction(stores, mode);
  const completed = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error("History transaction aborted"));
    tx.onerror = () => reject(tx.error || new Error("History transaction failed"));
  });
  completed.catch(() => {});
  try {
    const value = await work(tx);
    await completed;
    return value;
  } catch (error) {
    try { tx.abort(); } catch { /* Already complete or aborted. */ }
    await completed.catch(() => {});
    throw error;
  }
}

function newRecord(entry, order) {
  const note = typeof entry.note === "string" ? entry.note : "";
  const starred = entry.starred === true || !!note.trim();
  const record = {
    ...entry, id: crypto.randomUUID(), lookupKey: AynAyn.lookupHistoryKey(entry),
    createdAt: entry.updatedAt, modifiedAt: entry.updatedAt, starred, note
  };
  setOrder(record, order);
  return record;
}

function setOrder(record, order) {
  record.order = order;
  if (record.starred) delete record.unstarredOrder;
  else record.unstarredOrder = order;
}

async function nextOrder(meta) {
  const order = (await requestResult(meta.get("order")) || 0) + 1;
  await requestResult(meta.put(order, "order"));
  return order;
}

async function migrate(db) {
  const storage = AynAyn.rawApi.storage.local;
  const { lookupHistory } = await storage.get("lookupHistory");
  await transaction(db, [STORE, META], "readwrite", async tx => {
    const meta = tx.objectStore(META);
    const entries = tx.objectStore(STORE);
    if (await requestResult(meta.get("legacyMigrated"))) return;
    // Reverse the old newest-first list to preserve its exact recency order.
    for (const entry of AynAyn.sanitizeHistoryEntries(lookupHistory).reverse()) {
      if (await requestResult(entries.index("lookupKey").getKey(AynAyn.lookupHistoryKey(entry)))) continue;
      await requestResult(entries.add(newRecord(entry, await nextOrder(meta))));
    }
    await requestResult(meta.put(true, "legacyMigrated"));
  });
  // The marker and imported records commit atomically. A restart between
  // commit and remove cannot duplicate, resurrect or overwrite old records.
  if (lookupHistory !== undefined) {
    try { await storage.remove("lookupHistory"); }
    catch (error) { console.warn("Unable to remove migrated history:", error); }
  }
}

export function initializeLookupHistory() {
  return initialization ??= openDatabase().then(async db => {
    await migrate(db);
    return db;
  }).catch(error => {
    initialization = undefined;
    throw error;
  });
}

async function historyTransaction(stores, mode, work) {
  return transaction(await initializeLookupHistory(), stores, mode, work);
}

function fromNewest(index, firstOnly = false) {
  return new Promise((resolve, reject) => {
    const result = [];
    const request = index.openCursor(null, "prev");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) resolve(firstOnly ? undefined : result);
      else if (firstOnly) resolve(cursor.value);
      else {
        result.push(cursor.value);
        cursor.continue();
      }
    };
  });
}

export function loadHistory() {
  return historyTransaction(STORE, "readonly", tx =>
    fromNewest(tx.objectStore(STORE).index("order")));
}

export function latestHistoryEntry() {
  return historyTransaction(STORE, "readonly", tx =>
    fromNewest(tx.objectStore(STORE).index("order"), true));
}

async function notifyChanged() {
  // Signal other result windows via storage.onChanged, including hosted
  // documents. The data itself never goes back into storage.local.
  try { await AynAyn.rawApi.storage.local.set({ lookupHistoryRevision: crypto.randomUUID() }); }
  catch (error) { console.warn("Unable to notify history listeners:", error); }
}

async function rememberEntry(input) {
  const [entry] = AynAyn.sanitizeHistoryEntries([input]);
  if (!entry) return false;
  await historyTransaction([STORE, META], "readwrite", async tx => {
    const entries = tx.objectStore(STORE);
    const meta = tx.objectStore(META);
    const previous = await requestResult(entries.index("lookupKey").get(AynAyn.lookupHistoryKey(entry)));
    const order = await nextOrder(meta);
    const record = previous ? {
      ...previous, ...entry, id: previous.id, lookupKey: previous.lookupKey,
      createdAt: previous.createdAt, starred: previous.starred, note: previous.note,
      modifiedAt: new Date().toISOString()
    } : newRecord(entry, order);
    setOrder(record, order);
    await requestResult(entries.put(record));
    // Only a lookup triggers cleanup, including a repeat lookup. The index
    // contains no starred records, so the size of that collection is irrelevant.
    const keys = await requestResult(entries.index("unstarredOrder").getAllKeys());
    for (const id of keys.slice(0, Math.max(0, keys.length - UNSTARRED_LIMIT))) {
      await requestResult(entries.delete(id));
    }
  });
  await notifyChanged();
  return true;
}

function applyEntryChanges(record, changes) {
  if (typeof changes.starred === "boolean") record.starred = changes.starred;
  if (typeof changes.note === "string") {
    record.note = changes.note;
    if (record.note.trim()) record.starred = true;
  }
  record.modifiedAt = new Date().toISOString();
  // Preserve recency and allow temporarily exceeding the unstarred limit.
  setOrder(record, record.order);
}

// The current lookup might have been removed by an import or explicit
// deletion. Starring it restores that exact lookup, without triggering
// lookup-time retention. Match by key, not a possibly stale imported id.
async function setEntryStarred(input, starred) {
  const [entry] = AynAyn.sanitizeHistoryEntries([input]);
  if (!entry || typeof starred !== "boolean") throw new Error("Invalid history star operation");
  const changed = await historyTransaction([STORE, META], "readwrite", async tx => {
    const store = tx.objectStore(STORE);
    const existing = await requestResult(store.index("lookupKey").get(AynAyn.lookupHistoryKey(entry)));
    if (!existing && !starred) return false;
    const record = existing || newRecord({ ...entry, starred }, await nextOrder(tx.objectStore(META)));
    applyEntryChanges(record, { starred });
    await requestResult(store.put(record));
    return true;
  });
  if (changed) await notifyChanged();
  return changed;
}

async function updateEntry(id, changes) {
  const changed = await historyTransaction(STORE, "readwrite", async tx => {
    const entries = tx.objectStore(STORE);
    const record = await requestResult(entries.get(id));
    if (!record) return false;
    applyEntryChanges(record, changes);
    await requestResult(entries.put(record));
    return true;
  });
  if (changed) await notifyChanged();
  return changed;
}

async function deleteEntry(id) {
  await historyTransaction(STORE, "readwrite", tx =>
    requestResult(tx.objectStore(STORE).delete(id)));
  await notifyChanged();
  return true;
}

const BACKUP_FORMAT = "aynayn-lookup-history";
const BACKUP_VERSION = 1;

async function exportHistory() {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, entries: await loadHistory() };
}

// Validate the entire backup before creating a write transaction. Storage
// keys are derived again rather than trusting arbitrary imported index values.
function validateBackup(backup) {
  if (!backup || backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION ||
      !Array.isArray(backup.entries)) {
    throw new Error("Unsupported or invalid AynAyn history backup.");
  }
  const equivalent = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" ||
        Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every(key => Object.hasOwn(b, key) && equivalent(a[key], b[key]));
  };
  return backup.entries.map((row, index) => {
    const invalid = () => new Error("Invalid history entry " + (index + 1) + ".");
    if (!row || typeof row !== "object" || Array.isArray(row)) throw invalid();
    const { id, order, lookupKey, unstarredOrder, createdAt, modifiedAt, ...fields } = row;
    if (typeof id !== "string" || !id || !Number.isSafeInteger(order) || order < 1 ||
        (fields.starred ? unstarredOrder !== undefined : unstarredOrder !== order) ||
        ![createdAt, modifiedAt, fields.updatedAt].every(value =>
          typeof value === "string" && Number.isFinite(Date.parse(value)))) throw invalid();
    const [entry] = AynAyn.sanitizeHistoryEntries([fields]);
    if (!entry || !equivalent(fields, entry) || lookupKey !== AynAyn.lookupHistoryKey(entry)) throw invalid();
    return { ...entry, id, order, lookupKey, createdAt, modifiedAt };
  });
}

function combineHistory(existing, incoming) {
  const recent = Date.parse(incoming.updatedAt) > Date.parse(existing.updatedAt) ? incoming : existing;
  const older = recent === incoming ? existing : incoming;
  const note = existing.note.trim() ? existing.note : incoming.note.trim() ? incoming.note : existing.note;
  return {
    ...older, ...recent, id: existing.id, lookupKey: existing.lookupKey,
    createdAt: Date.parse(existing.createdAt) <= Date.parse(incoming.createdAt) ? existing.createdAt : incoming.createdAt,
    modifiedAt: Date.parse(existing.modifiedAt) >= Date.parse(incoming.modifiedAt) ? existing.modifiedAt : incoming.modifiedAt,
    note, starred: existing.starred || incoming.starred || (!existing.note.trim() && !!incoming.note.trim())
  };
}

async function importHistory(backup, mode) {
  if (mode !== "merge" && mode !== "replace") throw new Error("Invalid import mode.");
  const incoming = validateBackup(backup).sort((a, b) => b.order - a.order);
  const count = await historyTransaction([STORE, META], "readwrite", async tx => {
    const store = tx.objectStore(STORE);
    const meta = tx.objectStore(META);
    const existing = mode === "merge" ? await fromNewest(store.index("order")) : [];
    const byKey = new Map(existing.map(row => [row.lookupKey, row]));
    const usedIds = new Set(existing.map(row => row.id));
    for (const row of incoming) {
      const previous = byKey.get(row.lookupKey);
      if (previous) byKey.set(row.lookupKey, combineHistory(previous, row));
      else {
        while (usedIds.has(row.id)) row.id = crypto.randomUUID();
        usedIds.add(row.id);
        byKey.set(row.lookupKey, row);
      }
    }
    // In replacement mode keep the backup's recency order. For merge,
    // interleave the two histories by their last lookup timestamps.
    const rows = [...byKey.values()];
    if (mode === "merge") rows.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    await requestResult(store.clear());
    let order = 0;
    // A regular restore keeps even sparse internal order values, so a
    // fresh export after replacement is identical to the original backup.
    const preserveOrder = mode === "replace" &&
      new Set(rows.map(row => row.order)).size === rows.length &&
      rows.every(row => row.order < Number.MAX_SAFE_INTEGER);
    for (const row of rows.reverse()) {
      const next = preserveOrder ? row.order : order + 1;
      setOrder(row, next);
      order = Math.max(order, next);
      await requestResult(store.add(row));
    }
    await requestResult(meta.put(order, "order"));
    return rows.length;
  });
  await notifyChanged();
  return count;
}

async function clearHistory() {
  // currentLookup is the persisted active result, independent of imported
  // history and its recency order. Use the same normalized identity as remember.
  const lookup = await AynAyn.loadLookup();
  const [active] = AynAyn.sanitizeHistoryEntries(lookup?.text ? [{
    text: lookup.text,
    wordContext: lookup.wordContext,
    sourceUrl: lookup.source?.url,
    sourceTitle: lookup.source?.title,
    sourceDescription: lookup.sourceDescription || (lookup.source?.title ? "From " + lookup.source.title : ""),
    updatedAt: lookup.updatedAt
  }] : []);
  const retained = await historyTransaction([STORE, META], "readwrite", async tx => {
    const store = tx.objectStore(STORE);
    const meta = tx.objectStore(META);
    const current = active && await requestResult(store.index("lookupKey").get(AynAyn.lookupHistoryKey(active)));
    await requestResult(store.clear());
    // Keep every field of the existing row (including its id, dates, star
    // and note). If a replacement import removed it, restore the active lookup
    // itself rather than accidentally retaining an unrelated history entry.
    const record = current || (active && newRecord(active, 1));
    if (record) await requestResult(store.add(record));
    await requestResult(meta.put(record?.order || 0, "order"));
    return !!record;
  });
  await notifyChanged();
  return retained;
}

export async function handleHistory(message) {
  switch (message.action) {
    case "list": return loadHistory();
    case "export": return exportHistory();
    case "import": return importHistory(message.backup, message.mode);
    case "clear": return clearHistory();
    case "remember": return rememberEntry(message.entry);
    case "star": return setEntryStarred(message.entry, message.starred);
    case "note": {
      const [entry] = AynAyn.sanitizeHistoryEntries([message.entry]);
      if (!entry || typeof message.note !== "string") throw new Error("Invalid note");
      await historyTransaction([STORE, META], "readwrite", async tx => {
        const store = tx.objectStore(STORE);
        const record = await requestResult(store.index("lookupKey").get(AynAyn.lookupHistoryKey(entry))) ||
          newRecord(entry, await nextOrder(tx.objectStore(META)));
        applyEntryChanges(record, { note: message.note });
        await requestResult(store.put(record));
      });
      await notifyChanged();
      return true;
    }
    case "update":
      if (typeof message.id === "string") return updateEntry(message.id, message.changes || {});
      break;
    case "delete":
      if (typeof message.id === "string") return deleteEntry(message.id);
      break;
  }
  throw new Error("Invalid history operation");
}
