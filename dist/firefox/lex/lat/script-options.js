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
import { SANSKRIT_READING_PARAMETERS, SANSKRIT_READING_PREFERENCE_IDS, SANSKRIT_READING_PRESETS } from './sanskrit-reading.js';

function sanskritOption(name, label, labels, description) {
  const parameter = SANSKRIT_READING_PARAMETERS[name];
  return { id: parameter.preference, kind: 'select', label, description,
    options: parameter.choices.map(value => ({ value, label: labels[value] || value })) };
}

export const SANSKRIT_READING_OPTIONS = [
  sanskritOption('jna', 'ज्ञ reading', { 'jñ': 'jñ (written form)', 'dñ': 'dñ (dnya type)', 'gg': 'gg (custom)', 'ñ': 'ñ (custom)' },
    'Retains Sanskrit vowels; no Hindi schwa deletion.'),
  sanskritOption('vocalicR', 'ऋ / ॠ reading', { iso: 'r̥ / r̥̄ (ISO)', ri: 'ri / rī', ru: 'ru / rū' }),
  sanskritOption('vocalicL', 'ऌ / ॡ reading', { iso: 'l̥ / l̥̄ (ISO)', li: 'li / lī' }),
  sanskritOption('sibilants', 'श / ष reading', { iso: 'ś / ṣ (distinct)', sh: 'sh / sh', s: 's / s' }, 'स stays s.'),
  sanskritOption('va', 'व reading', { v: 'v (written form)', contextual: 'v / w in written clusters (approx.)' }),
  sanskritOption('anusvara', 'Anusvara (ं)', { iso: 'ṁ (written form)', homorganic: 'Class nasal / final m', m: 'm' },
    'Class nasal applies before stops inside a word; no cross-word sandhi.'),
  sanskritOption('visarga', 'Visarga (ः)', { iso: 'ḥ (written form)', h: 'h', echo: 'Final h + short vowel echo' },
    'Echo is approximate; internal visarga becomes h in this mode.'),
  sanskritOption('palatals', 'च / छ spelling', { iso: 'c / ch', ch: 'ch / chh' }, 'Aspiration is retained.'),
  sanskritOption('retroflex', 'Retroflex stops and ण', { iso: 'ṭ ṭh ḍ ḍh ṇ', plain: 't th d dh n' }),
  sanskritOption('vowelLength', 'Long-vowel notation', { iso: 'Macrons (ISO)', double: 'aa / ii / uu / ee / oo', plain: 'Unmarked length' },
    'Double notation applies to ordinary a/i/u/e/o vowels.'),
  sanskritOption('chandrabindu', 'Chandrabindu (ँ)', { iso: 'm̐ (written form)', tilde: 'Vowel + tilde' },
    'Consonantal nasal signs are retained.')
];

