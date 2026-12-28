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
import { formatChineseReading, hasChineseAdditionalReading } from "./additional-transliteration.js";
import { CHINESE_RESOURCE, resourceCommand } from "../../resources.js";
const HAN = /\p{Script=Han}/u;
const HAN_RUNS = /\p{Script=Han}+/gu;

// The resource is a unified lexicon: ordinary entries carry Pinyin while
// name-only entries carry isName metadata. Keep the metadata index separate
// from pinyin-pro's pronunciation trie so name recognition never invents a
// pronunciation for an entry that has none.
const nameDictionaries = new Map();
const probabilityDictionaries = new Map();
let chineseWordProbabilities = new Map();
let dictionaryNameSet = new Set();
let chineseNameSet = new Set();
let maxChineseNameLength = 0;

function rebuildChineseNameIndex() {
  dictionaryNameSet = new Set();
  chineseNameSet = new Set();
  chineseWordProbabilities = new Map();
  maxChineseNameLength = 0;
  for (const names of nameDictionaries.values()) {
    for (const [name, isChineseName] of names) {
      dictionaryNameSet.add(name);
      if (isChineseName) chineseNameSet.add(name);
      maxChineseNameLength = Math.max(maxChineseNameLength, Array.from(name).length);
    }
  }
  for (const probabilities of probabilityDictionaries.values())
    for (const [word, probability] of probabilities) chineseWordProbabilities.set(word, probability);
}

