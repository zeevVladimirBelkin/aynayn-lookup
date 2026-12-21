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

async function updateEntry(id, changes) {
  const changed = await historyTransaction(STORE, "readwrite", async tx => {
    const entries = tx.objectStore(STORE);
    const record = await requestResult(entries.get(id));
    if (!record) return false;
    if (typeof changes.starred === "boolean") record.starred = changes.starred;
    if (typeof changes.note === "string") {
      record.note = changes.note;
      if (record.note.trim()) record.starred = true;
    }
    record.modifiedAt = new Date().toISOString();
    // Preserve recency and allow temporarily exceeding the unstarred limit.
    setOrder(record, record.order);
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

export async function handleHistory(message) {
  switch (message.action) {
    case "list": return loadHistory();
    case "remember": return rememberEntry(message.entry);
    case "update":
      if (typeof message.id === "string") return updateEntry(message.id, message.changes || {});
      break;
    case "delete":
      if (typeof message.id === "string") return deleteEntry(message.id);
      break;
  }
  throw new Error("Invalid history operation");
}
