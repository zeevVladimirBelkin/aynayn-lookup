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
import { transliterateHindi } from '../hi/hindi.js';
import { transliterateSanskritReading, sanskritReadingProfileFromPreferences } from './sanskrit-reading.js';
import { brahmiToDevanagari } from './devanagari-input.js';
// ISO 15919:2001, annex A; uniform vowels, simplified nasalization, uniform
// alveolars and diacritics. All inherent vowels are written (rule 2).
const units = new Map();
const numerals = new Map();
const consonants = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'ṅ', 0x1a: 'c', 0x1b: 'ch',
  0x1c: 'j', 0x1d: 'jh', 0x1e: 'ñ', 0x1f: 'ṭ', 0x20: 'ṭh', 0x21: 'ḍ', 0x22: 'ḍh',
  0x23: 'ṇ', 0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'ṉ',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm', 0x2f: 'y', 0x30: 'r',
  0x31: 'ṟ', 0x32: 'l', 0x33: 'ḷ', 0x34: 'ḻ', 0x35: 'v', 0x36: 'ś', 0x37: 'ṣ', 0x38: 's', 0x39: 'h'
};
const vowels = {
  5: 'a', 6: 'ā', 7: 'i', 8: 'ī', 9: 'u', 10: 'ū', 11: 'r̥', 12: 'l̥',
  13: 'ê', 14: 'e', 15: 'ē', 16: 'ai', 17: 'ô', 18: 'o', 19: 'ō', 20: 'au', 0x60: 'r̥̄', 0x61: 'l̥̄'
};
const vowelSigns = {
  0x3e: 'ā', 0x3f: 'i', 0x40: 'ī', 0x41: 'u', 0x42: 'ū', 0x43: 'r̥', 0x44: 'r̥̄',
  0x45: 'ê', 0x46: 'e', 0x47: 'ē', 0x48: 'ai', 0x49: 'ô', 0x4a: 'o', 0x4b: 'ō', 0x4c: 'au', 0x62: 'l̥', 0x63: 'l̥̄'
};
function add(cp, kind, value, script) {
  units.set(String.fromCodePoint(cp), { kind, value, script });
}
function addLetters(base, table, kind) {
  for (const [offset, value] of Object.entries(table)) {
    const cp = base + Number(offset);
    if (/\p{L}/u.test(String.fromCodePoint(cp))) add(cp, kind, value, base);
  }
}
for (const base of [0x900, 0x980, 0xa00, 0xa80, 0xb00, 0xb80, 0xc00, 0xc80, 0xd00]) {
  addLetters(base, consonants, 'consonant');
  addLetters(base, vowels, 'vowel');
  for (const [offset, value] of Object.entries(vowelSigns)) {
    const cp = base + Number(offset);
    if (/\p{M}/u.test(String.fromCodePoint(cp))) add(cp, 'matra', value, base);
  }
  add(base + 0x3c, 'nukta', '', base);
  add(base + 0x4d, 'virama', '', base);
  add(base + 1, 'nasal', 'm̐', base);
  add(base + 2, 'nasal', 'ṁ', base);
  add(base + 3, 'nasal', 'ḥ', base);
  add(base + 0x3d, 'literal', ':’', base);
  for (let digit = 0; digit < 10; digit++) {
    const character = String.fromCodePoint(base + 0x66 + digit);
    if (/\p{Nd}/u.test(character)) numerals.set(character, { value: digit });
  }
}
// Nukta forms, including canonical decompositions of the encoded letters.
const nukta = new Map();
for (const base of [0x900, 0x980, 0xa00, 0xa80, 0xb00, 0xc80]) {
  for (const [offset, value] of Object.entries({ 0x15: 'q', 0x16: 'ḵh', 0x17: 'ġ', 0x1c: 'z', 0x21: 'ṛ', 0x22: 'ṛh', 0x2b: 'f', 0x2f: 'ẏ' })) {
    nukta.set(String.fromCodePoint(base + Number(offset)), value);
  }
}
for (const [cp, value] of [[0x950, 'ōṁ'], [0xad0, 'ōṁ'], [0xbd0, 'ōṁ'], [0x9ce, 't'],
  [0x9f0, 'r'], [0x9f1, 'v'], [0xb71, 'w'], [0xc58, 'ĉ'], [0xc59, 'z'], [0xc5a, 'ṟ'],
  [0xcde, 'ḻ'], [0xd3a, 'ṯ'], [0xa5c, 'ṛ']]) {
  add(cp, [0x950, 0xad0, 0xbd0].includes(cp) ? 'literal' : cp === 0x9ce ? 'pure' : 'consonant', value, cp & ~0x7f);
}
add(0xa70, 'nasal', 'ṃ', 0xa00);
add(0xb83, 'literal', 'ḵ', 0xb80);
add(0xa71, 'addak', '', 0xa00);
add(0xa01, 'nasal', 'm̐', 0xa00);
add(0x900, 'nasal', 'm̐', 0x900);
add(0x9fc, 'nasal', 'ṁ', 0x980);
for (const [cp, value] of [[0xd54, 'm'], [0xd55, 'y'], [0xd56, 'ḻ'], [0xd7a, 'ṇ'], [0xd7b, 'n'], [0xd7c, 'r'], [0xd7d, 'l'], [0xd7e, 'ḷ'], [0xd7f, 'k']]) add(cp, 'pure', value, 0xd00);

