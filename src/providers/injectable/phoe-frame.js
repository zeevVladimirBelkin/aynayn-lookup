/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
