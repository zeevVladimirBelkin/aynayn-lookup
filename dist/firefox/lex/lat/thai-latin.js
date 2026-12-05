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
import { thaiPronunciationData } from "./thai-pronunciations.js";

// ISO 11940-2:2007 is a pronunciation-based transcription, not the reversible
// ISO 11940 character mapping. The dictionary supplies established readings;
// unknown words use the spelling approximation below. A homograph receives its
// first usable dictionary reading, without guessing its meaning from context.
// Tones and vowel length are omitted. จ is c; syllable-initial อ is '.
// Data attribution, transformation and limitations: THAI-DATA-LICENSE.txt.
let dictionary;
let maximumWordLength = 0;
function pronunciationDictionary() {
  if (!dictionary) {
    dictionary = new Map();
    for (const line of thaiPronunciationData.split("\n")) {
      const separator = line.indexOf("\t");
      if (separator < 1) continue;
      const word = line.slice(0, separator);
      dictionary.set(word, line.slice(separator + 1));
      maximumWordLength = Math.max(maximumWordLength, word.length);
    }
  }
  return dictionary;
}

const initials = {};
for (const [characters, roman] of [
  ["ก", "k"], ["ขฃคฅฆ", "kh"], ["ง", "ng"], ["จ", "c"], ["ฉชฌ", "ch"],
  ["ซศษส", "s"], ["ญย", "y"], ["ฎด", "d"], ["ฏต", "t"], ["ฐฑฒถทธ", "th"],
  ["ณน", "n"], ["บ", "b"], ["ป", "p"], ["ผพภ", "ph"], ["ฝฟ", "f"],
  ["ม", "m"], ["ร", "r"], ["ลฬ", "l"], ["ว", "w"], ["หฮ", "h"], ["อ", "'"]
]) {
  for (const character of characters) initials[character] = roman;
}
const finals = {};
for (const [characters, roman] of [
  ["กขคฆ", "k"], ["ง", "ng"], ["จชซฌฎฏฐฑฒดตถทธศษส", "t"],
  ["ญณนรลฬ", "n"], ["บปพฟภ", "p"], ["ม", "m"], ["ย", "i"], ["ว", "o"]
]) {
  for (const character of characters) finals[character] = roman;
}
const trueClusters = new Set("กร กล กว ขร ขล ขว คร คล คว ฅร ตร ปร ปล ผล พร พล บร บล ดร ฟร ฟล".split(" "));
const leadingHo = new Set(Array.from("งญนมยรลว"));
const postposedVowel = /[ะัาำิีึืุู็]/u;
const preposedVowel = /[เแโใไ]/u;

function normalizeThaiAm(text) {
  // SARA AM's decomposed spelling may place a tone between NIKHAHIT and AA.
  return text.replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/gu, "$1\u0e33");
}

function fallbackSpelling(raw) {
  const removed = new Uint8Array(raw.length);
  // THANTHAKHAT silences its consonant and that consonant's attached marks.
  // Other silent clusters require dictionary knowledge rather than this rule.
  const silent = /[ก-ฮ][ัิีึืฺุู็่้๊๋ํ]*์/gu;
  for (const match of raw.matchAll(silent)) {
    removed.fill(1, match.index, match.index + match[0].length);
  }
  const positions = [];
  const characters = [];
  const nextKept = new Uint32Array(raw.length + 1);
  for (let index = 0; index < raw.length; index++) {
    if (removed[index] || /[่้๊๋์๎]/u.test(raw[index])) continue;
    positions.push(index);
    characters.push(raw[index]);
  }
  let next = characters.length;
  for (let index = raw.length; index >= 0; index--) {
    if (next > 0 && positions[next - 1] === index) next--;
    nextKept[index] = next;
  }
  return { text: characters.join(""), positions, nextKept, length: raw.length };
}