// Sinhala uses a different Unicode layout.
const sinhala = 0xd80;
addLetters(sinhala, { 5: 'a', 6: 'ā', 7: 'æ', 8: 'ǣ', 9: 'i', 10: 'ī', 11: 'u', 12: 'ū', 13: 'r̥', 14: 'r̥̄', 15: 'l̥', 16: 'l̥̄', 17: 'e', 18: 'ē', 19: 'ai', 20: 'o', 21: 'ō', 22: 'au' }, 'vowel');
addLetters(sinhala, { 0x1a: 'k', 0x1b: 'kh', 0x1c: 'g', 0x1d: 'gh', 0x1e: 'ṅ', 0x1f: 'n̆g',
  0x20: 'c', 0x21: 'ch', 0x22: 'j', 0x23: 'jh', 0x24: 'ñ', 0x25: 'jñ', 0x26: 'n̆j',
  0x27: 'ṭ', 0x28: 'ṭh', 0x29: 'ḍ', 0x2a: 'ḍh', 0x2b: 'ṇ', 0x2c: 'n̆ḍ', 0x2d: 't', 0x2e: 'th',
  0x2f: 'd', 0x30: 'dh', 0x31: 'n', 0x33: 'n̆d', 0x34: 'p', 0x35: 'ph', 0x36: 'b', 0x37: 'bh',
  0x38: 'm', 0x39: 'm̆b', 0x3a: 'y', 0x3b: 'r', 0x3d: 'l', 0x40: 'v', 0x41: 'ś', 0x42: 'ṣ', 0x43: 's', 0x44: 'h', 0x45: 'ḷ', 0x46: 'f' }, 'consonant');
