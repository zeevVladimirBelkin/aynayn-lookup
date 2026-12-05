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

  const UNSUPPORTED_SCRIPT = /[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
  const ARABIC_OR_HEBREW = /[\p{Script_Extensions=Arabic}\p{Script_Extensions=Hebrew}]/u;
  const MIN_MIXED_KANA_OR_HAN_LETTERS = 3;
  const MIN_MIXED_KANA_OR_HAN_SHARE = 0.25;

  function buildLinks(model, frameSandbox) {
    const query = AynAyn.normalizeText(model.input);
    const { han, kana, total } = model.letterCounts;
    const kanaOrHanCount = kana + han;
    const substantialKanaOrHan = kanaOrHanCount >= MIN_MIXED_KANA_OR_HAN_LETTERS &&
      kanaOrHanCount / total >= MIN_MIXED_KANA_OR_HAN_SHARE;
    // Han-only input can be Japanese.
    if (!kanaOrHanCount || UNSUPPORTED_SCRIPT.test(query) ||
        (ARABIC_OR_HEBREW.test(query) && !substantialKanaOrHan)) {
      return [];
    }

    return [
      {
        title: "RomajiDesu",
        note: query,
        url: "https://www.romajidesu.com/translator/" + encodeURIComponent(query),
        embedDirect: true,
        frameSandbox: frameSandbox,
        requiresFrameHeaderSupport: true,
        // Every Japanese input is a translator request, not a dictionary-presence lookup.
        probe: { type: "always" },
        frameOptions: {
          loadingReadySelectors: [".tr-line", "[x-ref='romaji'], [x-ref='kana']"],
          loadingReadyWaitMs: 45000
        },
        scrollRule: {
          toSelector: "section[data-track-view='translate_japanese'], section[data-track-view='translate_dict_japanese']"
        }
      }
    ];
  }

export { buildLinks };
