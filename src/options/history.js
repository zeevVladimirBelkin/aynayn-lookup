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
import { AynAyn } from "../common-module.js";

export function attachHistoryOptions(panel) {
  const controls = [];
  const status = document.createElement("p");
  status.className = "status-line history-backup-status";
  status.setAttribute("role", "status");
  let busy = false;

  function section(title, description) {
    const root = document.createElement("section");
    root.className = "history-backup-section";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const copy = document.createElement("p");
    copy.className = "option-description";
    copy.textContent = description;
    root.append(heading, copy);
    panel.appendChild(root);
    return root;
  }

  function button(parent, id, label, handler) {
    const control = document.createElement("button");
    control.type = "button";
    control.id = id;
    control.className = "secondary-button";
    control.textContent = label;
    control.addEventListener("click", handler);
    controls.push(control);
    const row = document.createElement("div");
    row.className = "button-row";
    row.appendChild(control);
    parent.appendChild(row);
    return control;
  }

  async function run(message, operation) {
    if (busy) return;
    busy = true;
    controls.forEach(control => { control.disabled = true; });
    status.textContent = message;
    try { status.textContent = await operation(); }
    catch (error) { status.textContent = "History operation failed: " + (error.message || error); }
    finally {
      busy = false;
      controls.forEach(control => { control.disabled = false; });
    }
  }

  const exportSection = section("Export history", "Save all entries, including starred entries and notes, to a JSON file. The file may contain private text and URLs.");
  button(exportSection, "history-export", "Export JSON", () => run("Exporting history...", async () => {
    const backup = await AynAyn.exportLookupHistory();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "aynayn-history-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
    document.body.appendChild(link);
    try { link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
    return "Exported " + backup.entries.length + " entries.";
  }));

  const importSection = section("Import history", "Restore entries from an AynAyn JSON backup.");
  const modes = document.createElement("div");
  modes.className = "history-backup-mode";
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "Import mode");
  let replace;
  for (const [value, text] of [["merge", "Merge with existing history"], ["replace", "Replace existing history"]]) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "history-import-mode";
    radio.value = value;
    radio.checked = value === "merge";
    if (value === "replace") replace = radio;
    controls.push(radio);
    label.append(radio, " " + text);
    modes.appendChild(label);
  }
  importSection.appendChild(modes);
  const file = document.createElement("input");
  file.type = "file";
  file.id = "history-import-file";
  file.accept = ".json,application/json";
  file.hidden = true;
  importSection.appendChild(file);
  button(importSection, "history-import", "Import JSON", () => file.click());
  file.addEventListener("change", () => {
    const selected = file.files[0];
    file.value = "";
    if (!selected) return;
    const mode = replace.checked ? "replace" : "merge";
    if (mode === "replace" && !confirm("Replace all existing history, including starred entries and notes, with this backup?")) return;
    void run("Importing history...", async () => {
      const backup = JSON.parse(await selected.text());
      const count = await AynAyn.importLookupHistory(backup, mode);
      return "Import complete. History contains " + count + " entries.";
    });
  });

  const clearSection = section("Clear history", "Permanently remove all entries, including starred entries and notes, except the current lookup.");
  button(clearSection, "history-clear", "Clear history", () => {
    if (!confirm("Permanently delete all lookup history, including starred entries and notes, except the current lookup?")) return;
    void run("Clearing history...", async () => {
      const retained = await AynAyn.clearLookupHistory();
      return retained ? "History cleared. Current lookup retained." : "History cleared.";
    });
  });
  panel.appendChild(status);
}
