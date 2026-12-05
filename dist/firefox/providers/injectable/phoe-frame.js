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
(function (global) {
  const QUERY_HASH_PREFIX = "#aynayn-phoe=";
  const PRESENCE_ATTRIBUTE = "data-aynayn-phoe-presence";
  const MAX_ATTEMPTS = 40;
  let attempts = 0;

  if (global.top === global) {
    return;
  }

  const hash = String(global.location.hash || "");
  if (hash.indexOf(QUERY_HASH_PREFIX) !== 0) {
    return;
  }

  let query = "";
  try {
    query = decodeURIComponent(hash.slice(QUERY_HASH_PREFIX.length));
  } catch (error) {
    return;
  }
  if (!/[\u{10900}-\u{1091f}]/u.test(query)) {
    return;
  }

  function initialize() {
    const input = global.document.getElementById("searchInput");
    const allFields = global.document.getElementById("all");
    const tableBody = global.document.querySelector("#dataTable tbody");
    if (!input || !allFields || !tableBody) {
      return false;
    }

    allFields.checked = true;
    input.value = query;
    input.dispatchEvent(
      new global.KeyboardEvent("keyup", {
        key: "a",
        bubbles: true
      })
    );
    tableBody.setAttribute(
      PRESENCE_ATTRIBUTE,
      tableBody.querySelector("tr") ? "found" : "not-found"
    );
    return true;
  }

  function attemptInitialization() {
    attempts += 1;
    if (initialize() || attempts >= MAX_ATTEMPTS) {
      return;
    }
    global.setTimeout(attemptInitialization, 50);
  }

  attemptInitialization();
})(window);
