/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { preprocessInputText } from "../../input-preprocessor.js";
import { transliterateIndic, indicNumeralValue, isIndicNumeralText } from "./indic-latin.js";
import { transliterateEuropean, greekNumeralValue, isGreekNumeralText } from "./european-latin.js";
import { transliterateThai } from "./thai-latin.js";
import { transliterateEthiopic } from "./ethiopic-latin.js";
import { convertGeezNumber, convertGeezNumerals, isGeezNumeralText } from "../geez-numerals.js";

import { letters, hebrewVowels, arabicVowels, syriacVowels, signs, convertCluster } from "./latin-tables.js";
import { transliterateSmartLatinWord, withoutArabicSukun } from "./smart-latin.js";
import { transliterate2 } from "../alifAlef.js";

export function transliterateOtherScripts(text, preferences = {}) {
  const thai = preferences.translitThai === false ? text : transliterateThai(text);
  return transliterateEuropean(transliterateIndic(thai, preferences), preferences);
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
  return preferences.smartLatin === false ? transliterateLatin(source, preferences) :
    smartLatinParts(source, preferences).map(part => part.trans).join("");
}

function smartLatinParts(source, preferences, wordContext = undefined) {
  const result = transliterate2(source, preferences, wordContext, (word, options, context) => {
    // A model word can contain adjacent scripts. Keep its original boundaries
    // and IDs while interpreting only the Arabic/Syriac runs.
    const runs = word.match(/[\p{Script=Arabic}\p{M}\u0640\u200C\u200D]+|[\p{Script=Syriac}\p{M}\u200C\u200D]+|[^\p{Script=Arabic}\p{Script=Syriac}\p{M}\u0640\u200C\u200D]+/gu) || [];
    return runs.map(run => /[\p{Script=Arabic}\p{Script=Syriac}]/u.test(run)
      ? transliterateSmartLatinWord(run, options, runs.length === 1 ? context : undefined)
      : transliterateLatin(withoutArabicSukun(run), options)).join("");
  });
  return result.textParts.map(part => part.isword && /[\p{Script=Arabic}\p{Script=Syriac}]/u.test(part.src) ? part :
    { ...part, trans: transliterateLatin(withoutArabicSukun(part.src), preferences) });
}

export function transliteratePartsForTarget(parts, target, preferences = {}, wordContext = undefined) {
  const smart = target === "latin" && preferences.smartLatin !== false;
  const smartParts = smart ? smartLatinParts(parts.map(part => part.src).join(""), preferences, wordContext) : [];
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
    const trans = smart && smartPart?.src === part.src ? smartPart.trans :
      transliterateForTarget(part.src, part.trans, target, preferences);
    display.push(trans === part.trans ? part : { ...part, trans });
    if (trans !== part.trans) changed = true;
  }
  return changed ? display : parts;
}
