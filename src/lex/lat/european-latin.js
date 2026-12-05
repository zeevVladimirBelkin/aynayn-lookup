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

// ISO 9985:2026; ISO 9984:2026; ISO 843:1997, Type 1 (transliteration).
// The 2026 revisions use U+0027 for Armenian aspirates and Georgian ejectives.
// Greek eta/omega macrons and the distinction between smooth/rough breathing
// are retained. These are written-character equivalents, not phonetic rules.
// Unmapped characters of the covered scripts are omitted. Other scripts in a
// shared Unicode block (notably Coptic) and their combining marks are preserved.
const armenian = {};
Array.from("աբգդեզէըթժիլխծկհձղճմյնշոչպջռսվտրցւփքօֆ").forEach((source, index) => {
  const value = "a b g d e z ē ë t' ž i l x c k h j ġ č m y n š o č' p ǰ ṙ s v t r c' w p' k' ō f".split(" ")[index];
  armenian[source] = value;
  armenian[source.toUpperCase()] = value.toUpperCase();
});
const armenianPunctuation = {
  "։": ".", "ՙ": "ʿ", "՞": "?", "՛": ":", "՜": "!", "՟": "\u0303", "՝": ",", "֊": "-"
};

function transliterateArmenian(run) {
  // Expand only Armenian ligatures; NFKD on the whole input would also change
  // unrelated Latin text, mathematical symbols, and compatibility characters.
  return Array.from(run).map(source => {
    if (source === "և" || /[\uFB13-\uFB17]/u.test(source)) {
      return Array.from(source.normalize("NFKD"), character => armenian[character] ?? character).join("");
    }
    return armenian[source] ?? armenianPunctuation[source] ?? (/\p{Script_Extensions=Armenian}/u.test(source) ? "" : source);
  }).join("").normalize("NFC");
}

const georgian = {};
const georgianValues = "a b g d e v z t i k' l m n o p' zh r s t' u p k gh q' sh ch ts dz ts' ch' kh j h".split(" ");
function addGeorgianCharacter(index, value) {
  // Mkhedruli, Mtavruli, Asomtavruli and Nuskhuri corresponding letters.
  for (const [start, uppercase] of [[0x10d0, false], [0x1c90, true], [0x10a0, true], [0x2d00, false]]) {
    const source = String.fromCodePoint(start + index);
    if (/\p{L}/u.test(source)) georgian[source] = { value, uppercase };
  }
}
georgianValues.forEach((value, index) => addGeorgianCharacter(index, value));
// Historical compatibility extensions, documented by BnF against ISO 9984:1996.
// They are not presented as verified entries of the new 2026 main table.
// https://kitcat.bnf.fr/consignes-catalogage/translitteration-du-georgien
["ē", "y", "w", "h\u0331", "ō", "f"].forEach((value, index) => addGeorgianCharacter(33 + index, value));
const georgianSeparatedPairs = new Set(["gh", "zh", "sh", "kh", "ts", "dz"]);

function caseEquivalent(value, uppercase, nextLowercase) {
  if (!uppercase) return value;
  // The first Latin letter carries titlecase even when preceded by breathing.
  return nextLowercase ? value.replace(/\p{L}/u, letter => letter.toUpperCase()) : value.toUpperCase();
}

function transliterateGeorgian(run) {
  const characters = Array.from(run);
  return characters.map((source, index) => {
    const entry = georgian[source];
    if (!entry) return /\p{Script_Extensions=Georgian}/u.test(source) ? "" : source;
    const previous = georgian[characters[index - 1]];
    const next = georgian[characters[index + 1]];
    // Distinguish two source letters from a single letter yielding a digraph.
    const separator = previous && georgianSeparatedPairs.has(previous.value + entry.value) ? "·" : "";
    return separator + caseEquivalent(entry.value, entry.uppercase, next && !next.uppercase);
  }).join("").normalize("NFC");
}

const greekLetters = {
  "α": "a", "β": "v", "γ": "g", "δ": "d", "ε": "e", "ζ": "z", "η": "ī", "θ": "th",
  "ι": "i", "κ": "k", "λ": "l", "μ": "m", "ν": "n", "ξ": "x", "ο": "o", "π": "p",
  "ρ": "r", "σ": "s", "ς": "s", "τ": "t", "υ": "y", "φ": "f", "χ": "ch", "ψ": "ps", "ω": "ō",
  "ϝ": "w", "ϳ": "j", "ϲ": "s",
  // Unicode's alternate letter forms have the same written equivalents.
  "ϐ": "v", "ϑ": "th", "ϒ": "y", "ϕ": "f", "ϖ": "p", "ϰ": "k", "ϱ": "r", "ϵ": "e"
};
const greekPunctuation = {
  ";": "?", "·": ";", "᾽": "’", "᾿": "’", "῾": "h", "ι": "\u0327", "ͺ": "\u0327",
  "῀": "\u0302", "`": "`", "´": "´", "΄": "´", "΅": "¨\u0301",
  "῍": "’\u0300", "῎": "’\u0301", "῏": "’\u0302",
  "῝": "h\u0300", "῞": "h\u0301", "῟": "h\u0302", "῭": "¨\u0300", "΅": "¨\u0301"
};
const greekCombiningMarks = {
  "\u0300": "\u0300", "\u0301": "\u0301", "\u0308": "\u0308", "\u0342": "\u0302", "\u0345": "\u0327"
};
const greekDiphthongs = new Set(["αι", "ει", "οι", "υι", "αυ", "ευ", "ηυ", "ου"]);
const numeralValues = {};
for (const [characters, multiplier] of [["αβγδεϛζηθ", 1], ["ικλμνξοπϟ", 10], ["ρστυφχψωϡ", 100]]) {
  Array.from(characters).forEach((source, index) => { numeralValues[source] = (index + 1) * multiplier; });
}
Object.assign(numeralValues, { "ϝ": 6, "ϙ": 90 });
const upperKeraia = new Set(["\u0374", "\u02b9"]);

