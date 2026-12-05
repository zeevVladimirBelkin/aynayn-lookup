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

// Independent, literal reading parameters; a named tradition must provide its
// own documented combination. The first choice always retains reference ISO.
export const SANSKRIT_READING_PARAMETERS = {
  jna: { preference: 'sanskritJnaReading', choices: ['jñ', 'gy', 'gñ', 'dñ', 'gg', 'ñ'] },
  vocalicR: { preference: 'sanskritVocalicRReading', choices: ['iso', 'ri', 'ru'] },
  vocalicL: { preference: 'sanskritVocalicLReading', choices: ['iso', 'li'] },
  sibilants: { preference: 'sanskritSibilantReading', choices: ['iso', 'sh', 's'] },
  va: { preference: 'sanskritVaReading', choices: ['v', 'w', 'ʋ', 'b', 'contextual'] },
  anusvara: { preference: 'sanskritAnusvaraReading', choices: ['iso', 'homorganic', 'm'] },
  visarga: { preference: 'sanskritVisargaReading', choices: ['iso', 'h', 'echo'] },
  palatals: { preference: 'sanskritPalatalReading', choices: ['iso', 'ch'] },
  retroflex: { preference: 'sanskritRetroflexReading', choices: ['iso', 'plain'] },
  vowelLength: { preference: 'sanskritVowelLengthReading', choices: ['iso', 'double', 'plain'] },
  chandrabindu: { preference: 'sanskritChandrabinduReading', choices: ['iso', 'tilde'] }
};
export const SANSKRIT_READING_PREFERENCE_IDS = Object.values(SANSKRIT_READING_PARAMETERS).map(parameter => parameter.preference);

function selected(value, parameter) {
  return parameter.choices.includes(value) ? value : parameter.choices[0];
}

export const SANSKRIT_READING_PRESETS = Object.freeze({
  'north-indian': Object.freeze({ label: 'North Indian (approximate)', settings: Object.freeze({ jna: 'gy', vocalicR: 'ri' }) }),
  fpmt: Object.freeze({ label: 'FPMT Sanskrit (approximate)', settings: Object.freeze({ anusvara: 'homorganic', visarga: 'echo' }) })
});

export function sanskritReadingMode(preferences = {}) {
  const mode = preferences.sanskritReadingPreset;
  if (mode === 'default' || mode === 'custom' || Object.hasOwn(SANSKRIT_READING_PRESETS, mode)) return mode;
  // Older preferences stored individual settings without a preset choice.
  return Object.values(SANSKRIT_READING_PARAMETERS).some(parameter =>
    selected(preferences[parameter.preference], parameter) !== parameter.choices[0]) ? 'custom' : 'default';
}

export function sanskritReadingProfileFromPreferences(preferences = {}) {
  const mode = sanskritReadingMode(preferences);
  if (Object.hasOwn(SANSKRIT_READING_PRESETS, mode)) return SANSKRIT_READING_PRESETS[mode].settings;
  if (mode === 'default') return {};
  return Object.fromEntries(Object.entries(SANSKRIT_READING_PARAMETERS).map(([name, parameter]) =>
    [name, selected(preferences[parameter.preference], parameter)]));
}

const vowels = new Set(['a', 'ā', 'i', 'ī', 'u', 'ū', 'e', 'ē', 'o', 'ō', 'ai', 'au',
  'r̥', 'r̥̄', 'l̥', 'l̥̄', 'ê', 'ô']);
const consonants = new Set(['k', 'kh', 'g', 'gh', 'ṅ', 'c', 'ch', 'j', 'jh', 'ñ',
  'ṭ', 'ṭh', 'ḍ', 'ḍh', 'ṇ', 't', 'th', 'd', 'dh', 'n', 'p', 'ph', 'b', 'bh', 'm',
  'y', 'r', 'l', 'v', 'ś', 'ṣ', 's', 'h', 'ḷ', 'ṛ', 'ṛh', 'q', 'ḵh', 'ġ', 'z', 'f', 'ẏ']);
const joinedTokens = new Set(['ai', 'au', 'kh', 'gh', 'ch', 'jh', 'ṭh', 'ḍh', 'th', 'dh', 'ph', 'bh', 'ṛh', 'ḵh']);
const nasalClasses = new Map([
  ...['k', 'kh', 'g', 'gh', 'ṅ'].map(value => [value, 'ṅ']),
  ...['c', 'ch', 'j', 'jh', 'ñ'].map(value => [value, 'ñ']),
  ...['ṭ', 'ṭh', 'ḍ', 'ḍh', 'ṇ'].map(value => [value, 'ṇ']),
  ...['t', 'th', 'd', 'dh', 'n'].map(value => [value, 'n']),
  ...['p', 'ph', 'b', 'bh', 'm'].map(value => [value, 'm'])
]);
const retroflexPlain = { 'ṭ': 't', 'ḍ': 'd', 'ṇ': 'n' };
const doubledVowels = { 'ā': 'aa', 'ī': 'ii', 'ū': 'uu', 'ē': 'ee', 'ō': 'oo' };
const accent = value => /^\p{M}+$/u.test(value);

function readingTokens(source) {
  const result = [];
  for (const raw of source.match(/\p{L}\p{M}*|[\s\S]/gu) || []) {
    const decomposed = Array.from(raw.normalize('NFD')), letters = [decomposed[0]], accents = [];
    let palatalAcute = decomposed[0] === 's';
    for (const mark of decomposed.slice(1)) {
      if (mark === '\u0301' && palatalAcute) {
        letters.push(mark); palatalAcute = false; // ś is a phoneme, not a pitch-marked s.
      } else if (mark === '\u0332' || mark === '\u0301') accents.push(mark);
      else letters.push(mark);
    }
    const value = letters.join('').normalize('NFC'), previous = result.at(-1);
    if (previous && joinedTokens.has(previous.value + value)) {
      previous.value += value;
      previous.raw += raw;
      previous.accents.push(...accents);
    } else result.push({ value, raw, accents });
  }
  return result;
}

