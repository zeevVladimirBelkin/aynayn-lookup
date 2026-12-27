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

import { addDict, pinyin, segment } from "./vendor/pinyin-pro/index.mjs";
const HAN = /\p{Script=Han}/u;
const HAN_RUNS = /\p{Script=Han}+/gu;

// Future dictionary downloads can register phrase readings for both APIs.
export function installChineseDictionary(dictionary, name) {
  addDict(dictionary, name);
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
    const words = segment(match[0]);
    if (words.length && words.map(word => word.origin).join("") === match[0]) {
      result.push(...words.map(word => ({ text: word.origin, isword: true })));
      advance(end, false);
    } else advance(end, true);
  }
  advance(source.length, true);
  return result;
}

function sourceReadings(source) {
  const readings = new Map();
  for (const match of source.matchAll(HAN_RUNS)) {
    const items = pinyin(match[0], { type: "all" });
    let offset = match.index;
    if (items.map(item => item.origin).join("") !== match[0]) continue;
    for (const item of items) {
      readings.set(offset, item.isZh ? item.result : item.origin);
      offset += item.origin.length;
    }
  }
  return readings;
}

export function transliterateChineseParts(parts, preferences = {}, context) {
  if (preferences.translitChinese === false) return parts;
  const sourceParts = context?.parts || parts;
  const source = sourceParts.map(part => part.src).join("");
  if (!HAN.test(source)) return parts;
  const readings = sourceReadings(source);
  const starts = [];
  let offset = 0;
  for (const part of sourceParts) { starts.push(offset); offset += part.src.length; }
  let changed = false;
  const display = parts.map((part, index) => {
    const sourceIndex = context ? context.partIndex : index;
    if (part.src !== sourceParts[sourceIndex]?.src || !HAN.test(part.src)) return part;
    const start = starts[sourceIndex];
    const replacements = Array.from(part.src.matchAll(HAN_RUNS), match => {
      let offset = start + match.index;
      const syllables = [];
      for (const character of match[0]) {
        syllables.push(readings.get(offset) ?? character);
        offset += character.length;
      }
      return { source: match[0], text: syllables.join(" ") };
    });
    let next = 0;
    const trans = /^\p{Script=Han}+$/u.test(part.src) ? replacements[0].text : part.trans.replace(HAN_RUNS, run => {
      const replacement = replacements[next];
      if (replacement?.source !== run) return run;
      next++;
      return replacement.text;
    });
    const previous = sourceParts[sourceIndex - 1]?.src || "";
    const spaceBefore = !context && /^\p{Script=Han}/u.test(part.src) &&
      /\p{Script=Han}$/u.test(previous);
    if (trans === part.trans && Boolean(part.spaceBefore) === spaceBefore) return part;
    changed = true;
    return { ...part, trans, spaceBefore };
  });
  return changed ? display : parts;
}

export function transliterateChinese(text, preferences = {}) {
  return transliterateChineseParts([{ src: text, trans: text }], preferences)[0].trans;
}
