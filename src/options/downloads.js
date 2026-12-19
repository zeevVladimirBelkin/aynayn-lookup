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
        name.textContent = "Full Sanskrit Sandhi Index \u2014 " + r.state + " (" + (r.total/1048576).toFixed(1) + " MiB)";
        const bar = document.createElement("progress");
        bar.max = r.total || 1; bar.value = r.loaded;
        bar.style.marginInlineEnd = "8px";
        row.append(name,bar);
        const actions = { "not-downloaded":["download"], downloading:["pause"], partial:["resume","remove"], downloaded:["remove"], outdated:["update","remove"] };
        for (const action of actions[r.state] || []) {
          const button = document.createElement("button");
          button.type = "button"; button.textContent = action === "remove" ? "Delete" : action[0].toUpperCase()+action.slice(1);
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
