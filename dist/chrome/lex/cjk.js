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

import { calcTextMetrics } from "../legacy/tables.js";
import { segmentJapaneseText, prepareJapaneseTransliteration, transliterateJapaneseParts } from "./ja/japanese.js";
import { segmentChineseText, transliterateChineseParts, prepareChineseDictionary } from "./zh/chinese.js";
import { transliterateBopomofo } from "./lat/bopomofo-latin.js";
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}]/gu;

// Reuse the Han detector, scoped to CJK characters. cjkLanguage is a
// transient override reserved for the future per-lookup toggle.
export function resolveCjkLanguage(text, preferences = {}) {
  const cjk = (text.match(CJK) || []).join("");
  if (!cjk) return null;
  if (preferences.cjkLanguage === "zh" || preferences.cjkLanguage === "ja") return preferences.cjkLanguage;
  return calcTextMetrics(cjk).prev === "kana" ? "ja" : "zh";
}
export function prepareCjkTransliteration(text, preferences = {}) {
  const language = resolveCjkLanguage(text, preferences);
  if (language === "ja") return prepareJapaneseTransliteration(text, preferences);
  if (language === "zh" && preferences.translitChinese !== false) return prepareChineseDictionary(text);
  return Promise.resolve(true);
}
export function prepareCjkSegmentation(text, preferences = {}) {
  return prepareCjkTransliteration(text, { ...preferences, translitJapanese: true, translitChinese: true });
}
export function segmentCjkText(source, originalSegments, preferences = {}, context = source) {
  const language = resolveCjkLanguage(context, preferences);
  if (language === "zh") return segmentChineseText(source, originalSegments);
  if (language === "ja") return segmentJapaneseText(source, originalSegments);
  return originalSegments;
}
export function transliterateCjkParts(parts, preferences = {}, context) {
  const language = resolveCjkLanguage((context?.parts || parts).map(part => part.src).join(""), preferences);
  const display = language === "zh" ? transliterateChineseParts(parts, preferences, context) :
    language === "ja" ? transliterateJapaneseParts(parts, preferences, context) : parts;
  // Zhuyin is unambiguously Chinese, even when mixed with Japanese text.
  // The same Chinese switch controls both scripts; keep the source IDs intact.
  if (preferences.translitChinese === false || preferences.chineseBopomofoOnly ||
      !display.some(part => /\p{Script=Bopomofo}/u.test(part.src))) return display;
  let changed = false;
  const result = display.map(part => {
    if (!/\p{Script=Bopomofo}/u.test(part.src)) return part;
    const trans = transliterateBopomofo(part.trans, preferences);
    if (trans === part.trans) return part;
    changed = true;
    return { ...part, trans };
  });
  return changed ? result : display;
}
export function transliterateCjk(text, preferences = {}) {
  if (resolveCjkLanguage(text, preferences) !== "zh")
    return transliterateCjkParts([{ src: text, trans: text }], preferences)[0].trans;
  const segments = segmentChineseText(text, [{ text, isword: true }]);
  const parts = segments.map(part => ({ src: part.text, trans: part.text, isword: part.isword }));
  const display = transliterateCjkParts(parts, preferences);
  return display.map((part, index) => (index > 0 && part.spaceBefore ? " " : "") + part.trans).join("");
}
