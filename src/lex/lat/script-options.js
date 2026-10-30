/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
export const OTHER_SCRIPT_OPTIONS = [
  { id: "translitDevanagari", label: "Devanagari", standard: "ISO 15919:2001" },
  { id: "translitBengali", label: "Bengali / Assamese", standard: "ISO 15919:2001" },
  { id: "translitGurmukhi", label: "Gurmukhi", standard: "ISO 15919:2001" },
  { id: "translitGujarati", label: "Gujarati", standard: "ISO 15919:2001" },
  { id: "translitOdia", label: "Odia", standard: "ISO 15919:2001" },
  { id: "translitTamil", label: "Tamil", standard: "ISO 15919:2001" },
  { id: "translitTelugu", label: "Telugu", standard: "ISO 15919:2001" },
  { id: "translitKannada", label: "Kannada", standard: "ISO 15919:2001" },
  { id: "translitMalayalam", label: "Malayalam", standard: "ISO 15919:2001" },
  { id: "translitSinhala", label: "Sinhala", standard: "ISO 15919:2001" },
  { id: "translitArmenian", label: "Armenian", standard: "ISO 9985:2026" },
  { id: "translitGeorgian", label: "Georgian", standard: "ISO 9984:2026" },
  { id: "translitGreek", label: "Greek", standard: "ISO 843:1997 (Type 1)" },
  { id: "translitThai", label: "Thai", standard: "ISO 11940-2:2007" },
  {
    id: "translitJapanese",
    label: "Japanese → Latin",
    description: "Read kanji and kana using bundled offline dictionaries.",
    references: [
      { title: "kuromoji-es", url: "https://github.com/code4fukui/kuromoji-es" },
      { title: "WanaKana", url: "https://github.com/WaniKani/WanaKana" }
    ]
  }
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
  ...OTHER_SCRIPT_PREFERENCE_IDS
];
