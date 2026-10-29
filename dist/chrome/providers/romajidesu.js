/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "../common-module.js";

  function buildLinks(model, frameSandbox) {
    const query = AynAyn.normalizeText(model.input);
    if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) {
      return [];
    }

    return [
      {
        title: "RomajiDesu",
        note: query,
        url: "https://www.romajidesu.com/translator/" + encodeURIComponent(query),
        embedDirect: true,
        frameSandbox: frameSandbox,
        requiresFrameHeaderSupport: false,
        // Every Japanese input is a translator request, not a dictionary-presence lookup.
        probe: { type: "always" },
        frameOptions: {
          loadingReadySelectors: ["#left_column .res_japanese", "#res_romaji, #res_kana"],
          loadingReadyWaitMs: 45000
        },
        scrollRule: { toSelector: "#left_column h2:has(+ .res_japanese)" }
      }
    ];
  }

export { buildLinks };