export function installChineseDictionary(dictionary, name) {
  const pinyinDictionary = Object.create(null);
  const names = new Map();
  const probabilities = new Map();
  for (const [word, entry] of Object.entries(dictionary || {})) {
    if (Array.isArray(entry) || typeof entry === "string") {
      pinyinDictionary[word] = entry;
      if (Array.isArray(entry) && Number.isFinite(entry[1]) && entry[1] > 0) probabilities.set(word, entry[1]);
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    if (entry.isName === true) names.set(word, entry.isChineseName === true);
    if (typeof entry.pinyin === "string" && entry.pinyin.trim()) {
      pinyinDictionary[word] = [entry.pinyin, entry.probability, entry.pos || "", entry.isName === true];
      if (Number.isFinite(entry.probability) && entry.probability > 0) probabilities.set(word, entry.probability);
    }
  }
  if (nameDictionaries.has(name || "default")) removeDict(name);
  if (Object.keys(pinyinDictionary).length) addDict(pinyinDictionary, name);
  else addDict({}, name);
  nameDictionaries.set(name || "default", names);
  probabilityDictionaries.set(name || "default", probabilities);
  rebuildChineseNameIndex();
}

const RESOURCE_DICT_NAME = "aynayn-extended-chinese";
let installedKey = null;
let preparation;
let dictionaryRevision = 0;

export function getChineseDictionaryRevision() { return dictionaryRevision; }
export function hasExtendedChineseDictionary() { return nameDictionaries.size > 0; }

function clearInstalledDictionary() {
  if (installedKey === null) return;
  removeDict(RESOURCE_DICT_NAME);
  nameDictionaries.delete(RESOURCE_DICT_NAME);
  probabilityDictionaries.delete(RESOURCE_DICT_NAME);
  rebuildChineseNameIndex();
  installedKey = null;
  dictionaryRevision++;
}

export function prepareChineseDictionary(text) {
  if (!HAN.test(text)) return Promise.resolve(true);
  // Only read local installed data. The active result controller owns
  // on-demand transfers, so history searches and segmentation stay local.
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

function segmentOrdinaryChinese(text) {
  // Pinyin phrases are pronunciation units, not necessarily lexical words.
  // ICU gives finer clickable boundaries; pinyin-pro remains the fallback.
  if (chineseWordSegmenter === undefined) {
    try { chineseWordSegmenter = new Intl.Segmenter("zh", { granularity: "word" }); }
    catch { chineseWordSegmenter = null; }
  }
  return chineseWordSegmenter
    ? Array.from(chineseWordSegmenter.segment(text), word => word.segment)
    : segment(text).map(word => word.origin);
}

function chineseWords(text) {
  if (!dictionaryNameSet.size) return segmentOrdinaryChinese(text);
  const characters = Array.from(text);
  // Require a name to align with lexical boundaries from pinyin-pro. This
  // avoids extracting a name that merely occurs inside a longer known word.
  const boundaries = new Set([0]);
  let boundaryOffset = 0;
  for (const word of segment(text)) {
    boundaryOffset += word.origin.length;
    boundaries.add(boundaryOffset);
  }
  const words = [];
  let cursor = 0, ordinaryStart = 0;
  const flushOrdinary = end => {
    if (end > ordinaryStart) words.push(...segmentOrdinaryChinese(characters.slice(ordinaryStart, end).join("")));
  };
  while (cursor < characters.length) {
    let matched = "";
    const limit = Math.min(maxChineseNameLength, characters.length - cursor);
    if (boundaries.has(cursor)) for (let length = limit; length >= 2; length--) {
      if (!boundaries.has(cursor + length)) continue;
      const candidate = characters.slice(cursor, cursor + length).join("");
      if (dictionaryNameSet.has(candidate)) { matched = candidate; break; }
    }
    if (!matched) { cursor++; continue; }
    flushOrdinary(cursor);
    words.push(matched);
    cursor += Array.from(matched).length;
    ordinaryStart = cursor;
  }
  flushOrdinary(characters.length);
  return words;
}

// Lexical evidence is deliberately independent of transliteration output.
// Multi-character dictionary entries are stronger language evidence than
// isolated Han readings. Names contribute only when explicitly marked as
// Chinese-origin personal names; generic isName entries are excluded.
export function getChineseLexicalEvidence(source) {
  let hanCharacters = 0, wordCharacters = 0, nameCharacters = 0;
  let logProbabilityTotal = 0, frequencyWordCount = 0, frequencyWordCharacters = 0;
  for (const match of source.matchAll(HAN_RUNS)) {
    const run = match[0];
    const runLength = Array.from(run).length;
    hanCharacters += runLength;
    for (const word of segment(run)) {
      const length = Array.from(word.origin).length;
      if (length < 2 || dictionaryNameSet.has(word.origin)) continue;
      wordCharacters += length;
      const probability = chineseWordProbabilities.get(word.origin);
      if (Number.isFinite(probability) && probability > 0) {
        logProbabilityTotal += Math.log10(probability);
        frequencyWordCount++;
        frequencyWordCharacters += length;
      }
    }
    // Name-only entries are not always present in pinyin-pro's trie. Exclude
    // every marked name from ordinary-word coverage, but score only names
    // explicitly tagged as Chinese-origin in the dictionary metadata.
    if (dictionaryNameSet.size) {
      const characters = Array.from(run);
      for (let offset = 0; offset < characters.length;) {
        let matched = "";
        for (let length = Math.min(maxChineseNameLength, characters.length - offset); length >= 2; length--) {
          const candidate = characters.slice(offset, offset + length).join("");
          if (dictionaryNameSet.has(candidate)) { matched = candidate; break; }
        }
        if (matched) {
          if (chineseNameSet.has(matched)) nameCharacters += Array.from(matched).length;
          offset += Array.from(matched).length;
        } else offset++;
      }
    }
  }
  const denominator = Math.max(1, hanCharacters);
  const wordCoverage = Math.min(1, wordCharacters / denominator);
  const nameCoverage = Math.min(1, nameCharacters / denominator);
  return {
    hanCharacters, wordCharacters, nameCharacters, wordCoverage, nameCoverage,
    averageLogProbability: frequencyWordCount ? logProbabilityTotal / frequencyWordCount : null,
    frequencyWordCount,
    frequencyCoverage: wordCharacters ? Math.min(1, frequencyWordCharacters / wordCharacters) : 0
  };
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
  const configuredMode = preferences.chineseTransliterationMode || "both";
  const mode = preferences.chineseSingleReading && configuredMode === "both" ? "phonetic" : configuredMode;
  // The additional practical reading is contextual even in character-only Pinyin mode.
  const needsPhonetic = !preferences.chineseBopomofoOnly && (mode !== "character" || hasChineseAdditionalReading(preferences));
  const phoneticReadings = needsPhonetic ? sourceReadings(source) : null;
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
      if (preferences.chineseBopomofoOnly) {
        const characters = Array.from(run);
        const trans = characterSyllables.map((syllable, index) => pinyinToBopomofo(syllable) ?? characters[index]).join(" ");
        return { trans, characterSyllables };
      }
      const orthographic = characterSyllables.join(preferences.chineseJoinCharacters === false ? "-" : "");
      const phonetic = phoneticReadings ? phoneticSyllables.join("") : orthographic;
      const trans = mode === "character" ? orthographic : mode === "phonetic" ? phonetic :
        orthographic === phonetic ? orthographic : orthographic + ":" + phonetic;
      return { trans: formatChineseReading(trans, phoneticSyllables, preferences), characterSyllables };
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
    const isName = dictionaryNameSet.has(part.src);
    if (trans === part.trans && Boolean(part.spaceBefore) === spaceBefore && part.bopomofo === bopomofoText &&
        Boolean(part.isName) === isName) return part;
    changed = true;
    const result = { ...part, trans, spaceBefore, bopomofo: bopomofoText };
    if (isName) result.isName = true;
    else delete result.isName;
    return result;
  });
  return changed ? display : parts;
}

export function transliterateChinese(text, preferences = {}) {
  const segments = segmentChineseText(text, [{ text, isword: true }]);
  const parts = segments.map(part => ({ src: part.text, trans: part.text, isword: part.isword }));
  const display = transliterateChineseParts(parts, preferences);
  return display.map((part, index) => (index > 0 && part.spaceBefore ? " " : "") + part.trans).join("");
}
