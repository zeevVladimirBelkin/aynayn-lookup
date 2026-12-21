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
import { splitSanskritWord, vedicDictionarySpelling } from "./sanskrit-sandhi.js";
import { attestedSanskritSplit, chooseSanskritSplit, prepareSandhiData, scoreSanskritSplits } from
  "./sanskrit-sandhi-ranking.js";
import { findLemmas, prepareLemmaTable } from "../lemma-table.js";

const dictionaries = {
  hi: { file: "hindi.tsv", rows: null, loading: null },
  sa: { file: "sanskrit.tsv", rows: null, loading: null, headwords: null }
};

function lookupWord(input) {
  const tokens = input.match(/[\p{L}\p{M}\p{N}\u200C\u200D]+/gu);
  if (tokens?.length !== 1) {
    return "";
  }
  const word = tokens[0].replace(/[\u0951-\u0954\u1CD0-\u1CD2\u200C\u200D]/gu, "").normalize("NFC");
  return /^\p{L}/u.test(word) && /^\p{Script_Extensions=Devanagari}+$/u.test(word) &&
    !/\p{N}/u.test(word) ? word : "";
}

function prepareDictionary(dictionary) {
  return prepareLemmaTable(dictionary, import.meta.url);
}

export async function prepareDevanagariLookup(input) {
  if (lookupWord(input)) {
    await Promise.all(Object.values(dictionaries).map(prepareDictionary));
  }
}

// Monier-Williams, s.v. madhucchandas. The heading of Ṛgveda 1.1 has
// madhucchandā before vaiśvāmitraḥ.
const madhucchandas = [{ form: "मधु" }, { form: "छन्दस्" }];
const morphology = new Map([
  // ṛtv-ij, from ṛtu and √yaj (Sanskrit as an Indo-European Language,
  // Selective Etymological Dictionary, s.v. yaj).
  ["ऋत्विज्", [{ form: "ऋतु" }, { form: "इज्", lookupForm: "यज्" }]],
  ["मधुच्छन्दस्", madhucchandas],
  ["मधुच्छन्दा", madhucchandas]
]);

function sanskritLemmas(word) {
  const lemmas = findLemmas(dictionaries.sa.rows, word);
  if (lemmas.length) return lemmas;
  // Alternate spelling in the supplied text of Ṛgveda 1.1.1.
  return word === "रत्वीजम" ? ["ऋत्विज्"] : [];
}

function isSanskritHeadword(word) {
  const dictionary = dictionaries.sa;
  if (!dictionary.rows) return false;
  if (!dictionary.headwords) {
    dictionary.headwords = new Set();
    for (const row of dictionary.rows) {
      const headwords = row.slice(row.indexOf("\t") + 1).split("\t");
      for (const headword of headwords) dictionary.headwords.add(headword);
    }
  }
  return dictionary.headwords.has(word);
}

const VISARGA_BEFORE_STOP = { च: "श्", छ: "श्", ट: "ष्", ठ: "ष्", त: "स्", थ: "स्" };
const DEVANAGARI_CONSONANT = /^[क-हक़-य़]$/u;

export function sanskritSplitComparisonKey(forms) {
  return forms.map((form, index) => {
    const onset = forms[index + 1]?.[0] ?? "";
    if (form.endsWith("म्") && DEVANAGARI_CONSONANT.test(onset)) {
      return form.slice(0, -2) + "ं";
    }
    const ending = VISARGA_BEFORE_STOP[onset];
    return ending && form.endsWith("ः") ? form.slice(0, -1) + ending : form;
  }).join(" ");
}

function splitSanskritMorphology(word, lemmasFor) {
  // Bound the search on long input and leave combining marks attached to their letters.
  if (word.length > 96) return null;
  const boundaries = Array.from(word.matchAll(/\p{L}/gu), match => match.index);
  boundaries.push(word.length);
  const end = boundaries.length - 1;
  const paths = [];
  paths[end] = [{ score: 0, parts: [] }];
  for (let start = end - 2; start >= 0; start--) {
    const candidates = [];
    // Two letters per part rule out most accidental single-letter matches.
    for (let next = start === 0 ? end - 2 : end; next >= start + 2; next--) {
      if (!paths[next]?.length) continue;
      const form = word.slice(boundaries[start], boundaries[next]);
      // Require stronger evidence for a component between two other parts.
      if (start > 0 && next < end && !isSanskritHeadword(form)) continue;
      const lemmas = lemmasFor(form);
      if (!lemmas.length) continue;
      const part = { form, lookupForm: lemmas.length === 1 ? lemmas[0] : form };
      for (const tail of paths[next]) {
        // Squared lengths favor long matches across the entire word.
        candidates.push({ score: (next - start) ** 2 + tail.score, parts: [part, ...tail.parts] });
      }
    }
    paths[start] = candidates.sort((a, b) => b.score - a.score).slice(0, 2);
  }
  const [best, second] = paths[0] ?? [];
  return best && (!second || best.score - second.score >= 4) ? best.parts : null;
}

