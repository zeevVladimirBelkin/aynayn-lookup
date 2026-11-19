/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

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
