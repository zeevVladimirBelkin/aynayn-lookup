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
import { resourceCommand } from "../resources.js";
function versionLabel(version) {
  // Older manifests used Git commit hashes as version identifiers.
  return version.replace(/^[a-f0-9]{40}(?:-|$)/i, "legacy ").trim();
}
function formatVersion(version, size) {
  return versionLabel(version) + (Number.isFinite(size)
    ? " (" + (size / 1048576).toFixed(1) + " MiB)" : "");
}
export function attachDownloads(panel) {
  const root = document.createElement("section");
  panel.querySelector(".option-group").append(root);
  const title = document.createElement("h3");
  title.textContent = "Downloadable datasets";
  const status = document.createElement("p");
  status.setAttribute("role","status");
  const rows = document.createElement("div");
  const check = document.createElement("button");
  check.type = "button"; check.textContent = "Check for updates";
  root.append(title,check,status,rows);
  let refreshing = false;
  let last = "";
  async function refresh() {
    if (panel.hidden || refreshing) return;
    refreshing = true;
    try {
      const list = await resourceCommand("list");
      const signature = JSON.stringify(list);
      if (signature === last) return;
      last = signature;
      rows.replaceChildren();
      for (const r of list) {
        const row = document.createElement("section");
        const name = document.createElement("p");
        name.textContent = "Sanskrit Sandhi Index \u2014 " + r.state;
        const bar = document.createElement("progress");
        bar.max = (r.state === "outdated" ? r.installedSize : r.total) || 1;
        bar.value = r.loaded;
        bar.style.marginInlineEnd = "8px";
        const versions = document.createElement("p");
        versions.style.overflowWrap = "anywhere";
        versions.style.fontSize = "0.9em";
        const installed = r.installedVersion;
        const available = r.descriptor?.version;
        const labels = [];
        if (installed) labels.push("Installed: " + formatVersion(installed, r.installedSize));
        if (available && (available !== installed || r.state === "outdated"))
          labels.push("Available: " + formatVersion(available, r.descriptor.size));
        versions.textContent = labels.join(" | ");
        row.append(name,versions,bar);
        const actions = { "not-downloaded":["download"], downloading:["pause"], partial:["resume","remove"], paused:["resume","remove"], downloaded:["remove"], outdated:["update","remove"] };
        for (const action of actions[r.state] || []) {
          const button = document.createElement("button");
          const label = action === "remove" ? "Delete" : action[0].toUpperCase()+action.slice(1);
          button.type = "button";
          button.className = "resource-action";
          button.title = label;
          button.setAttribute("aria-label", label);
          const paths = {
            download: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
            pause: "M9 5v14M15 5v14",
            resume: "m8 5 12 7-12 7Z",
            remove: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7",
            update: "M20 11a8 8 0 1 0-2 6M20 4v7h-7"
          };
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("viewBox", "0 0 24 24");
          svg.setAttribute("aria-hidden", "true");
          const path = document.createElementNS(svg.namespaceURI, "path");
          path.setAttribute("d", paths[action]);
          svg.append(path);
          button.append(svg);
          button.addEventListener("click",()=>run(action,r.id));
          row.append(button);
        }
        rows.append(row);
      }
    } catch(e) { status.textContent = e.message; }
    finally { refreshing = false; }
  }
  async function run(action,id) {
    status.textContent = "";
    try { await resourceCommand(action,id); }
    catch(e) { if (action !== "pause") status.textContent = e.message; }
    finally { await refresh(); }
  }
  check.addEventListener("click",()=>run("checkForUpdates"));
  new MutationObserver(refresh).observe(panel,{attributes:true,attributeFilter:["hidden"]});
  setInterval(refresh,1000);
  refresh();
}