function onsetAt(text, start, hasPreposedVowel) {
  const first = text[start];
  const explicitCluster = text[start + 1] === "ฺ";
  const secondPosition = start + (explicitCluster ? 2 : 1);
  const second = text[secondPosition];
  if (first === "ห" && leadingHo.has(second)) {
    return { roman: initials[second], end: secondPosition + 1 };
  }
  if (first === "อ" && second === "ย") {
    return { roman: "y", end: secondPosition + 1 };
  }
  if (first === "ท" && second === "ร") {
    return { roman: "s", end: secondPosition + 1 };
  }
  const pair = first + second;
  const following = text[secondPosition + 1];
  const clustered = trueClusters.has(pair) && !(second === "ร" && following === "ร")
    && (second !== "ว" || hasPreposedVowel || postposedVowel.test(following || ""));
  if ((clustered || explicitCluster) && initials[second]) {
    return { roman: initials[first] + initials[second], end: secondPosition + 1 };
  }
  return { roman: initials[first], end: start + 1 };
}

function vowelAt(text, start, front) {
  const tail = text.slice(start, start + 5);
  const vowel = (roman, length, coda = true, defaultFinal = "") => ({ roman, end: start + length, coda, defaultFinal });
  if (front === "เ") {
    for (const [spelling, roman, coda] of [
      ["ียะ", "ia", false], ["ีย", "ia", true], ["ือะ", "uea", false], ["ือ", "uea", true],
      ["าะ", "o", false], ["อะ", "oe", false], ["า", "ao", false], ["อ", "oe", true],
      ["ิ", "oe", true], ["็", "e", true]
    ]) {
      if (tail.startsWith(spelling)) return vowel(roman, spelling.length, coda);
    }
    return vowel("e", 0);
  }
  if (front === "แ" || front === "โ") {
    return vowel(front === "แ" ? "ae" : "o", /^[ะ็]/u.test(tail) ? 1 : 0, !tail.startsWith("ะ"));
  }
  if (front === "ไ" || front === "ใ") return vowel("ai", tail.startsWith("ย") ? 1 : 0, false);
  for (const [spelling, roman, coda, defaultFinal] of [
    ["ัวะ", "ua", false], ["ัว", "ua", true], ["ือ", "ue", true],
    ["วย", "uai", false], ["็อ", "o", true], ["รร", "a", true, "n"],
    ["ะ", "a", false], ["ั", "a", true], ["า", "a", true], ["ำ", "am", false],
    ["ิ", "i", true], ["ี", "i", true], ["ึ", "ue", true], ["ื", "ue", true],
    ["ุ", "u", true], ["ู", "u", true], ["อ", "o", true], ["็", "o", true], ["ํ", "am", false]
  ]) {
    if (tail.startsWith(spelling)) return vowel(roman, spelling.length, coda, defaultFinal);
  }
  if (tail.startsWith("ว") && finals[tail[1]] && !postposedVowel.test(tail[2] || "")) return vowel("ua", 1);
  return vowel("", 0);
}