// A fragment may contain only a keraia, or only numerical letters. Integration
// can combine consecutive eligible fragments before requiring an actual numeral.
export function isGreekNumeralText(text) {
  const characters = Array.from(String(text ?? ""));
  return characters.length > 0 && characters.every(source => source === "\u0375" || upperKeraia.has(source) || Object.hasOwn(numeralValues, source.toLowerCase()));
}

export function greekNumeralValue(text) {
  const source = String(text ?? "");
  if (!isGreekNumeralText(source)) return null;
  const characters = Array.from(source);
  let marked = false;
  if (upperKeraia.has(characters[characters.length - 1])) {
    marked = true;
    characters.pop();
  }
  let total = 0;
  let previous = Infinity;
  let thousands = false;
  for (const character of characters) {
    if (character === "\u0375") {
      if (thousands) return null;
      thousands = true;
      marked = true;
      continue;
    }
    const value = numeralValues[character.toLowerCase()];
    if (!value) return null;
    const term = value * (thousands ? 1000 : 1);
    // Alphabetic numerals use descending places, with one symbol per place.
    // A lower keraia multiplies the immediately following symbol by 1000.
    if (term >= previous || Math.floor(Math.log10(term)) === Math.floor(Math.log10(previous))) return null;
    total += term;
    previous = term;
    thousands = false;
  }
  return marked && total > 0 && !thousands ? String(total) : null;
}

function greekTokens(run) {
  const tokens = [];
  for (const character of run) {
    const previous = tokens[tokens.length - 1];
    if (/\p{M}/u.test(character) && previous?.rawLetter) {
      previous.raw += character;
      previous.marks.push(character);
      continue;
    }
    if (/\p{M}/u.test(character) && previous?.punctuation !== undefined) {
      previous.raw += character;
      previous.punctuation += greekCombiningMarks[character] ?? "";
      continue;
    }
    if (Object.hasOwn(greekPunctuation, character)) {
      tokens.push({ raw: character, punctuation: greekPunctuation[character] });
      continue;
    }
    const [base, ...marks] = Array.from(character.normalize("NFD"));
    const lower = base.toLowerCase();
    const letter = Object.hasOwn(greekLetters, lower);
    tokens.push({ raw: character, rawLetter: /\p{L}/u.test(base), letter, lower, marks, uppercase: /\p{Lu}/u.test(base), prefix: "" });
  }
  return tokens;
}

function isDiphthong(first, second) {
  return first?.letter && !first.paired && second?.letter && greekDiphthongs.has(first.lower + second.lower) &&
    !first.marks.some(mark => /[\u0300\u0301\u0308\u0313\u0314\u0342\u0345]/u.test(mark)) &&
    !second.marks.includes("\u0308");
}

function transliterateGreek(run) {
  const numeral = greekNumeralValue(run);
  if (numeral !== null) return numeral;
  const tokens = greekTokens(run);
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (!token.letter) continue;
    const previous = tokens[index - 1];
    const diphthong = isDiphthong(previous, token);
    if (diphthong) token.paired = true;
    if (diphthong && token.lower === "υ" && /[αεο]/u.test(previous.lower)) token.value = "u";
    const breathing = token.marks.includes("\u0314") ? "h" : token.marks.includes("\u0313") ? "’" : "";
    if (!breathing) continue;
    if (token.lower === "ρ" && breathing === "h") {
      token.value = "rh";
    } else {
      (diphthong ? previous : token).prefix += breathing;
    }
  }
  return tokens.map((token, index) => {
    if (!token.letter) {
      return token.punctuation ?? (/\p{Script_Extensions=Greek}/u.test(Array.from(token.raw)[0]) || upperKeraia.has(token.raw) ? "" : token.raw);
    }
    const next = tokens[index + 1];
    const value = token.prefix + (token.value ?? greekLetters[token.lower]);
    const marks = token.marks.filter(mark => mark !== "\u0313" && mark !== "\u0314")
      .map(mark => greekCombiningMarks[mark] ?? "").join("");
    return (caseEquivalent(value, token.uppercase, next?.letter && !next.uppercase) + marks).normalize("NFC");
  }).join("");
}

// A common modifier prime belongs to a Greek run only after Greek context.
// Coptic in the shared block forms a boundary, preserving its marks and primes.
// The three explicit punctuation characters have Unicode's Common script.
const greekRunCharacter = "(?=[\\p{Script_Extensions=Greek}\\u037e\\u0385\\u0387])[\\u0370-\\u03ff\\u1f00-\\u1fff]\\p{M}*";
const europeanRuns = new RegExp(
  "[\\u0531-\\u058f\\ufb13-\\ufb17]+|[\\u10a0-\\u10ff\\u1c90-\\u1cbf\\u2d00-\\u2d2f]+|" +
  greekRunCharacter + "(?:" + greekRunCharacter + "|\\u02b9)*", "gu"
);

export function transliterateEuropean(text, preferences = {}) {
  return String(text ?? "").replace(
    europeanRuns,
    run => {
      if (/^[\u0531-\u058f\ufb13-\ufb17]/u.test(run)) return preferences.translitArmenian === false ? run : transliterateArmenian(run);
      if (/^[\u10a0-\u10ff\u1c90-\u1cbf\u2d00-\u2d2f]/u.test(run)) return preferences.translitGeorgian === false ? run : transliterateGeorgian(run);
      return preferences.translitGreek === false ? run : transliterateGreek(run);
    }
  );
}