export const DEVANAGARI_READING_OPTIONS = [
  {
    id: "devanagariLanguage", kind: "select", label: "Text language",
    options: [{ value: "hindi", label: "Hindi" }, { value: "sanskrit", label: "Sanskrit" }]
  },
  { id: "devanagariIso", label: "ISO 15919:2001" },
  {
    id: "devanagariReading", label: "Reading",
    description: "Approximate Hindi reading; Sanskrit uses the parameters below. Check both outputs for ISO:reading.",
    references: [
      { title: "Gomanize 1.2.1 (MIT)", url: "https://github.com/budhash/gomanize/tree/3e519d5cfb689c2444545396e4cfab24d3a2d84a" },
      { title: "Hindi data: Google Dakshina", url: "https://github.com/google-research-datasets/dakshina" },
      { title: "Hindi data license: CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" }
    ]
  },
  {
    id: "hindiJnaAsGg", label: "Read ज्ञ as gg", suboption: true,
    description: "Colloquial Hindi, e.g. यज्ञ → yagga."
  },
  {
    id: "devanagariHideEquivalentReadings", label: "Hide equivalent readings",
    description: "In ISO:reading, show ISO once when only vowel length or diacritics differ."
  },
  {
    id: 'sanskritReadingPreset', kind: 'select', label: 'Sanskrit reading',
    options: [
      { value: 'default', label: 'Default reading' },
      ...Object.entries(SANSKRIT_READING_PRESETS).map(([value, { label }]) => ({ value, label })),
      { value: 'custom', label: 'Custom' }
    ]
  },
  {
    id: 'sanskrit-reading-options', kind: 'details', label: 'Sanskrit reading parameters',
    items: SANSKRIT_READING_OPTIONS,
    references: [
      { title: 'Sanskrit pronunciation guide (FPMT)', url: 'https://fpmt.org/wp-content/uploads/education/translation/guide_to_sanskrit_transliteration_and_pronunciation.pdf' },
      { title: 'Sanskrit phonetics (Whitney, Chapter II)', url: 'https://en.wikisource.org/wiki/Sanskrit_Grammar_(Whitney)/Chapter_II' }
    ]
  }
];
export const INDIAN_SCRIPT_OPTIONS = [
  { id: "translitDevanagari", label: "Devanagari / Brahmi / Gupta", standard: "ISO 15919:2001", suboptions: DEVANAGARI_READING_OPTIONS },
  { id: "translitBengali", label: "Bengali / Assamese", standard: "ISO 15919:2001" },
  { id: "translitGurmukhi", label: "Gurmukhi", standard: "ISO 15919:2001" },
  { id: "translitGujarati", label: "Gujarati", standard: "ISO 15919:2001" },
  { id: "translitOdia", label: "Odia", standard: "ISO 15919:2001" },
  { id: "translitTamil", label: "Tamil", standard: "ISO 15919:2001" },
  { id: "translitTelugu", label: "Telugu", standard: "ISO 15919:2001" },
  { id: "translitKannada", label: "Kannada", standard: "ISO 15919:2001" },
  { id: "translitMalayalam", label: "Malayalam", standard: "ISO 15919:2001" },
  { id: "translitSinhala", label: "Sinhala", standard: "ISO 15919:2001" }
];
export const INDIAN_SCRIPT_PREFERENCE_IDS = INDIAN_SCRIPT_OPTIONS.map(option => option.id);
export const KOREAN_SCRIPT_OPTION = {
  id: "translitKorean",
  label: "Korean (Hangul)",
  suboptionsLabel: "Output and pronunciation",
  suboptions: [
    {
      id: "koreanTransliterationMode", kind: "select", label: "Output",
      options: [
        { value: "yale", label: "Letter-by-letter (Yale)" },
        { value: "phonetic", label: "Phonetic" },
        { value: "both", label: "Yale + phonetic" }
      ]
    },
    {
      id: "koreanPhoneticSystem", kind: "select", label: "Phonetic system",
      options: [
        { value: "mr", label: "McCune–Reischauer (MR)" },
        { value: "rr", label: "Revised Romanization (RR)" },
        { value: "kontsevich", label: "Kontsevich (Cyrillic)" }
      ]
    },
    { id: "koreanUseBarredI", label: "Use ɨ for ㅡ in Latin output", description: "Replace Yale u, MR ŭ or RR eu." }
  ]
};

