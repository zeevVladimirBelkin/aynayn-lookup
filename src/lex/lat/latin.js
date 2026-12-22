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
import { preprocessInputText } from "../../input-preprocessor.js";
import { transliterateIndic, indicNumeralValue, isIndicNumeralText } from "./indic-latin.js";
import { transliterateEuropean, greekNumeralValue, isGreekNumeralText } from "./european-latin.js";
import { transliterateThai } from "./thai-latin.js";
import { transliterateJapanese, transliterateJapaneseParts } from "../ja/japanese.js";
import { transliterateKorean } from "./korean-latin.js";
import { transliterateBopomofo } from "./bopomofo-latin.js";
import { transliterateEthiopic } from "./ethiopic-latin.js";
import { convertGeezNumber, convertGeezNumerals, isGeezNumeralText } from "../geez-numerals.js";

import { letters, hebrewVowels, arabicVowels, syriacVowels, signs, convertCluster } from "./latin-tables.js";
import { transliterateSmartLatinWord, withoutArabicSukun } from "./smart-latin.js";
import { transliterate2 } from "../alifAlef.js";

export function joinTransliteratedParts(parts) {
  return parts.map((part, index) => (index > 0 && part.spaceBefore ? " " : "") + (part.trans ?? "")).join("");
}

export function transliterateOtherScripts(text, preferences = {}) {
  const thai = preferences.translitThai === false ? text : transliterateThai(text);
  const japanese = transliterateJapanese(thai, preferences);
  const korean = transliterateKorean(japanese, preferences);
  return transliterateBopomofo(transliterateEuropean(transliterateIndic(korean, preferences), preferences), preferences);
}

function transliterateIndependentScripts(text, preferences) {
  text = convertGeezNumerals(text);
  const ethiopicText = preferences.translitEthiopic === true ?
    transliterateEthiopic(text, preferences) : text;
  return transliterateOtherScripts(ethiopicText, preferences);
}

export function transliterateLatin(text, preferences = {}) {
  // Normalize only source-script forms, never the user's existing Latin text.
  const extended = transliterateIndependentScripts(text, preferences);
  const source = preprocessInputText(extended).replace(/[\uFB1D-\uFB4F]/gu, character => character.normalize("NFKC"))
    .replace(/[\u0590-\u06FF]/gu, character => character.normalize("NFD"));
  const characters = Array.from(source);
  let result = "";
  let previousShortA = false;
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    if (/[\u1200-\u139F\u2D80-\u2DDF]/u.test(character)) {
      // Unselected Ethiopic remains intact; numerals keep their existing path.
      result += character;
      previousShortA = false;
    } else if (Object.hasOwn(letters, character)) {
      const marks = [];
      while (index + 1 < characters.length && /\p{M}/u.test(characters[index + 1]) &&
        !/[\u1200-\u139F\u2D80-\u2DDF]/u.test(characters[index + 1])) marks.push(characters[++index]);
      if (character === "ى" && marks.includes("ٰ") && previousShortA) {
        // The preceding written fatha belongs to this table-2 vowel unit.
        // Track its source marks rather than inferring vowels from Latin text.
        result = result.slice(0, -1);
      }
      result += convertCluster(character, marks);
      previousShortA = /\p{Script=Arabic}/u.test(character) &&
        marks.filter(mark => Object.hasOwn(arabicVowels, mark)).join("") === "َ";
    } else {
      const mapped = signs[character] ?? hebrewVowels[character] ?? arabicVowels[character] ?? syriacVowels[character];
      // The user requested omission where these source scripts have no Latin
      // equivalent. Preserve text from unrelated scripts and ordinary symbols.
      const sourceSign = /[\u0590-\u077F\u1200-\u139F\u2D80-\u2DDF\u{10840}-\u{1085F}\u{10900}-\u{1091F}]/u.test(character);
      result += mapped ?? (sourceSign ? "" : character);
      previousShortA = false;
    }
  }
  return result;
}

export function transliterateForTarget(source, hebrewResult, target, preferences = {}) {
  if (isGeezNumeralText(source)) return convertGeezNumber(source);
  if (target !== "latin") return transliterateIndependentScripts(hebrewResult, preferences);
  if (preferences.smartLatin === false) return transliterateLatin(source, preferences);
  // Assemble the reading before Japanese conversion so kana at an ICU word
  // boundary can still form a doubled consonant or a syllabic-n apostrophe.
  const smartPreferences = { ...preferences, translitJapanese: false, translitBopomofo: false };
  const result = smartLatinParts(source, smartPreferences).map(part => part.trans).join("");
  return transliterateBopomofo(transliterateJapanese(result, preferences), preferences);
}

