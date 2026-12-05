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
(function () {
  async function lookupFromHash() {
    const hash = location.hash;
    if (!hash.startsWith("#aynayn-aratools=")) {
      return;
    }

    const params = new URLSearchParams(hash.slice(1));
    const query = params.get("aynayn-aratools");
    const source = params.get("source");
    if (!query || (source !== "ar" && source !== "en")) {
      return;
    }

    const direction = source === "ar" ? "AR-EN-WORD-DICTIONARY" : "EN-AR-WORD-DICTIONARY";
    const wordTab = document.querySelector('#tabs a[href="#word-dict-tab"]');
    const input = document.getElementById("input-box");
    const selector = document.getElementById("WORD-DICTIONARY-SELECTOR");
    if (!wordTab || !input || !selector) {
      return;
    }

    // The site attaches the lookup handler when its DataTable initializes.
    for (let attempt = 0; attempt < 40 && location.hash === hash; attempt += 1) {
      if (document.getElementById("result-table_wrapper") && wordTab.closest(".ui-tabs")) {
        wordTab.click();
        if (selector.value !== direction) {
          selector.value = direction;
          selector.dispatchEvent(new Event("change", { bubbles: true }));
        }
        input.value = query;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }

  window.addEventListener("hashchange", lookupFromHash);
  lookupFromHash();
})();
