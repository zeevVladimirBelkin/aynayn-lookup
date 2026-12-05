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
// ALA-LC Amharic (2011), including Ge'ez, with the additional Tigrinya (2011)
// q-macron and xw rows. Transcribed from the official Word source documents:
// https://www.loc.gov/catdir/cpso/romanization/amharic.doc
// https://www.loc.gov/catdir/cpso/romanization/tigrinya.doc
const syllables = new Map();
const rows = [
  [0x1200, 'h'], [0x1208, 'l'], [0x1210, 'ḥ'], [0x1218, 'm'], [0x1220, 'ś'],
  [0x1228, 'r'], [0x1230, 's'], [0x1238, 'š'], [0x1240, 'q'], [0x1250, 'q̄'],
  [0x1260, 'b'], [0x1268, 'v'], [0x1270, 't'], [0x1278, 'č'], [0x1280, 'h\u0332'],
  [0x1290, 'n'], [0x1298, 'ñ'], [0x12a0, 'ʼ'], [0x12a8, 'k'], [0x12b8, 'x'],
  [0x12c8, 'w'], [0x12d0, 'ʻ'], [0x12d8, 'z'], [0x12e0, 'ž'], [0x12e8, 'y'],
  [0x12f0, 'd'], [0x1300, 'ǧ'], [0x1308, 'g'], [0x1320, 'ṭ'], [0x1328, 'ċ'],
  [0x1330, 'p̣'], [0x1338, 'ṣ'], [0x1340, 'ṡ'], [0x1348, 'f'], [0x1350, 'p']
];
// In Amharic these historical guttural rows merge first-order ə with a.
// https://catalog.ldc.upenn.edu/docs/LDC2019S22/LSP_307_performer09292015.pdf
const firstOrderA = new Set([0x1200, 0x1210, 0x1280, 0x12a0, 0x12d0]);
for (const [start, consonant] of rows) {
  ['a', 'u', 'i', 'ā', 'é', 'e', 'o'].forEach((vowel, order) => {
    syllables.set(String.fromCodePoint(start + order), {
      consonant, vowel, order, firstOrderA: firstOrderA.has(start),
      // The two vowel-carrier rows have only 'e', without a vowelless variant.
      optionalVowel: order === 5 && start !== 0x12a0 && start !== 0x12d0
    });
  });
}
for (const [start, consonant] of [[0x1248, 'q'], [0x1258, 'q̄'], [0x1288, 'h\u0332'],
  [0x12b0, 'k'], [0x12c0, 'x'], [0x1310, 'g']]) {
  for (const [offset, vowel] of [[0, 'a'], [2, 'i'], [3, 'ā'], [4, 'é'], [5, 'e']]) {
    syllables.set(String.fromCodePoint(start + offset), {
      consonant: consonant + 'w', vowel, order: offset, firstOrderA: start === 0x1288
    });
  }
}
// Explicit wa/ya forms and the special initial, rather than inferred eighth
// orders: the ALA-LC tables distinguish wa and wā in these entries.
for (const [character, literal] of Object.entries({
  'ሏ': 'lwa', 'ሟ': 'mwa', 'ሯ': 'rwa', 'ሷ': 'swa', 'ሿ': 'šwa', 'ቧ': 'bwa',
  'ቷ': 'twa', 'ቿ': 'čwa', 'ኗ': 'nwa', 'ኟ': 'ñwa', 'ዟ': 'zwa', 'ዧ': 'žwa',
  'ዯ': 'ywa', 'ዷ': 'dwa', 'ጇ': 'ǧwa', 'ጧ': 'ṭwā', 'ጯ': 'ċwā', 'ጿ': 'ṣwā',
  'ፏ': 'fwā', 'ፘ': 'rya', 'ፙ': 'mya', 'ፚ': 'fya', 'ኧ': 'ă'
})) syllables.set(character, { literal });

// Punctuation retains the extension's existing equivalents; ALA-LC's tables
// specify syllables rather than these punctuation conventions.
const punctuation = { '፡': ' ', '።': '.', '፣': ',', '፤': ';', '፥': ':', '፦': '::', '፧': '?', '፨': '¶' };

function convertWord(word, approximate, pronunciation) {
  let previousHasVowel = false;
  return word.map((syllable, index) => {
    if (syllable.literal) { previousHasVowel = true; return syllable.literal; }
    let vowel = syllable.vowel;
    if (approximate && syllable.optionalVowel) {
      // ALA-LC lists e/C alternatives. This spelling heuristic retains an
      // initial vowel, drops a final one, and breaks long consonant clusters.
      // It cannot resolve language-specific pronunciations or unwritten doubling.
      vowel = index === 0 ? 'e' : index === word.length - 1 ? '' : previousHasVowel ? '' : 'e';
    }
    // Change spelling only after deciding whether the vowel is retained.
    if (pronunciation) {
      if (syllable.order === 0 && !syllable.firstOrderA) vowel = 'e';
      else if (syllable.order === 5 && vowel) vowel = 'ɨ';
    }
    previousHasVowel = vowel !== '';
    return syllable.consonant + vowel;
  }).join('').normalize('NFC');
}

export function transliterateEthiopic(text, preferences = {}) {
  const approximate = preferences.approximateEthiopicVowels !== false;
  const pronunciation = preferences.pronunciationEthiopicVowels !== false;
  return String(text ?? '').replace(/\p{Script_Extensions=Ethiopic}+/gu, run => {
    let output = '', word = [];
    function flush() { output += convertWord(word, approximate, pronunciation); word = []; }
    for (const character of run) {
      const syllable = syllables.get(character);
      if (syllable) word.push(syllable);
      else if (/\p{M}/u.test(character)) continue;
      else {
        flush();
        // Numerals are always left to the established Ge'ez number converter.
        output += /[\u1369-\u137c]/u.test(character) ? character : punctuation[character] ?? '';
      }
    }
    flush();
    return output;
  });
}