for (const [cp, value] of Object.entries({ 0xdcf: 'ā', 0xdd0: 'æ', 0xdd1: 'ǣ', 0xdd2: 'i', 0xdd3: 'ī', 0xdd4: 'u', 0xdd6: 'ū', 0xdd8: 'r̥', 0xdd9: 'e', 0xdda: 'ē', 0xddb: 'ai', 0xddc: 'o', 0xddd: 'ō', 0xdde: 'au', 0xddf: 'l̥', 0xdf2: 'r̥̄', 0xdf3: 'l̥̄' })) add(Number(cp), 'matra', value, sinhala);
add(0xdca, 'virama', '', sinhala);
add(0xd82, 'nasal', 'ṁ', sinhala);
add(0xd83, 'nasal', 'ḥ', sinhala);
for (let digit = 0; digit < 10; digit++) numerals.set(String.fromCodePoint(0xde6 + digit), { value: digit });
for (const start of [0xbf0, 0xd70]) [10, 100, 1000].forEach((value, index) => numerals.set(String.fromCodePoint(start + index), { value, multiplier: true }));
for (let digit = 1; digit <= 9; digit++) {
  numerals.set(String.fromCodePoint(0x111e0 + digit), { value: digit });
  numerals.set(String.fromCodePoint(0x111e9 + digit), { value: digit * 10, additive: true });
}
numerals.set(String.fromCodePoint(0x111f3), { value: 100, multiplier: true });
numerals.set(String.fromCodePoint(0x111f4), { value: 1000, multiplier: true });
for (let digit = 0; digit < 10; digit++) numerals.set(String.fromCodePoint(0x11066 + digit), { value: digit });
for (let digit = 1; digit <= 9; digit++) {
  numerals.set(String.fromCodePoint(0x11051 + digit), { value: digit, brahmi: true });
  numerals.set(String.fromCodePoint(0x1105a + digit), { value: digit * 10, brahmi: true });
}
numerals.set('\u{11064}', { value: 100, brahmi: true });
numerals.set('\u{11065}', { value: 1000, brahmi: true });
numerals.set('\u{1107f}', { brahmiJoiner: true });
for (const [cp, value] of [[0x964, '.'], [0x965, '..'], [0x970, '.']]) add(cp, 'literal', value, 0x900);
add(0x951, 'accent', '\u0301', 0x900);
add(0x952, 'accent', '\u0332', 0x900);
add(0x1cf5, 'literal', 'ẖ', 0x900);
add(0x1cf6, 'literal', 'ḫ', 0x900);
// Some ordinary letters (not only the loan-letter series) decompose into a
// base plus nukta. Preserve their own table-A.1 equivalents after NFD.
for (const [character, unit] of units) {
  if (unit.kind !== 'consonant') continue;
  const decomposition = Array.from(character.normalize('NFD'));
  if (decomposition.length === 2 && units.get(decomposition[1])?.kind === 'nukta') nukta.set(decomposition[0], unit.value);
}

export function indicNumeralValue(text) {
  const items = Array.from(text, character => numerals.get(character));
  if (!items.length || items.some(item => !item)) return null;
  if (items.some(item => item.brahmi || item.brahmiJoiner)) {
    let total = 0;
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (!item.brahmi) return null;
      let value = item.value;
      if (items[index + 1]?.brahmiJoiner) {
        const factor = items[index + 2];
        if (![100, 1000].includes(value) || !factor?.brahmi || factor.value >= 100) return null;
        value *= factor.value;
        index += 2;
      }
      total += value;
    }
    return String(total);
  }
  if (!items.some(item => item.multiplier || item.additive)) return items.map(item => item.value).join('');
  let total = 0, coefficient = 0;
  for (const item of items) {
    if (item.multiplier) {
      total += (coefficient || 1) * item.value;
      coefficient = 0;
    } else if (item.additive) {
      total += item.value;
    } else coefficient = coefficient * 10 + item.value;
  }
  return String(total + coefficient);
}
export function isIndicNumeralText(text, preferences = {}) {
  return Boolean(text) && Array.from(text).every(character =>
    numerals.has(character) && preferences[indicPreference(character)] !== false);
}

