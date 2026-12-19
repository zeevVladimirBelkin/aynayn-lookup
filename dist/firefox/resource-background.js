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
import { SANDHI_RESOURCE } from "./resources.js";
let manager;
function getManager() {
  return manager ??= new ResourceManager({
    manifestUrl: "https://raw.githubusercontent.com/zeevVladimirBelkin/aynayn-helper-site/main/docs/data/resource-manifest.json",
    storageName: "aynayn-resources",
    supported: r => r.id === SANDHI_RESOURCE && r.formatVersion === 1,
    getPolicy: async () => {
      const p = await AynAyn.loadPreferences();
      return {automaticDownloads:p.automaticDownloads,automaticUpdates:p.automaticUpdates,respectDataSaving:p.respectDataSaving};
    }
  });
}
const progress = new Map();
export async function handleResource(message) {
  const m = getManager();
  if (!m.aynaynListening) {
    m.aynaynListening = true;
    m.addEventListener("progress", e => progress.set(e.detail.id,e.detail));
    m.addEventListener("state", e => { if (!m.jobs.has(e.detail.id)) progress.delete(e.detail.id); });
  }
  const {action,id} = message;
  if (action === "busy") return m.jobs.size > 0;
  if (action === "list") return Promise.all((await m.list()).map(async r => {
    const active = r.installedVersion
      ? (await m.storage.get("resource:" + r.id))?.active : undefined;
    const installedSize = active?.descriptor.version === r.installedVersion
      ? active?.blob.size : undefined;
    return {...r,installedSize,...progress.get(r.id)};
  }));
  if (action === "checkForUpdates") return m.checkForUpdates();
  if (id !== SANDHI_RESOURCE) throw Error("Unknown resource");
  if (action === "installedKey") {
    const active = (await m.storage.get("resource:" + id))?.active;
    return active && m.supported(active.descriptor)
      ? JSON.stringify([active.descriptor.version, active.descriptor.sha256]) : null;
  }
  if (action === "load") return m.load(id,{allowDownload:false,allowUpdate:false});
  if (action === "loadOnDemand") {
    const record = await m.storage.get("resource:" + id);
    // A paused transfer must remain paused until explicitly resumed.
    if (!record?.active && record?.partial && !m.jobs.has(id)) return null;
    if (!record?.active && m.jobs.has(id)) await m.jobs.get(id).promise;
    if (!record?.active && !await m.allowed(false)) return null;
    await m.transfer(id,true);
    return true;
  }
  if (["download","resume","pause","update","remove"].includes(action)) return m[action](id);
  throw Error("Unknown resource action");
}
