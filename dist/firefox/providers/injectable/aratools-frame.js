/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