export async function sanskritMorphology(input, { contextText = "" } = {}) {
  const word = lookupWord(input);
  if (!word) return [];
  if (!await prepareSandhiData()) return [];
  const dictionary = dictionaries.sa;
  await prepareDictionary(dictionary);
  const forms = new Set([word, ...sanskritLemmas(word)]);
  for (const form of forms) {
    if (morphology.has(form)) return [morphology.get(form)];
  }
  const lemmaCache = new Map();
  let attestedKeys;
  for (const form of forms) {
    const parts = splitSanskritMorphology(form, component => {
      if (!lemmaCache.has(component)) {
        lemmaCache.set(component, isSanskritHeadword(component) ? [component] : findLemmas(dictionary.rows, component));
      }
      return lemmaCache.get(component);
    });
    if (!parts) continue;
    attestedKeys ??= (await sanskritSandhiSuggestions(input, { attestedOnly: true, contextText }))
      .map(sanskritSplitComparisonKey);
    if (!attestedKeys.length || attestedKeys.includes(sanskritSplitComparisonKey(parts.map(part => part.form)))) {
      return [parts];
    }
  }
  return [];
}

export async function sanskritSandhiSuggestions(input, { attestedOnly = false, contextText = "" } = {}) {
  const word = lookupWord(input);
  if (!word) return [];
  const data = await prepareSandhiData();
  if (!data) return [];
  const register = /[ळ\u0951-\u0954\u1CD0-\u1CF9]/u.test(input + contextText) ? "vedic" : "classical";
  const exact = attestedSanskritSplit(data.splits, word, register);
  if (exact !== null) return exact;

  const dictionary = dictionaries.sa;
  await prepareDictionary(dictionary);
  for (const lemma of sanskritLemmas(word)) {
    const confirmed = attestedSanskritSplit(data.splits, lemma, register);
    if (confirmed !== null) return confirmed;
  }
  // A doubled consonantal r can stand for r + vocalic ṛ in a transcription.
  // Only use this spelling when it leads to an attested split.
  const normalizedR = word.replaceAll("र्र्", "र्ऋ");
  if (normalizedR !== word) {
    for (const spelling of [normalizedR, ...sanskritLemmas(normalizedR)]) {
      const confirmed = attestedSanskritSplit(data.splits, spelling, register);
      if (confirmed !== null) return confirmed;
    }
  }
  if (attestedOnly) return [];
  const profile = data.models[register];
  if (!profile.calibration || !dictionary.rows) return [];
  function lemmasFor(component) {
    const lemmas = findLemmas(dictionary.rows, component);
    if (lemmas.length) return lemmas;
    return isSanskritHeadword(component) ? [component] : [];
  }
  const normalize = register === "vedic" ? vedicDictionarySpelling : value => value;
  const candidates = await splitSanskritWord(word, component => {
    const spelling = normalize(component);
    return Object.hasOwn(profile.forms, component) || Object.hasOwn(profile.forms, spelling) ||
      lemmasFor(spelling).length > 0;
  });
  if (!candidates.length) return [];
  const scores = scoreSanskritSplits(profile, word, candidates, lemmasFor, normalize);
  return chooseSanskritSplit(scores, profile.calibration);
}

// Keep the selected outer split intact. Expand only corpus-attested sandhi
// and the same morphology that would be shown on a separate lookup.
export async function expandSanskritComponents(words, { contextText = "", input = "", isCurrent = () => true } = {}) {
  const cache = new Map();
  let remaining = 32;
  const asPart = word => typeof word === "string" ? { form: word } : { ...word };
  async function components(form) {
    if (!cache.has(form)) {
      cache.set(form, (async () => {
        const sandhi = await sanskritSandhiSuggestions(form, { attestedOnly: true, contextText });
        const morph = await sanskritMorphology(form, { contextText });
        if (sandhi.length === 1) {
          const key = sanskritSplitComparisonKey(sandhi[0]);
          const matching = morph.find(parts => sanskritSplitComparisonKey(parts.map(part => part.form)) === key);
          return sandhi[0].map((form, index) => ({ form, lookupForm: matching?.[index]?.lookupForm }));
        }
        return morph.length === 1 ? morph[0] : [];
      })());
    }
    return cache.get(form);
  }
  async function expand(word, ancestors, depth) {
    const part = asPart(word);
    if (!isCurrent() || depth >= 3 || remaining <= 0 || ancestors.has(part.form)) return part;
    const path = new Set(ancestors).add(part.form);
    const children = await components(part.form);
    if (!isCurrent() || children.length < 2 || children.length > remaining ||
        children.some(child => path.has(asPart(child).form))) return part;
    remaining -= children.length;
    part.children = [];
    for (const child of children) part.children.push(await expand(child, path, depth + 1));
    return part;
  }
  const result = [];
  const ancestors = new Set(input ? [lookupWord(input)] : []);
  for (const word of words) result.push(await expand(word, ancestors, 0));
  return result;
}

export function devanagariDictionaryQueries(input, order) {
  const word = lookupWord(input);
  if (!word) {
    return null;
  }

  let hindi = findLemmas(dictionaries.hi.rows, word);
  if (!hindi.length) {
    // Hindi perfective forms can be written with or without य, as in खाए/खाये.
    const alternate = word.replace(/(?<=.)[एई](?=[ँं]?$)/u, vowel => vowel === "ए" ? "ये" : "यी");
    if (alternate !== word) {
      hindi = findLemmas(dictionaries.hi.rows, alternate);
    }
  }
  const sanskrit = sanskritLemmas(word);
  const hindiFirst = [...new Set([input, word, ...hindi, ...sanskrit])];
  const sanskritFirst = [...new Set([input, word, ...sanskrit, ...hindi])];
  let general = order === "hindi-first" ? hindiFirst : sanskritFirst;
  if (order === "longest-first") {
    const fallbacks = sanskritFirst.slice(1);
    fallbacks.sort((left, right) => Array.from(right).length - Array.from(left).length);
    general = [input, ...fallbacks];
  }
  return { general, hi: hindiFirst, sa: sanskritFirst };
}
