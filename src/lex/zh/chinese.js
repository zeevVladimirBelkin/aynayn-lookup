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

import { addDict, removeDict, pinyin, segment } from "./vendor/pinyin-pro/index.mjs";
import { pinyinToBopomofo } from "../lat/bopomofo-latin.js";
import { CHINESE_RESOURCE, resourceCommand } from "../../resources.js";
const HAN = /\p{Script=Han}/u;
const HAN_RUNS = /\p{Script=Han}+/gu;

// A single named dictionary augments both the reading and segmentation APIs.
export function installChineseDictionary(dictionary, name) {
  addDict(dictionary, name);
}

const RESOURCE_DICT_NAME = "aynayn-extended-chinese";
let installedKey = null;
let preparation;
let dictionaryRevision = 0;

export function getChineseDictionaryRevision() { return dictionaryRevision; }

function clearInstalledDictionary() {
  if (installedKey === null) return;
  removeDict(RESOURCE_DICT_NAME);
  installedKey = null;
  dictionaryRevision++;
}

export function prepareChineseDictionary(text) {
  if (!HAN.test(text)) return Promise.resolve(true);
  // Only read local installed data. The Downloads panel is the sole way
  // to initiate a transfer; automaticDownloads/Updates do not apply yet.
  preparation ??= (async () => {
    try {
      const key = await resourceCommand("installedKey", CHINESE_RESOURCE);
      if (key === installedKey) return true;
      clearInstalledDictionary();
      if (!key) return true;
      const dictionary = await resourceCommand("load", CHINESE_RESOURCE);
      // A deletion or update may have completed during decoding/messaging.
      if (await resourceCommand("installedKey", CHINESE_RESOURCE) !== key) return true;
      if (!dictionary || typeof dictionary !== "object" || Array.isArray(dictionary) ||
          !Object.keys(dictionary).length) return true;
      try {
        installChineseDictionary(dictionary, RESOURCE_DICT_NAME);
        installedKey = key;
        dictionaryRevision++;
      } catch (error) {
        removeDict(RESOURCE_DICT_NAME);
        throw error;
      }
    } catch {
      // The bundled dictionary stays available even if storage is unavailable.
    }
    return true;
  })().finally(() => { preparation = undefined; });
  return preparation;
}

let chineseWordSegmenter;

function chineseWords(text) {
  // Pinyin phrases are pronunciation units, not necessarily lexical words.
  // ICU gives finer clickable boundaries even with only the bundled data;
  // the complete Han run still goes to pinyin() below for contextual readings.
  if (chineseWordSegmenter === undefined) {
    try { chineseWordSegmenter = new Intl.Segmenter("zh", { granularity: "word" }); }
    catch { chineseWordSegmenter = null; }
  }
  return chineseWordSegmenter
    ? Array.from(chineseWordSegmenter.segment(text), word => word.segment)
    : segment(text).map(word => word.origin);
}

export function segmentChineseText(source, originalSegments) {
  if (!HAN.test(source) || originalSegments.map(part => part.text).join("") !== source) return originalSegments;
  const result = [];
  let cursor = 0, originalIndex = 0, originalStart = 0;
  function advance(end, emit) {
    while (cursor < end) {
      const part = originalSegments[originalIndex];
      const partEnd = originalStart + part.text.length;
      const next = Math.min(end, partEnd);
      if (emit) result.push({ text: source.slice(cursor, next), isword: part.isword });
      cursor = next;
      if (cursor === partEnd) { originalStart = partEnd; originalIndex++; }
    }
  }
  for (const match of source.matchAll(HAN_RUNS)) {
    advance(match.index, true);
    const end = match.index + match[0].length;
    const words = chineseWords(match[0]);
    if (words.length && words.join("") === match[0]) {
      result.push(...words.map(word => ({ text: word, isword: true })));
      advance(end, false);
    } else advance(end, true);
  }
  advance(source.length, true);
  return result;
}

