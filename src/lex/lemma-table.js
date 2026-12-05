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

async function loadLemmaTable(table, moduleUrl) {
  try {
    const response = await fetch(new URL("lemma-data/" + table.file, moduleUrl));
    if (response.ok) {
      table.rows = (await response.text()).trimEnd().split(/\r?\n/);
    }
  } catch {
    // A failed local read leaves the exact query available and can be retried.
  }
}

export function prepareLemmaTable(table, moduleUrl) {
  if (table.rows) return;
  table.loading ??= loadLemmaTable(table, moduleUrl).finally(() => {
    table.loading = null;
  });
  return table.loading;
}

export function findLemmas(rows, word) {
  let low = 0;
  let high = (rows?.length ?? 0) - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const row = rows[mid];
    const separator = row.indexOf("\t");
    const form = row.slice(0, separator);
    if (form === word) {
      return row.slice(separator + 1).split("\t");
    }
    if (form < word) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return [];
}
