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
import { createSandhiSplitter } from "./vendor/vidyut-sandhi/index.js";
import { findSandhiSplits } from "./vendor/sanskrit-parser/index.js";

// Use the written Sanskrit sounds so display and reading preferences cannot
// change search spelling. SLP1 uses one character per sound in this alphabet.
const vowels = "अआइईउऊऋॠऌॡएऐओऔ";
const vowelSigns = " ािीुूृॄॢॣेैोौ";
const slpVowels = "aAiIuUfFxXeEoO";
const consonants = "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ";
const slpConsonants = "kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshL";
const marks = "ंःऽ";
const slpMarks = "MH'";
const virama = "्";
const MAX_INPUT_LENGTH = 96;
const MAX_PATHS = 128;

export function toSlp1(word) {
  let result = "";
  let pendingConsonant = false;
  for (const letter of word) {
    if (pendingConsonant) {
      pendingConsonant = false;
      if (letter === virama) continue;
      const vowel = vowelSigns.indexOf(letter);
      if (vowel > 0) {
        result += slpVowels[vowel];
        continue;
      }
      result += "a";
    }
    const consonant = consonants.indexOf(letter);
    const vowel = vowels.indexOf(letter);
    const mark = marks.indexOf(letter);
    if (consonant >= 0) {
      result += slpConsonants[consonant];
      pendingConsonant = true;
    } else if (vowel >= 0) {
      result += slpVowels[vowel];
    } else if (mark >= 0) {
      result += slpMarks[mark];
    } else {
      return "";
    }
  }
  return pendingConsonant ? result + "a" : result;
}

export function toDevanagari(word) {
  let result = "";
  let pendingConsonant = false;
  for (const sound of word) {
    const vowel = slpVowels.indexOf(sound);
    if (vowel >= 0) {
      result += pendingConsonant ? (vowel === 0 ? "" : vowelSigns[vowel]) : vowels[vowel];
      pendingConsonant = false;
      continue;
    }
    if (pendingConsonant) result += virama;
    const consonant = slpConsonants.indexOf(sound);
    const mark = slpMarks.indexOf(sound);
    if (consonant >= 0) {
      result += consonants[consonant];
      pendingConsonant = true;
    } else if (mark >= 0) {
      result += marks[mark];
      pendingConsonant = false;
    } else {
      return "";
    }
  }
  return pendingConsonant ? result + virama : result;
}

export function vedicDictionarySpelling(word) {
  const slp = toSlp1(word);
  const normalized = slp.replace(/([aAiIuUfFxXeEoO])L(h?)(?=[aAiIuUfFxXeEoO])/gu,
    (_match, vowel, aspiration) => vowel + (aspiration ? "Q" : "q"));
  return normalized === slp ? word : toDevanagari(normalized);
}

let splitter = null;
let loadingRules = null;

async function loadRules() {
  try {
    const response = await fetch(new URL("vendor/vidyut-sandhi/rules.csv", import.meta.url));
    if (response.ok) splitter = createSandhiSplitter(await response.text());
  } catch {
    // The normal lookup can still run when local sandhi data is unavailable.
  }
  return splitter;
}

function prepareSplitter() {
  if (splitter) return splitter;
  loadingRules ??= loadRules().finally(() => { loadingRules = null; });
  return loadingRules;
}

export async function splitSanskritWord(word, isKnownWord) {
  const sandhi = await prepareSplitter();
  return sandhi ? collectSanskritSplits(word, isKnownWord, sandhi) : [];
}

export function collectSanskritSplits(word, isKnownWord, sandhi) {
  if (word.length > MAX_INPUT_LENGTH) return [];
  const slp1 = toSlp1(word);
  if (!slp1 || slp1.length > MAX_INPUT_LENGTH) return [];

  const spellings = new Map();
  function lookupSpelling(component) {
    if (!/[aAiIuUfFxXeEoO]/u.test(component)) return "";
    if (spellings.has(component)) return spellings.get(component);
    // Vidyut restores the underlying s/r. Prefer the attested visarga
    // spelling for a word taken out of its joined context.
    const visarga = /[aAiIuUfFxXeEoO][sr]$/u.test(component)
      ? toDevanagari(component.slice(0, -1) + "H") : "";
    const literal = toDevanagari(component);
    const spelling = visarga && isKnownWord(visarga) ? visarga
      : literal && isKnownWord(literal) ? literal : "";
    spellings.set(component, spelling);
    return spelling;
  }

  const proposals = new Map();
  function split(text) {
    if (!proposals.has(text)) proposals.set(text, sandhi.splitAll(text));
    return proposals.get(text);
  }
  const paths = findSandhiSplits(slp1, {
    split,
    isWord: component => Boolean(lookupSpelling(component)),
    maxParts: 3,
    limit: MAX_PATHS
  });
  // A truncated search cannot establish a margin over the omitted paths.
  if (paths.length === MAX_PATHS) return [];
  const suggestions = new Map();
  const knownWholeWord = isKnownWord(word);
  for (const path of paths) {
    if (path.length < 2) continue;
    const words = path.map(lookupSpelling);
    const changes = changedBoundaries(slp1, path, split);
    if (!changes && knownWholeWord) continue;
    const key = words.join(" ");
    if ((suggestions.get(key)?.changes ?? -1) < changes) suggestions.set(key, { words, changes });
  }
  return Array.from(suggestions.values());
}

function changedBoundaries(word, path, split) {
  let remainders = new Map([[word, 0]]);
  for (const part of path.slice(0, -1)) {
    const next = new Map();
    for (const [remainder, changes] of remainders) {
      for (const proposal of split(remainder)) {
        if (!proposal.isValid || proposal.isRecursive || proposal.first !== part || !proposal.second) continue;
        const count = changes + Number(proposal.first + proposal.second !== remainder);
        if ((next.get(proposal.second) ?? -1) < count) next.set(proposal.second, count);
      }
    }
    remainders = next;
  }
  let best = 0;
  const last = path.at(-1);
  for (const [remainder, changes] of remainders) {
    // A restoration at the final visarga is not a change at an internal boundary.
    if (remainder === last || split(remainder).some(candidate =>
      candidate.isValid && !candidate.isRecursive && candidate.first === last && candidate.second === "")) {
      best = Math.max(best, changes);
    }
  }
  return best;
}