function sourceReadings(source) {
  const readings = new Map();
  // Contextual phonetic readings always apply Mandarin tone sandhi.
  const toneSandhi = { yi: true, bu: true, thirdTone: true };
  for (const match of source.matchAll(HAN_RUNS)) {
    // Phonetic mode reads the complete Han run so phrase dictionaries and
    // tone sandhi can use context across segmented word boundaries.
    const items = pinyin(match[0], { type: "all", toneSandhi });
    let offset = match.index;
    if (items.map(item => item.origin).join("") !== match[0]) continue;
    for (const item of items) {
      readings.set(offset, item.isZh ? item.result : item.origin);
      offset += item.origin.length;
    }
  }
  return readings;
}

function sourceCharacterReadings(source) {
  const readings = new Map();
  for (const match of source.matchAll(HAN_RUNS)) {
    let offset = match.index;
    for (const character of match[0]) {
      // Deliberately look up each character in isolation: this is the
      // character-based spelling, not a contextual word pronunciation.
      const item = pinyin(character, { type: "all", toneSandhi: false })[0];
      readings.set(offset, item?.isZh ? item.result : character);
      offset += character.length;
    }
  }
  return readings;
}

export function transliterateChineseParts(parts, preferences = {}, context) {
  if (preferences.translitChinese === false) return parts;
  const sourceParts = context?.parts || parts;
  const source = sourceParts.map(part => part.src).join("");
  if (!HAN.test(source)) return parts;
  const characterReadings = sourceCharacterReadings(source);
  const mode = preferences.chineseTransliterationMode || "both";
  const phoneticReadings = mode === "character" ? null : sourceReadings(source);
  const starts = [];
  let offset = 0;
  for (const part of sourceParts) { starts.push(offset); offset += part.src.length; }
  let changed = false;
  const display = parts.map((part, index) => {
    const sourceIndex = context ? context.partIndex : index;
    if (part.src !== sourceParts[sourceIndex]?.src || !HAN.test(part.src)) return part;
    const start = starts[sourceIndex];
    const readRun = (run, runStart) => {
      const characterSyllables = [];
      const phoneticSyllables = [];
      let position = runStart;
      for (const character of run) {
        characterSyllables.push(characterReadings.get(position) ?? character);
        if (phoneticReadings) phoneticSyllables.push(phoneticReadings.get(position) ?? character);
        position += character.length;
      }
      const orthographic = characterSyllables.join(preferences.chineseJoinCharacters === false ? "-" : "");
      const phonetic = phoneticReadings ? phoneticSyllables.join("") : orthographic;
      const trans = mode === "character" ? orthographic : mode === "phonetic" ? phonetic :
        orthographic === phonetic ? orthographic : orthographic + ":" + phonetic;
      return { trans, characterSyllables };
    };
    const runs = Array.from(part.src.matchAll(HAN_RUNS), match => ({
      source: match[0], start: start + match.index, ...readRun(match[0], start + match.index)
    }));
    const pureHan = /^\p{Script=Han}+$/u.test(part.src);
    const trans = pureHan ? runs[0].trans : part.trans.replace(HAN_RUNS, run => {
      const replacement = runs.find(item => item.source === run);
      return replacement?.trans || run;
    });
    const bopomofo = preferences.chineseShowBopomofo && pureHan
      ? runs[0].characterSyllables.map(pinyinToBopomofo)
      : null;
    const bopomofoText = bopomofo && bopomofo.every(Boolean) ? bopomofo.join(" ") : undefined;
    const previous = sourceParts[sourceIndex - 1]?.src || "";
    const spaceBefore = !context && /^\p{Script=Han}/u.test(part.src) && /\p{Script=Han}$/u.test(previous);
    if (trans === part.trans && Boolean(part.spaceBefore) === spaceBefore && part.bopomofo === bopomofoText) return part;
    changed = true;
    return { ...part, trans, spaceBefore, bopomofo: bopomofoText };
  });
  return changed ? display : parts;
}

export function transliterateChinese(text, preferences = {}) {
  const segments = segmentChineseText(text, [{ text, isword: true }]);
  const parts = segments.map(part => ({ src: part.text, trans: part.text, isword: part.isword }));
  const display = transliterateChineseParts(parts, preferences);
  return display.map((part, index) => (index > 0 && part.spaceBefore ? " " : "") + part.trans).join("");
}