export const CJK_SCRIPT_OPTIONS = [
  { id: "translitChinese", label: "Chinese \u2192 Pinyin", description: "Read Chinese characters as character-based or contextual Pinyin, with optional Bopomofo.",
    suboptionsLabel: "Output",
    suboptions: [
      { id: "chineseTransliterationMode", kind: "select", label: "Output",
        options: [
          { value: "character", label: "Character-by-character" },
          { value: "phonetic", label: "Phonetic" },
          { value: "both", label: "Character-by-character + phonetic" }
        ] },
      { id: "chineseJoinCharacters", label: "Join character readings into words", description: "When disabled, character-based readings are separated by hyphens." },
      { id: "chineseAdditionalTransliteration", kind: "select", label: "Additional transliteration",
        description: "Append a contextual reading after the selected Pinyin output.",
        options: [
          { value: "none", label: "None" },
          { value: "palladius", label: "Palladius (Cyrillic)" },
          { value: "hangulCK", label: "Choe–Kim C-K (Hangul)" },
          { value: "hangul1986", label: "Korean standard 1986 (Hangul)" }
        ] },
      { id: "chineseShowBopomofo", label: "Show Bopomofo alongside Chinese characters", description: "Display each character's Zhuyin reading alongside the Pinyin in combined view." },
      { id: "chineseMenuTransliteration", kind: "select", label: "Context menu title",
        description: "Pinyin follows the Output setting. Bopomofo shows character readings. Auto prefers the additional transcription, then phonetic Pinyin if enabled, then character-based Pinyin.",
        options: [
          { value: "none", label: "None (original text)" },
          { value: "pinyin", label: "Pinyin" },
          { value: "bopomofo", label: "Bopomofo (Zhuyin)" },
          { value: "auto", label: "Auto" }
        ] }
    ],
    references: [{ title: "pinyin-pro", url: "https://pinyin-pro.cn/en/" }] },
  {
    id: "translitJapanese",
    label: "Japanese → Latin",
    description: "Read kanji and kana using bundled offline dictionaries.",
    suboptionsLabel: "Output",
    suboptions: [
      {
        id: "japaneseTransliterationMode", kind: "select", label: "Output",
        options: [
          { value: "orthographic", label: "Orthographic" },
          { value: "phonetic", label: "Phonetic (macrons)" },
          { value: "both", label: "Orthographic + phonetic" }
        ]
      }
    ],
    references: [
      { title: "kuromoji-es", url: "https://github.com/code4fukui/kuromoji-es" },
      { title: "WanaKana", url: "https://github.com/WaniKani/WanaKana" }
    ]
  },
  KOREAN_SCRIPT_OPTION
];
export const CJK_SCRIPT_PREFERENCE_IDS = CJK_SCRIPT_OPTIONS.map(option => option.id);

export const OTHER_SCRIPT_OPTIONS = [
  { id: "translitArmenian", label: "Armenian", standard: "ISO 9985:2026" },
  { id: "translitGeorgian", label: "Georgian", standard: "ISO 9984:2026" },
  { id: "translitGreek", label: "Greek", standard: "ISO 843:1997 (Type 1)" },
  { id: "translitThai", label: "Thai", standard: "ISO 11940-2:2007" }
];
export const OTHER_SCRIPT_PREFERENCE_IDS = OTHER_SCRIPT_OPTIONS.map(option => option.id);
export const ETHIOPIC_SCRIPT_OPTION = {
  id: "translitEthiopic",
  label: "Ethiopic → Latin",
  standard: "ALA-LC (2011)"
};
export const ETHIOPIC_VOWEL_OPTION = {
  id: "approximateEthiopicVowels",
  label: "Approximate sixth-order vowels",
  description: "Uncheck to retain every sixth-order vowel.",
  suboption: true
};
export const ETHIOPIC_PRONUNCIATION_OPTION = {
  id: "pronunciationEthiopicVowels",
  label: "Pronunciation-oriented vowels",
  description: "Use first-order e/a and pronounced sixth-order ɨ; uncheck for ALA-LC vowels.",
  suboption: true
};
export const SCRIPT_TRANSLITERATION_PREFERENCE_IDS = [
  ETHIOPIC_SCRIPT_OPTION.id, ETHIOPIC_VOWEL_OPTION.id, ETHIOPIC_PRONUNCIATION_OPTION.id,
  ...INDIAN_SCRIPT_PREFERENCE_IDS,
  ...CJK_SCRIPT_PREFERENCE_IDS,
  ...CJK_SCRIPT_OPTIONS.flatMap(option => option.suboptions?.map(suboption => suboption.id) ?? [])
    .filter(id => id !== "chineseMenuTransliteration"),
  ...OTHER_SCRIPT_PREFERENCE_IDS,
  ...OTHER_SCRIPT_OPTIONS.flatMap(option => option.suboptions?.map(suboption => suboption.id) ?? []),
  ...DEVANAGARI_READING_OPTIONS.filter(option => option.kind !== 'details').map(option => option.id),
  ...SANSKRIT_READING_PREFERENCE_IDS
];
