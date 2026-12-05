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
import { findLemmas, prepareLemmaTable } from "../lemma-table.js";
import { prepareArabicLookup, standardArabicWord } from "./arabic-lookup.js";

const HEBREW_WORD = /^[\u05D0-\u05EA]+$/u;
const HEBREW_NIQQUD = /[\u05B0-\u05BC\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/u;
const HEBREW_ACCENTS = /[\u0591-\u05AF\u05BD\u200C\u200D]/gu;
const SYRIAC_WORD = /^[\u0710-\u072F\u074D-\u074F]+$/u;
const IMPERIAL_ARAMAIC_WORD = /^[\u{10840}-\u{10855}]+$/u;
const HEBREW_FINAL_LETTERS = { "כ": "ך", "מ": "ם", "נ": "ן", "פ": "ף", "צ": "ץ" };

const simplemma = { file: "simplemma-he.tsv" };
const diverseLemmas = { file: "diverse-lemmas-he.tsv" };
const pointedHebrewTables = [
  { file: "oshb-he-pointed.tsv" },
  { file: "unimorph-he-pointed.tsv" }
];
const biblicalAramaic = { file: "macula-arc.tsv" };
const kaikkiAramaic = { file: "kaikki-arc.tsv" };
const atlasSquare = { file: "atlas-square.tsv" };
const atlasSyriac = { file: "atlas-syriac.tsv" };
const hebrewTables = [simplemma, diverseLemmas];
const aramaicTables = [biblicalAramaic, kaikkiAramaic];
const squareAramaicTables = [...aramaicTables, atlasSquare];
const squareLexicalTables = [...hebrewTables, ...aramaicTables];
const squareTables = [...squareLexicalTables, atlasSquare];

const HEBREW_PREFIXES = ["כש", "ו", "ש", "ה", "ב", "כ", "ל", "מ"];
const ARAMAIC_PREFIXES = ["וד", "וב", "ול", "ומ", "ו", "ד", "ב", "כ", "ל", "מ"];
const SYRIAC_PREFIXES = ["ܘܕ", "ܘܒ", "ܘܠ", "ܘ", "ܕ", "ܒ", "ܟ", "ܠ"];

const REVIEWED_TALMUDIC_FORMS = {
  "אמרינן": ["אמר"],
  "למימר": ["מימר"]
};

function dictionaryToken(input) {
  const words = input.normalize("NFKD").match(/[\p{L}\p{M}\p{N}\u200C\u200D]+/gu);
  return words?.length === 1 ? words[0] : "";
}

function dictionaryWord(input) {
  return dictionaryToken(input).replace(/[\p{M}\u200C\u200D]/gu, "");
}

function shortPhrase(input, limit) {
  if (!/\s/u.test(input)) return null;
  const text = input.normalize("NFKD").replace(/[\p{M}\u200C\u200D]/gu, "");
  const words = text.match(/[\p{L}\p{N}]+/gu) || [];
  return words.length >= 2 && words.length <= limit ? { text, words } : null;
}

export async function prepareSemiticLookup(input, includeSyriacHebrewLookups, phraseWordLimit = 0) {
  const word = dictionaryWord(input);
  if (/^\p{Script_Extensions=Arabic}+$/u.test(word) && standardArabicWord(input)) return prepareArabicLookup();
  let tables;
  if (HEBREW_WORD.test(word)) {
    tables = [...squareTables, ...pointedHebrewTables];
  } else if (IMPERIAL_ARAMAIC_WORD.test(word)) {
    tables = includeSyriacHebrewLookups ? squareTables : squareAramaicTables;
  } else if (SYRIAC_WORD.test(word)) {
    tables = includeSyriacHebrewLookups ? [atlasSyriac, ...squareTables] : [atlasSyriac];
  } else {
    const phrase = shortPhrase(input, phraseWordLimit);
    if (!phrase) return;
    const squareScript = phrase.words.every(part => HEBREW_WORD.test(part));
    const compatibility = includeSyriacHebrewLookups && (
      phrase.words.every(part => SYRIAC_WORD.test(part)) ||
      phrase.words.every(part => IMPERIAL_ARAMAIC_WORD.test(part))
    );
    if (!squareScript && !compatibility) return;
    tables = squareLexicalTables;
  }
  await Promise.all(tables.map(table => prepareLemmaTable(table, import.meta.url)));
}

function lexicalAramaic(word) {
  return [
    ...(REVIEWED_TALMUDIC_FORMS[word] || []),
    ...aramaicTables.flatMap(table => findLemmas(table.rows, word))
  ];
}

function lexicalHebrew(word) {
  return hebrewTables.flatMap(table => findLemmas(table.rows, word));
}

function attestedHebrew(word) {
  return pointedHebrewTables.flatMap(table => findLemmas(table.rows, word));
}

function formatSquareScriptLemmas(token, lemmas, hebrewLemmas = []) {
  const bare = [...new Set(lemmas.map(dictionaryWord))];
  if (!HEBREW_NIQQUD.test(token)) return bare;

  const pointed = lemmas.filter(lemma => HEBREW_NIQQUD.test(lemma));
  const pointedHeadwords = new Set(pointed.map(dictionaryWord));
  for (const lemma of new Set(hebrewLemmas)) {
    if (pointedHeadwords.has(lemma)) continue;
    const reading = attestedHebrew(lemma).find(candidate => dictionaryWord(candidate) === lemma);
    if (reading) pointed.push(reading);
  }

  const lettersWithMarks = token.match(/[\u05D0-\u05EA]\p{M}*/gu) || [];
  const consonants = lettersWithMarks.map(letter => letter[0]).join("");
  for (const lemma of bare) {
    const start = consonants.indexOf(lemma);
    if (start < 0 || start !== consonants.lastIndexOf(lemma) || lemma === consonants) continue;
    const stem = lettersWithMarks.slice(start, start + lemma.length).join("");
    if (HEBREW_NIQQUD.test(stem)) pointed.push(stem);
  }
  return [...new Set([...pointed, ...bare])];
}

function stripPrefixes(word, prefixes) {
  return prefixes
    .filter(prefix => word.startsWith(prefix) && word.length - prefix.length >= 2)
    .map(prefix => word.slice(prefix.length));
}

function withoutClitics(word, prefixes) {
  const first = stripPrefixes(word, prefixes);
  return [...new Set([...first, ...first.flatMap(stem => stripPrefixes(stem, prefixes))])];
}

function isAttestedAramaic(word) {
  return lexicalAramaic(word).length > 0 || findLemmas(atlasSquare.rows, word).length > 0;
}

function relatedHebrewForm(input) {
  const word = dictionaryWord(input);
  if (!HEBREW_WORD.test(word) || word.length < 3 || !word.endsWith("א")) return "";

  let aramaic = word;
  if (!isAttestedAramaic(aramaic)) {
    if (lexicalHebrew(word).length) return "";
    aramaic = withoutClitics(word, ARAMAIC_PREFIXES).sort((a, b) => b.length - a.length)
      .find(form => form.length >= 3 && isAttestedAramaic(form));
  }
  if (!aramaic) return "";

  const hebrew = aramaic.slice(0, -1).replace(/[כמנפצ]$/u, letter => HEBREW_FINAL_LETTERS[letter]);
  return lexicalHebrew(hebrew).length ? hebrew : "";
}

function replacePhraseWords(text, lemmas, onlyIndex = -1) {
  let index = 0;
  return text.replace(/[\u05D0-\u05EA]+/gu, word => {
    const current = index++;
    return onlyIndex < 0 || current === onlyIndex ? lemmas[current] : word;
  });
}

export function hebrewLookupVariants(input, {
  useHebrewLemmaForAramaic = false, phraseWordLimit = 0, includeHebrew = true
} = {}) {
  const phrase = shortPhrase(input, phraseWordLimit);
  if (!phrase) {
    const related = useHebrewLemmaForAramaic ? relatedHebrewForm(input) : "";
    return related ? [related] : [];
  }
  if (!phrase.words.every(word => HEBREW_WORD.test(word))) return [];

  const { text, words } = phrase;
  const lemmas = words.map(word => {
    const hebrew = includeHebrew ? lexicalHebrew(word) : [];
    return hebrew[0] || lexicalAramaic(word)[0] || word;
  });
  const variants = new Set([text]);
  // A single change can retain the grammar of a fixed expression.
  for (let index = 0; index < words.length; index++) {
    if (lemmas[index] !== words[index]) variants.add(replacePhraseWords(text, lemmas, index));
  }
  variants.add(replacePhraseWords(text, lemmas));
  variants.delete(input);
  return [...variants];
}

export function squareScriptDictionaryVariants(input, includeHebrew = true) {
  const word = dictionaryWord(input);
  if (!HEBREW_WORD.test(word)) return [];

  const token = dictionaryToken(input);
  const directHebrew = includeHebrew ? lexicalHebrew(word) : [];
  const direct = [...lexicalAramaic(word), ...directHebrew];
  if (includeHebrew && HEBREW_NIQQUD.test(token)) {
    const pointed = attestedHebrew(token.replace(HEBREW_ACCENTS, ""));
    if (pointed.length) return formatSquareScriptLemmas(token, [...pointed, ...direct], directHebrew);
  }
  if (direct.length) return formatSquareScriptLemmas(token, direct, directHebrew);

  if (includeHebrew) {
    // An attested full spelling takes precedence over stripping a possible prefix.
    const annotated = attestedHebrew(word);
    if (annotated.length) return formatSquareScriptLemmas(token, annotated);
  }

  const aramaicStems = withoutClitics(word, ARAMAIC_PREFIXES);
  const prefixedHebrew = includeHebrew ? withoutClitics(word, HEBREW_PREFIXES).flatMap(lexicalHebrew) : [];
  const lexical = [...aramaicStems.flatMap(lexicalAramaic), ...prefixedHebrew];
  // Talmudic first-person plural. A stripped form must occur in a lexicon.
  for (const form of [word, ...aramaicStems]) {
    if (form.length >= 6 && form.endsWith("ינן")) {
      lexical.push(...lexicalAramaic(form.slice(0, -3)));
    }
  }
  if (lexical.length) return formatSquareScriptLemmas(token, lexical, prefixedHebrew);

  const roots = [word, ...aramaicStems].flatMap(form => findLemmas(atlasSquare.rows, form));
  return formatSquareScriptLemmas(token, roots);
}

export function syriacDictionaryVariants(input) {
  const word = dictionaryWord(input);
  if (!SYRIAC_WORD.test(word)) return [];

  const candidates = [];
  for (const stem of withoutClitics(word, SYRIAC_PREFIXES)) {
    const roots = findLemmas(atlasSyriac.rows, stem);
    if (roots.length) candidates.push(stem, ...roots);
  }
  candidates.push(...findLemmas(atlasSyriac.rows, word));
  return [...new Set(candidates)];
}