function approximateSyllable(spelling, rawStart) {
  const { text, positions, nextKept, length } = spelling;
  let start = nextKept[rawStart];
  if (start >= text.length) return { roman: "", end: length };
  const finish = (roman, end) => ({ roman, end: positions[end] ?? length });
  if (text[start] === "ฤ" || text[start] === "ฦ") {
    return finish(text[start] === "ฤ" ? "rue" : "lue", start + (text[start + 1] === "ๅ" ? 2 : 1));
  }
  const front = preposedVowel.test(text[start]) ? text[start++] : "";
  if (!initials[text[start]]) {
    const isolatedVowels = { "ะ": "a", "ั": "a", "า": "a", "ำ": "am", "ิ": "i", "ี": "i", "ึ": "ue", "ื": "ue", "ุ": "u", "ู": "u", "ํ": "m" };
    const frontRoman = { "เ": "e", "แ": "ae", "โ": "o", "ใ": "ai", "ไ": "ai" };
    return finish(frontRoman[front] || isolatedVowels[text[start]] || "", front ? start : start + 1);
  }
  let onset = onsetAt(text, start, Boolean(front));
  const next = text[onset.end];
  const afterNext = text[onset.end + 1];
  // False initial clusters receive an unwritten /a/. With preposed vowels,
  // these cover the patterns in ISO 11940-2:2007, 5.3.6-5.3.8.
  const splitFront = front && onset.end === start + 1 && initials[next] && afterNext
    && !postposedVowel.test(next) && !postposedVowel.test(afterNext)
    && ((/[ขฉถส]/u.test(text[start]) && /[งนมยรลว]/u.test(next))
      || (/[กขส]/u.test(text[start]) && !/[รลว]/u.test(next))
      || (/[ตท]/u.test(text[start]) && /[ลว]/u.test(next)));
  if (splitFront) {
    const second = onsetAt(text, onset.end, true);
    onset = { roman: onset.roman + "a" + second.roman, end: second.end };
  } else if (!front && onset.end === start + 1 && initials[next] && !/[อว]/u.test(next)
    && (postposedVowel.test(afterNext || "") || initials[afterNext])) {
    return finish(onset.roman + "a", onset.end);
  }
  const vowel = vowelAt(text, onset.end, front);
  let end = vowel.end;
  let coda = "";
  if (vowel.coda && finals[text[end]] && !postposedVowel.test(text[end + 1] || "")) {
    coda = finals[text[end++]];
  }
  let romanVowel = vowel.roman;
  if (!romanVowel) romanVowel = coda ? "o" : end < text.length ? "a" : "";
  return finish(onset.roman + romanVowel + (coda || vowel.defaultFinal), end);
}

function transcribeWordRun(raw, lexicon) {
  if (!raw) return "";
  if (lexicon.has(raw)) return lexicon.get(raw);
  const spelling = fallbackSpelling(raw);
  const covered = new Uint32Array(raw.length + 1);
  const tokenCount = new Uint32Array(raw.length + 1);
  const choices = new Array(raw.length);
  // Prefer dictionary coverage, then fewer words. Store edges instead of
  // concatenated suffixes so long selections do not require quadratic memory.
  for (let index = raw.length - 1; index >= 0; index--) {
    let best = approximateSyllable(spelling, index);
    let bestCoverage = covered[best.end];
    let bestCount = tokenCount[best.end] + 1;
    // A one-letter headword is usually the letter's spoken name. Use it only
    // for an exact lookup, never as a component inside an unknown word.
    for (let size = Math.min(maximumWordLength, raw.length - index); size >= 2; size--) {
      const word = raw.slice(index, index + size);
      const reading = lexicon.get(word);
      if (reading === undefined) continue;
      const end = index + size;
      const coverage = size + covered[end];
      const count = tokenCount[end] + 1;
      if (coverage > bestCoverage || (coverage === bestCoverage && count < bestCount)) {
        best = { roman: reading, end };
        bestCoverage = coverage;
        bestCount = count;
      }
    }
    choices[index] = best;
    covered[index] = bestCoverage;
    tokenCount[index] = bestCount;
  }
  const result = [];
  for (let index = 0; index < raw.length;) {
    const choice = choices[index];
    result.push(choice.roman);
    index = choice.end;
  }
  return result.join("");
}

export function transliterateThai(text) {
  return String(text ?? "").replace(/[\u0e01-\u0e3a\u0e40-\u0e5b]+/gu, raw => {
    const run = normalizeThaiAm(raw);
    const lexicon = pronunciationDictionary();
    if (lexicon.has(run)) return lexicon.get(run);
    return run.split(/([๐-๙]+|ฯลฯ|[ฯๆ๎๏๚๛])/u).map(part => {
      if (/^[๐-๙]+$/u.test(part)) return Array.from(part, digit => String(digit.charCodeAt(0) - 0x0e50)).join("");
      // Unspoken abbreviation/repetition and document signs have no direct
      // Latin equivalent. Do not invent a city-name expansion/repetition span.
      if (part === "ฯลฯ" || /^[ฯๆ๎๏๚๛]$/u.test(part)) return "";
      return transcribeWordRun(part, lexicon);
    }).join("");
  });
}
