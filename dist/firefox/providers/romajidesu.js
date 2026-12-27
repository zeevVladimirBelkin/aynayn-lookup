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
          // This result line contains the Japanese text and its inline readings.
          loadingReadySelectors: [".tr-line"],
          loadingReadyWaitMs: 45000
        },
        scrollRule: {
          toSelector: "section[data-track-view='translate_japanese'], section[data-track-view='translate_dict_japanese']"
        }
      }
    ];
  }

export { buildLinks };