function readingValue(unit, value) {
  if (value === unit.value) return unit.raw;
  let result = value;
  if (unit.accents.includes('\u0332')) result = result.replace(/\p{L}/gu, letter => letter + '\u0332');
  for (const mark of unit.accents) if (mark !== '\u0332') result += mark;
  return result;
}

function vocalicVowel(token, profile) {
  if (token === 'r̥' || token === 'r̥̄') {
    if (profile.vocalicR === 'ri') return token === 'r̥' ? 'ri' : 'rī';
    if (profile.vocalicR === 'ru') return token === 'r̥' ? 'ru' : 'rū';
  }
  if ((token === 'l̥' || token === 'l̥̄') && profile.vocalicL === 'li') return token === 'l̥' ? 'li' : 'lī';
  return token;
}

export function transliterateSanskritReading(iso, settings = {}, provenance = null) {
  const source = String(iso ?? '').normalize('NFC');
  const exceptions = settings.wordReadings;
  // Exact word exceptions are profile data, never executable rules. Fixed
  // mantra spellings bypass generic changes; inherited dictionary keys do not.
  if (exceptions && typeof exceptions === 'object' && Object.hasOwn(exceptions, source)) {
    const fixed = exceptions[source];
    if (typeof fixed === 'string' && fixed.trim() && fixed.length <= 1024) return fixed;
  }
  const profile = Object.fromEntries(Object.entries(SANSKRIT_READING_PARAMETERS).map(([name, parameter]) =>
    [name, selected(settings[name], parameter)]));
  if (Object.entries(SANSKRIT_READING_PARAMETERS).every(([name, parameter]) => profile[name] === parameter.choices[0])) return source;
  const units = readingTokens(source), output = [];
  const nasalRoles = provenance?.chandrabinduRoles || [];
  let chandrabinduIndex = 0;
  let vowelIndex = null, echoVowel = '';
  function endVowel() { vowelIndex = null; echoVowel = ''; }
  for (let index = 0; index < units.length; index++) {
    const unit = units[index], token = unit.value;
    if (token === 'j' && units[index + 1]?.value === 'ñ') {
      const next = units[index + 1];
      output.push(readingValue({ value: 'jñ', raw: unit.raw + next.raw, accents: [...unit.accents, ...next.accents] }, profile.jna));
      index++;
      endVowel();
    } else if (vowels.has(token)) {
      let value = vocalicVowel(token, profile);
      if (profile.vowelLength === 'double') value = value.replace(/[āīūēō]/gu, vowel => doubledVowels[vowel]);
      vowelIndex = output.length;
      output.push(readingValue(unit, value));
      // Echo the short final vowel component: ai/au -> i/u, ri/ru -> i/u.
      // Reference syllabic r/l have no ordinary vowel component to invent.
      echoVowel = Array.from(value.normalize('NFD')).filter(value => /[aeiou]/u.test(value)).at(-1) || '';
    } else if (token === 'ṁ' || token === 'ṃ') {
      if (profile.anusvara === 'm') output.push(readingValue(unit, 'm'));
      else if (profile.anusvara === 'homorganic') {
        const next = units[index + 1]?.value;
        output.push(readingValue(unit, nasalClasses.get(next) || (next === undefined ? 'm' : token)));
      } else output.push(unit.raw);
    } else if (token === 'm̐') {
      const role = nasalRoles[chandrabinduIndex++];
      // ISO m̐ before y/r/l/v can be a nasalized vowel or a consonantal
      // prefix. Actual Devanagari supplies the role; ISO-only calls preserve
      // that ambiguous case unless its origin is known.
      const vowelNasal = role === 'vowel' || role === undefined && !['y', 'r', 'l', 'v'].includes(units[index + 1]?.value);
      if (profile.chandrabindu === 'tilde' && vowelIndex !== null && vowelNasal) output[vowelIndex] += '\u0303';
      else output.push(unit.raw);
    } else if (token === 'ḥ') {
      if (profile.visarga === 'iso') output.push(unit.raw);
      else if (profile.visarga === 'echo' && units.slice(index + 1).every(next => accent(next.value))) output.push(readingValue(unit, 'h' + echoVowel));
      else output.push(readingValue(unit, 'h'));
    } else if (consonants.has(token)) {
      let value = token;
      if (token === 'ś' || token === 'ṣ') {
        if (profile.sibilants === 'sh') value = 'sh';
        else if (profile.sibilants === 's') value = 's';
      } else if (token === 'v') {
        value = profile.va === 'contextual' ? (consonants.has(units[index - 1]?.value) ? 'w' : 'v') : profile.va;
      } else if (profile.palatals === 'ch') {
        if (token === 'c') value = 'ch';
        else if (token === 'ch') value = 'chh';
      }
      output.push(readingValue(unit, value));
      endVowel();
    } else {
      output.push(unit.raw);
      if (!accent(token)) endVowel();
    }
  }
  let result = output.join('');
  // Include newly generated homorganic ṇ in the retroflex-setting choice.
  if (profile.retroflex === 'plain') result = result.replace(/[ṭḍṇ]/gu, value => retroflexPlain[value]);
  if (profile.vowelLength === 'plain') result = result.normalize('NFD').replace(/\u0304/gu, '');
  return result.normalize('NFC');
}
