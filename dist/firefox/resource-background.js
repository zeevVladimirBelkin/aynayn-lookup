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
import { ResourceManager } from "./vendor/web-resource-manager/index.js";
import { RESOURCE_DEFINITIONS } from "./resources.js";
let manager;
function getManager() {
  return manager ??= new ResourceManager({
    manifestUrl: "https://raw.githubusercontent.com/zeevVladimirBelkin/aynayn-helper-site/main/docs/data/resource-manifest.json",
    storageName: "aynayn-resources",
    supported: r => Object.hasOwn(RESOURCE_DEFINITIONS,r.id) && r.formatVersion === RESOURCE_DEFINITIONS[r.id].formatVersion,
    getPolicy: async () => {
      const p = await AynAyn.loadPreferences();
      const defer = p.respectDataSaving && p.fakeDataSaving === true;
      return {automaticDownloads:p.automaticDownloads && !defer,automaticUpdates:p.automaticUpdates && !defer,respectDataSaving:p.respectDataSaving};
    }
  });
}
const progress = new Map();
const targets = new Map();
const controls = new Map();
const resourceKey = id => "resource:" + id;
const holdKey = id => "resource-hold:" + id;
const descriptorKey = d => d ? JSON.stringify([d.version,d.sha256]) : null;

// Serialize control operations, not the actual transfer. Pause/Delete must
// remain responsive while a download is running.
async function control(id, operation) {
  const previous = controls.get(id) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(operation);
  controls.set(id,current);
  try { return await current; }
  finally { if (controls.get(id) === current) controls.delete(id); }
}

function startTransfer(m, id, descriptor, automatic) {
  if (m.jobs.has(id)) return {job:m.jobs.get(id).promise};
  targets.set(id,descriptor);
  const job = m.transfer(id,automatic);
  job.finally(() => {
    if (targets.get(id) === descriptor) targets.delete(id);
  }).catch(() => {});
  return {job};
}

async function listResources(m) {
  return Promise.all((await m.manifest()).filter(m.supported).map(async descriptor => {
    const id = descriptor.id;
    const record = await m.storage.get(resourceKey(id)) ?? {};
    const hold = await m.storage.get(holdKey(id));
    const active = record.active;
    const running = m.jobs.has(id);
    const target = running ? targets.get(id) ?? descriptor : descriptor;
    const key = descriptorKey(target);
    const partial = descriptorKey(record.partial?.descriptor) === key ? record.partial : null;
    const paused = hold?.key === key && hold.reason === "paused";
    const installed = active ? {
      key:descriptorKey(active.descriptor), version:active.descriptor.version, size:active.blob.size
    } : null;
    const pending = running || !installed || installed.key !== key ? {
      key, version:target.version, size:target.size,
      loaded:running ? progress.get(id)?.loaded ?? partial?.blob.size ?? 0 : partial?.blob.size ?? 0,
      state:running ? "downloading" : partial || paused ? "paused" : "available"
    } : null;
    return {id,installed,pending};
  }));
}

export async function handleResource(message) {
  const m = getManager();
  if (!m.aynaynListening) {
    m.aynaynListening = true;
    m.addEventListener("progress", e => progress.set(e.detail.id,e.detail));
    m.addEventListener("state", e => { if (!m.jobs.has(e.detail.id)) progress.delete(e.detail.id); });
  }
  const {action,id,key} = message;
  if (action === "busy") return m.jobs.size > 0;
  if (action === "list") return listResources(m);
  if (action === "checkForUpdates") {
    // Do not let a concurrent cached list request swallow a forced check.
    if (m.manifestJob) await m.manifestJob.catch(() => {});
    await m.manifest(true);
    return listResources(m);
  }
  if (!Object.hasOwn(RESOURCE_DEFINITIONS,id)) throw Error("Unknown resource");
  if (action === "installedKey") {
    const active = (await m.storage.get(resourceKey(id)))?.active;
    return active && m.supported(active.descriptor) ? descriptorKey(active.descriptor) : null;
  }
  if (action === "downloadStatus") {
    const record = await m.storage.get(resourceKey(id)) ?? {};
    const target = targets.get(id);
    const current = progress.get(id);
    const active = record.active && m.supported(record.active.descriptor) ? record.active : null;
    const hold = await m.storage.get(holdKey(id));
    return {
      installedKey: descriptorKey(active?.descriptor),
      busy: m.jobs.has(id),
      allowed: await m.allowed(Boolean(active)),
      held: Boolean(record.partial || hold),
      loaded: current?.loaded ?? record.partial?.blob.size ?? 0,
      total: current?.total ?? target?.size ?? record.partial?.descriptor.size ?? 0
    };
  }
  if (action === "load") return m.load(id,{allowDownload:false,allowUpdate:false});
  const result = await control(id,async () => {
    const storage = m.storage;
    const record = await storage.get(resourceKey(id)) ?? {};
    if (action === "loadOnDemand") {
      const active = record.active && m.supported(record.active.descriptor);
      if (m.jobs.has(id) || !await m.allowed(Boolean(active))) return null;
      const descriptor = await m.descriptor(id);
      const targetKey = descriptorKey(descriptor);
      if (descriptorKey(record.active?.descriptor) === targetKey ||
          descriptorKey(record.partial?.descriptor) === targetKey ||
          (await storage.get(holdKey(id)))?.key === targetKey) return null;
      return startTransfer(m,id,descriptor,true);
    }
    if (["download","resume","update"].includes(action)) {
      const descriptor = await m.descriptor(id);
      await storage.remove(holdKey(id));
      return startTransfer(m,id,descriptor,false);
    }
    if (action === "pause" || action === "removePending") {
      const target = targets.get(id) ?? record.partial?.descriptor ?? await m.descriptor(id);
      const targetKey = descriptorKey(target);
      if (key && key !== targetKey) return null;
      if (!m.jobs.has(id) && descriptorKey(record.active?.descriptor) === targetKey) return null;
      await storage.put(holdKey(id),{key:targetKey,reason:action === "pause" ? "paused" : "deleted"});
      await m.pause(id);
      if (action === "removePending") {
        const current = await storage.get(resourceKey(id)) ?? {};
        if (descriptorKey(current.partial?.descriptor) === targetKey) {
          delete current.partial;
          if (current.active) await storage.put(resourceKey(id),current);
          else await storage.remove(resourceKey(id));
        }
      }
      return null;
    }
    if (action === "removeInstalled" || action === "remove") {
      if (!record.active || (key && key !== descriptorKey(record.active.descriptor))) return null;
      const target = targets.get(id);
      const running = m.jobs.has(id);
      // The library checkpoints an entire record. Stop that writer before
      // removing the active blob, then continue the same pending transfer.
      await m.pause(id);
      const current = await storage.get(resourceKey(id)) ?? {};
      if (descriptorKey(current.active?.descriptor) === descriptorKey(record.active.descriptor)) {
        delete current.active;
        if (current.partial) await storage.put(resourceKey(id),current);
        else await storage.remove(resourceKey(id));
        m.decoded.delete(id);
      }
      if (running && target && descriptorKey(current.active?.descriptor) !== descriptorKey(target)) {
        return startTransfer(m,id,target,false);
      }
      return null;
    }
    throw Error("Unknown resource action");
  });
  try { await result?.job; }
  catch (error) { if (error.name !== "AbortError") throw error; }
  return null;
}