function smartLatinParts(source, preferences, wordContext = undefined) {
  const result = transliterate2(source, preferences, wordContext, (word, options, context) => {
    // A model word can contain adjacent scripts. Keep its original boundaries
    // and IDs while interpreting only the Arabic/Syriac runs.
    const runs = word.match(/[\p{Script=Arabic}\p{M}\u0640\u200C\u200D]+|[\p{Script=Syriac}\p{M}\u200C\u200D]+|[^\p{Script=Arabic}\p{Script=Syriac}\p{M}\u0640\u200C\u200D]+/gu) || [];
    return runs.reduce((text, run) => text + (/[\p{Script=Arabic}\p{Script=Syriac}]/u.test(run)
      ? transliterateSmartLatinWord(run, options, runs.length === 1 ? context : undefined,
        index => context.onRecoveredModifier(text.length + index))
      : transliterateLatin(withoutArabicSukun(run), options)), "");
  });
  return result.textParts.map(part => part.isword && /[\p{Script=Arabic}\p{Script=Syriac}]/u.test(part.src) ? part :
    { ...part, trans: transliterateLatin(withoutArabicSukun(part.src), preferences) });
}

export function transliteratePartsForTarget(parts, target, preferences = {}, wordContext = undefined) {
  const scriptPreferences = { ...preferences, translitJapanese: false };
  const smart = target === "latin" && preferences.smartLatin !== false;
  const smartParts = smart ? smartLatinParts(parts.map(part => part.src).join(""), scriptPreferences, wordContext) : [];
  const smartByOffset = new Map();
  let offset = 0;
  for (const part of smartParts) {
    smartByOffset.set(offset, part);
    offset += part.src.length;
  }
  let sourceOffset = 0;
  const display = [];
  let changed = false;
  const numeralSystems = [
    [isGeezNumeralText, convertGeezNumber],
    [text => isIndicNumeralText(text, preferences), indicNumeralValue],
    [text => preferences.translitGreek !== false && isGreekNumeralText(text), greekNumeralValue]
  ];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    const smartPart = smartByOffset.get(sourceOffset);
    sourceOffset += part.src.length;
    let consumed = false;
    for (const [matches, convert] of numeralSystems) {
      if (!matches(part.src)) continue;
      let end = index, source = part.src, match = null;
      while (end + 1 < parts.length && matches(parts[end + 1].src)) {
        source += parts[++end].src;
        const value = convert(source);
        if (value !== null) match = { end, source, value };
      }
      if (match) {
        display.push({ ...part, isword: false, src: match.source, trans: match.value });
        for (let extra = index + 1; extra <= match.end; extra++) sourceOffset += parts[extra].src.length;
        index = match.end; consumed = true; changed = true; break;
      }
    }
    if (consumed) continue;
    // Existing Ethiopic numeral results and all source word IDs are preserved.
    const useSmartPart = smart && smartPart?.src === part.src;
    const trans = useSmartPart ? smartPart.trans :
      transliterateForTarget(part.src, part.trans, target, scriptPreferences);
    const recoveredModifiers = useSmartPart ? smartPart.recoveredModifiers :
      target !== "latin" && trans === part.trans ? part.recoveredModifiers : undefined;
    if (trans === part.trans && recoveredModifiers === part.recoveredModifiers) {
      display.push(part);
    } else {
      const displayPart = { ...part, trans };
      if (recoveredModifiers?.length) displayPart.recoveredModifiers = recoveredModifiers;
      else delete displayPart.recoveredModifiers;
      display.push(displayPart);
      changed = true;
    }
  }
  let japaneseContext;
  if (preferences.translitJapanese !== false && typeof wordContext?.text === "string" &&
      Number.isInteger(wordContext.partIndex) && wordContext.partIndex >= 0 && parts.length === 1 &&
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(parts[0].src)) {
    const contextParts = transliterate2(wordContext.text, preferences).textParts;
    if (contextParts[wordContext.partIndex]?.src === parts[0].src) {
      japaneseContext = { parts: contextParts, partIndex: wordContext.partIndex };
    }
  }
  return transliterateJapaneseParts(changed ? display : parts, preferences, japaneseContext);
}
