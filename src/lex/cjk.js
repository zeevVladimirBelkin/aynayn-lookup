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
import {
  segmentJapaneseText, prepareJapaneseTransliteration, transliterateJapaneseParts, getJapaneseLexicalEvidence
} from "./ja/japanese.js";
import {
  segmentChineseText, transliterateChineseParts, prepareChineseDictionary,
  getChineseLexicalEvidence, getChineseDictionaryRevision, hasExtendedChineseDictionary
} from "./zh/chinese.js";
import { transliterateBopomofo } from "./lat/bopomofo-latin.js";
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}]/gu;

const HAN_ONLY = /^\p{Script=Han}+$/u;
// Calibrated on the UD Japanese-GSD / Chinese-GSDSimp development split for
// the pinned pinyin-pro-complete dictionary (version 3.29.5-0785234-names1).
const CHINESE_FREQUENCY_LOG10_THRESHOLD = -9.3;
const lexicalDetectionCache = new Map();
const CACHE_LIMIT = 128;

function cacheLexicalDetection(key, value) {
  lexicalDetectionCache.delete(key);
  lexicalDetectionCache.set(key, value);
  while (lexicalDetectionCache.size > CACHE_LIMIT) lexicalDetectionCache.delete(lexicalDetectionCache.keys().next().value);
}

function detectHanLanguage(text) {
  const metrics = calcTextMetrics(text);
  const chinese = getChineseLexicalEvidence(text);
  const japanese = getJapaneseLexicalEvidence(text);
  const japaneseCharacterScore = metrics.hanEvidence.japaneseScore;
  // Only explicitly tagged Chinese-origin names contribute; generic name
  // records are excluded from both ordinary-word and name coverage.
  const chineseWordScore = Math.min(1, chinese.wordCoverage + chinese.nameCoverage * 0.12);
  const japaneseWordScore = japanese.wordCoverage;
  const chineseScore = (1 - japaneseCharacterScore) * 0.45 + chineseWordScore * 0.55;
  const japaneseScore = japaneseCharacterScore * 0.45 + japaneseWordScore * 0.55;
  const difference = japaneseScore - chineseScore;
  let language = metrics.prev === "kana" ? "ja" : "zh";
  let reason = "character-profile";
  let confidence = Math.min(1, Math.abs(difference));
  const hasComparableLexicalSupport = japanese.available && japaneseWordScore >= 0.75 &&
    chinese.wordCoverage >= 0.75 && chinese.frequencyCoverage >= 0.75 &&
    Number.isFinite(chinese.averageLogProbability);
  if (hasComparableLexicalSupport) {
    // When both dictionaries accept the word, Chinese corpus frequency
    // provides the useful distinction that lexical coverage alone cannot.
    language = chinese.averageLogProbability >= CHINESE_FREQUENCY_LOG10_THRESHOLD ? "zh" : "ja";
    reason = "chinese-dictionary-frequency";
    confidence = Math.min(1, Math.abs(chinese.averageLogProbability - CHINESE_FREQUENCY_LOG10_THRESHOLD) / 1.5);
  } else if (japanese.available && japaneseWordScore >= 0.3 && difference >= 0.08) {
    language = "ja";
    reason = "japanese-lexical-coverage";
  } else if (chineseWordScore >= 0.3 && difference <= -0.08) {
    language = "zh";
    reason = "chinese-lexical-coverage";
  }
  return {
    language,
    reason,
    confidence,
    chinese: { ...chinese, score: chineseScore },
    japanese: { ...japanese, score: japaneseScore },
    japaneseCharacterScore,
    chineseFrequencyThreshold: CHINESE_FREQUENCY_LOG10_THRESHOLD,
    dictionaryRevision: getChineseDictionaryRevision()
  };
}

export function getCjkLanguageEvidence(text) {
  const cjk = (text.match(CJK) || []).join("");
  if (!cjk || !HAN_ONLY.test(cjk)) return null;
  const cached = lexicalDetectionCache.get(cjk);
  return cached?.dictionaryRevision === getChineseDictionaryRevision() ? cached : null;
}

export function resolveCjkLanguage(text, preferences = {}) {
  const cjk = (text.match(CJK) || []).join("");
  if (!cjk) return null;
  if (preferences.cjkLanguage === "zh" || preferences.cjkLanguage === "ja") return preferences.cjkLanguage;
  if (!HAN_ONLY.test(cjk)) {
    if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(cjk)) return "ja";
    if (/\p{Script=Bopomofo}/u.test(cjk)) return "zh";
  } else {
    const evidence = getCjkLanguageEvidence(cjk);
    if (evidence) return evidence.language;
  }
  return calcTextMetrics(cjk).prev === "kana" ? "ja" : "zh";
}

export async function prepareCjkTransliteration(text, preferences = {}) {
  const cjk = (text.match(CJK) || []).join("");
  if (!cjk) return true;
  const override = preferences.cjkLanguage;
  if (override === "ja") return prepareJapaneseTransliteration(text, { ...preferences, translitJapanese: true });
  if (override === "zh") return preferences.translitChinese === false ? true : prepareChineseDictionary(text);
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(cjk))
    return prepareJapaneseTransliteration(text, { ...preferences, translitJapanese: true });
  if (/\p{Script=Bopomofo}/u.test(cjk)) return prepareChineseDictionary(text);
  if (!HAN_ONLY.test(cjk)) return true;

  // The extended Chinese lexicon is loaded locally and never downloaded here.
  // When present, compare its lexical segmentation with IPADIC's Japanese
  // segmentation before choosing a reading for otherwise ambiguous Han text.
  const chineseReady = preferences.translitChinese === false ? true : await prepareChineseDictionary(text);
  if (!chineseReady || !hasExtendedChineseDictionary()) return chineseReady;
  await prepareJapaneseTransliteration(text, { ...preferences, translitJapanese: true });
  // Chinese detection remains useful when the optional Japanese tokenizer
  // cannot initialize; in that case its lexical evidence is simply unavailable.
  cacheLexicalDetection(cjk, detectHanLanguage(cjk));
  return chineseReady;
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
