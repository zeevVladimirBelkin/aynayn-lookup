/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
const MAX_SUGGESTIONS = 3;

function toSlp1(word) {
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

function toDevanagari(word) {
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
  if (word.length > MAX_INPUT_LENGTH) return [];
  const slp1 = toSlp1(word);
  if (!slp1 || slp1.length > MAX_INPUT_LENGTH) return [];
  const sandhi = await prepareSplitter();
  if (!sandhi) return [];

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

  const paths = findSandhiSplits(slp1, {
    split: text => sandhi.splitAll(text).sort((left, right) =>
      Number(right.kind === "standard") - Number(left.kind === "standard")),
    isWord: component => Boolean(lookupSpelling(component)),
    maxParts: 3,
    limit: 12
  });
  const suggestions = [];
  const seen = new Set();
  const knownWholeWord = isKnownWord(word);
  for (const path of paths) {
    if (path.length < 2) continue;
    if (suggestions.length && path.length > suggestions[0].length) break;
    const words = path.map(lookupSpelling);
    if (knownWholeWord && words.map(toSlp1).join("") === slp1) continue;
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push(words);
    if (suggestions.length === MAX_SUGGESTIONS) break;
  }
  return suggestions;
}