const markKinds = new Set(['matra', 'nukta', 'virama', 'nasal', 'addak', 'accent']);
const aspirates = new Set(['k', 'g', 'c', 'j', 'ṭ', 'ḍ', 't', 'd', 'p', 'b']);
const legacyChillu = { 'ണ': 'ൺ', 'ന': 'ൻ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ', 'ക': 'ൿ' };
function convertRun(run, provenance = null) {
  const normalized = run.normalize('NFC').replace(/([ണനരലളക])\u0d4d\u200d/gu, (_, letter) => legacyChillu[letter])
    .replace(/\p{L}/gu, letter => letter.normalize('NFD'));
  const characters = Array.from(normalized);
  let result = '', previous = null;
  function append(value, nasalRole = 'unattached') {
    result += value;
    if (provenance) {
      for (const match of value.matchAll(/m̐/gu)) provenance.chandrabinduRoles.push(nasalRole);
    }
  }
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    if (numerals.has(character)) {
      let number = character;
      while (index + 1 < characters.length && numerals.has(characters[index + 1])) number += characters[++index];
      append(indicNumeralValue(number) ?? number); previous = null; continue;
    }
    const unit = units.get(character);
    if (!unit) {
      if (/[\u{11000}-\u{1107f}]/u.test(character)) append(character);
      previous = null; continue;
    }
    if (!['consonant', 'vowel', 'pure'].includes(unit.kind)) {
      append(unit.kind === 'addak' || unit.kind === 'virama' || unit.kind === 'nukta' ? '' : unit.value);
      previous = null; continue;
    }
    const marks = [];
    while (index + 1 < characters.length) {
      const next = characters[index + 1], mark = units.get(next);
      if (numerals.has(next)) break;
      if (next === '\u200c' || next === '\u200d' || /\p{M}/u.test(next) || markKinds.has(mark?.kind)) {
        marks.push({ character: next, ...mark }); index++;
      } else break;
    }
    let consonant = unit.kind === 'vowel' ? '' : unit.value;
    if (marks.some(mark => mark.kind === 'nukta')) consonant = nukta.get(character) ?? consonant;
    const pure = unit.kind === 'pure' || marks.some(mark => mark.kind === 'virama');
    const matra = marks.findLast(mark => mark.kind === 'matra');
    let vowel = pure ? '' : matra?.value ?? (unit.kind === 'vowel' ? unit.value : 'a');
    const nextUnit = units.get(characters[index + 1]);
    if (character === 'ർ' && nextUnit?.kind !== 'consonant') consonant = 'ṟ';
    if ((unit.script === 0x980 || unit.script === 0xb00) && consonant === 'ẏ' && previous?.pure && previous.consonant !== 'ẏ') consonant = 'y';
    let separator = '';
    if (previous?.pure && consonant === 'h' && aspirates.has(previous.consonant)) separator = ':';
    if (previous?.chillu && previous.consonant !== 'r' && consonant) separator = ':';
    if (unit.kind === 'vowel' && previous?.vowel === 'a' && ['i', 'u'].includes(vowel)) separator = ':';
    let doubled = '';
    if (previous?.addak) {
      if (consonant) doubled = consonant.replace(/h$/u, '');
      else separator = ':';
    }
    for (const accent of marks.filter(mark => mark.kind === 'accent')) {
      vowel = accent.value === '\u0332' ? vowel.replace(/\p{L}/gu, letter => letter + accent.value) : vowel + accent.value;
    }
    let nasal = '';
    for (const mark of marks.filter(mark => mark.kind === 'nasal')) {
      let value = mark.value;
      if (unit.script === 0xd00 && mark.character === 'ം' && !['consonant', 'vowel', 'pure'].includes(nextUnit?.kind)) value = 'm';
      if (unit.script === 0xa00 && vowel === 'ī' && matra && marks.indexOf(mark) < marks.indexOf(matra)) value = ':' + value;
      nasal += value;
    }
    let nasalPrefix = '';
    if (pure && ['y', 'r', 'l', 'v'].includes(consonant) && nasal.includes('m̐')) {
      nasalPrefix = 'm̐'; nasal = nasal.replace('m̐', '');
    }
    append(separator + doubled + nasalPrefix + consonant + vowel + nasal, pure ? 'consonant' : 'vowel');
    previous = { consonant, vowel, pure, chillu: unit.kind === 'pure', addak: marks.some(mark => mark.kind === 'addak') };
  }
  return result.normalize('NFC');
}

const indicPreferences = new Map([
  [0x900, 'translitDevanagari'], [0x980, 'translitBengali'], [0xa00, 'translitGurmukhi'],
  [0xa80, 'translitGujarati'], [0xb00, 'translitOdia'], [0xb80, 'translitTamil'],
  [0xc00, 'translitTelugu'], [0xc80, 'translitKannada'], [0xd00, 'translitMalayalam'],
  [0xd80, 'translitSinhala'], [0x11180, 'translitSinhala'],
  [0x1c80, 'translitDevanagari'], [0xa880, 'translitDevanagari'],
  [0x11000, 'translitDevanagari']
]);
function indicPreference(character) {
  const cp = character.codePointAt(0);
  return indicPreferences.get(cp - cp % 0x80);
}

function devanagariComparisonKey(reading) {
  // Compare notation only: do not equate consonant digraphs (ś/sh, c/ch)
  // or drop unwritten vowels. Repeated vowel letters can mark length.
  return reading.normalize('NFD').replace(/\p{M}/gu, '').replace(/([AEIOUaeiou])\1+/gu, '$1');
}

function convertDevanagari(run, preferences) {
  run = brahmiToDevanagari(run);
  const language = preferences.devanagariLanguage ?? 'hindi';
  if (preferences.devanagariReading !== true || !['hindi', 'sanskrit'].includes(language)) return convertRun(run);
  // A danda or a numeral is a boundary, not part of a pronunciation word.
  // The numeric joiner is a combining mark, but belongs to the numeral run.
  return run.replace(/[\u{11052}-\u{11065}\u{1107f}]+|(?:(?!\u{1107f})[\p{L}\p{M}\u200c\u200d])+|[^\p{L}\p{M}\u200c\u200d]+/gu, word => {
    const provenance = language === 'sanskrit' ? { chandrabinduRoles: [] } : null;
    const iso = convertRun(word, provenance);
    // Unicode classifies avagraha as a letter too. Use the converter's actual
    // vowel/consonant units, including canonically decomposed nukta letters.
    const hasLetters = Array.from(word.normalize('NFC')).some(character =>
      ['consonant', 'vowel', 'pure'].includes(units.get(character)?.kind) || character === 'ॐ');
    if (!iso || !hasLetters) return iso;
    let reading;
    if (language === 'sanskrit') {
      reading = transliterateSanskritReading(iso, sanskritReadingProfileFromPreferences(preferences), provenance);
    } else reading = transliterateHindi(word, preferences);
    // Keep ISO for lightweight previews, failed preparation and Brahmi
    // allophones the Hindi reader cannot romanize; never expose adapter glyphs.
    if (reading === null || language === 'hindi' && /[\u1cf5\u1cf6]/u.test(reading)) return iso;
    if (preferences.devanagariIso === false) return reading;
    if (preferences.devanagariHideEquivalentReadings !== false &&
        devanagariComparisonKey(iso) === devanagariComparisonKey(reading)) return iso;
    return iso + ':' + reading;
  });
}

export function transliterateIndic(text, preferences = {}) {
  return String(text ?? '').replace(/[\u0900-\u0dff\u1cd0-\u1cff\ua8e0-\ua8ff\u{11000}-\u{1107f}\u{111e0}-\u{111ff}](?:[\u0900-\u0dff\u1cd0-\u1cff\ua8e0-\ua8ff\u{11000}-\u{1107f}\u{111e0}-\u{111ff}\u200c\u200d]|\p{M})*/gu, run => {
    let output = '', buffer = '', preference, script;
    function flush() {
      output += preferences[preference] === false ? buffer : preference === 'translitDevanagari'
        ? convertDevanagari(buffer, preferences) : convertRun(buffer);
    }
    // Keep disabled scripts byte-for-byte, including their marks and joiners.
    // Adjacent scripts must not share virama or vowel context.
    for (const character of run) {
      const declared = indicPreference(character);
      const next = declared ?? preference;
      const nextScript = declared ? (/[\u{11000}-\u{1107f}]/u.test(character) ? 'brahmi' : declared) : script;
      if (nextScript !== script) { flush(); buffer = ''; preference = next; script = nextScript; }
      buffer += character;
    }
    flush();
    return output;
  });
}
