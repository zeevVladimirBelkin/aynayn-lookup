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
import { AynAyn } from "../common-module.js";
import { INDIAN_SCRIPT_OPTIONS, OTHER_SCRIPT_OPTIONS, ETHIOPIC_SCRIPT_OPTION, ETHIOPIC_VOWEL_OPTION, ETHIOPIC_PRONUNCIATION_OPTION } from "../lex/lat/script-options.js";
import { CDSL_DICTIONARY_OPTIONS } from "../providers/cdsl.js";
import { HAWRAMANI_DICTIONARIES } from "../providers/hawramani.js";

// Presentation metadata only; defaults and domain definitions remain in their owning modules.
export const PRIMARY_LOOKUP_LANGUAGE_OPTION = {
  id: "primaryLookupLanguage",
  label: "Primary lookup language"
};

export const GOOGLE_TRANSLATE_OPTION = {
  id: "google_translate",
  label: "Google (AI) translate",
  suboptions: [
    {
      id: "googleAiEtymology",
      label: "Include etymology in the primary language",
      tooltip: "Etymology requests may appear in your Google Search history."
    },
    { id: "expandedGoogleAiSearch", label: 'Auto-click "Show More"' }
  ]
};

export const LIVING_ARABIC_DICTIONARY_OPTIONS = [
  { id: "livingArabicClassical", label: "Classical" },
  { id: "livingArabicLevantineArEn", label: "Levantine AR-EN" },
  { id: "livingArabicLevantineArAr", label: "Levantine AR-AR" },
  { id: "livingArabicEgyptian", label: "Egyptian" },
  { id: "livingArabicMaghrebi", label: "Maghrebi" },
  { id: "livingArabicGulf", label: "Gulf" },
  { id: "livingArabicIraqi", label: "Iraqi" },
  { id: "livingArabicSudanese", label: "Sudanese" },
  { id: "livingArabicYemeni", label: "Yemeni" }
];

export const LIVING_ARABIC_SEARCH_MODE_OPTIONS = [
  { id: "livingArabicRoot", label: "Root" },
  { id: "livingArabicWord", label: "Word" },
  { id: "livingArabicMeaning", label: "English-Arabic meaning" },
  { id: "livingArabicExamples", label: "Examples" }
];

export const LIVING_ARABIC_SUBOPTION_IDS = LIVING_ARABIC_DICTIONARY_OPTIONS
  .concat(LIVING_ARABIC_SEARCH_MODE_OPTIONS)
  .map(function (option) {
    return option.id;
  });

export const HAWRAMANI_DICTIONARY_OPTIONS = HAWRAMANI_DICTIONARIES.map(book => ({
  id: "hawramaniDictionary" + book.category,
  label: book.title + " (AR → " + book.target.toUpperCase() + ")",
  category: book.category,
  target: book.target
}));

export const HAWRAMANI_SUBOPTION_IDS = ["hawramani", ...HAWRAMANI_DICTIONARY_OPTIONS.map(option => option.id)];

export const LEGACY_SEARCH_SUBTABS = [
  {
    id: "gp",
    label: "GP",
    items: [
      { id: "answers_com", label: "Answers.com" },
      { id: "wolframalpha", label: "WolframAlpha" },
      { id: "google_books", label: "Google Books" },
      { id: "google_search", label: "Google Search" },
      { id: "google_search_transliteration", label: "Google Search (transliteration)" },
      { id: "yandex_search_cyr", label: "Yandex Search (Cyrillic)" },
      { id: "yandex_search", label: "Yandex Search (any language)" }
    ]
  },
  {
    id: "lang",
    label: "Lang",
    items: [
      { id: "thesaurus", label: "Free Online Thesaurus" },
      { id: "etymonline", label: "Etymonline" },
      { id: "etymolog", label: "etymolog.ruslang.ru" },
      { id: "urbandictionary", label: "Urban Dictionary" },
      { id: "forvo", label: "Forvo" },
      { id: "academic", label: "Academic" },
      { id: "glosbe", label: "Glosbe" },
      {
        id: "cdsl",
        label: "Cologne Sanskrit (CDSL)",
        subgroups: [{ label: "Dictionaries", items: CDSL_DICTIONARY_OPTIONS }]
      },
      { id: "qamoos", label: "Qamoos" },
      { id: "aratools", label: "Aratools" },
      {
        id: "hawramaniEnabled",
        label: "Arabic Lexicon (Hawramani)",
        subgroups: [
          {
            label: "Search",
            items: [{ id: "hawramani", label: "All dictionaries (AR ↔ EN)" }]
          },
          {
            label: "Arabic–English",
            items: HAWRAMANI_DICTIONARY_OPTIONS.filter(option => option.target === "en")
          },
          {
            label: "Arabic–French",
            items: HAWRAMANI_DICTIONARY_OPTIONS.filter(option => option.target === "fr")
          },
          {
            label: "Arabic–Arabic",
            columns: true,
            items: HAWRAMANI_DICTIONARY_OPTIONS.filter(option => option.target === "ar")
          }
        ]
      },
      { id: "romajidesu", label: "RomajiDesu" },
      {
        id: "livingarabic",
        label: "Living Arabic",
        subgroups: [
          {
            label: "Dictionaries",
            items: LIVING_ARABIC_DICTIONARY_OPTIONS
          },
          {
            label: "Search by",
            items: LIVING_ARABIC_SEARCH_MODE_OPTIONS
          }
        ]
      },
      GOOGLE_TRANSLATE_OPTION,
      {
        id: "chatgpt",
        label: "Enable ChatGPT",
        description: "Enable ChatGPT as an alternative AI provider for dictionary, grammatical, and etymological analysis. Sign-in may be required. Response times and the level of detail may differ from Google AI Search."
      },
      {
        id: "wiktionary",
        label: "Wiktionary",
        suboptions: [
          {
            id: "wiktionaryExactMatchOnly",
            label: "Exact matches only",
            tooltip: "Require a matching entry title or redirect. Uncheck to include full-text search results."
          }
        ]
      }
    ]
  },
  {
    id: "bio",
    label: "Bio",
    items: [
      { id: "wikiSpecies", label: "Wiki Species" }
    ]
  },
  {
    id: "heb-isr",
    label: "Heb/Isr",
    items: [
      { id: "mima", label: "פירושים לשירים ישראלים" },
      { id: "daat", label: "דעת -- אנציקלופדיה יהודית" },
      { id: "ehe", label: "ЭЕЭ" },
      { id: "kitzur", label: "קיצור" }
    ]
  },
  {
    id: "lyrics",
    label: "Lyrics",
    items: [
      { id: "lyricsWikia", label: "lyrics.wikia.com" }
    ]
  },
  {
    id: "funny",
    label: "Funny",
    items: [
      { id: "lurkmore", label: "Lurkmore (rus)" },
      { id: "urbanculture", label: "Urbanculture (rus)" }
    ]
  },
  {
    id: "enc-as",
    label: "Enc-as",
    items: [
      { id: "britannica", label: "Britannica" },
      { id: "wikiznanie", label: "ВикиЗнание" }
    ]
  },
  {
    id: "wiki",
    label: "Wiki",
    kind: "legacy-wiki",
    groups: [
      {
        title: "Wikipedia",
        items: [
          { id: "wiki_am", label: "Amharic" },
          { id: "wiki_ar", label: "Arabic" },
          { id: "wiki_syr", label: "Aramaic" },
          { id: "wiki_en", label: "English" },
          { id: "wiki_ja", label: "Japanese" },
          { id: "wiki_he", label: "Hebrew" },
          { id: "wiki_lad", label: "Ladino" },
          { id: "wiki_mt", label: "Maltese" },
          { id: "wiki_es", label: "Spanish" },
          { id: "wiki_pt", label: "Portuguese" },
          { id: "wiki_pl", label: "Polish" },
          { id: "wiki_ru", label: "Russian" }
        ]
      },
      {
        title: "WikiSource",
        items: [
          { id: "wiki_src_ar", label: "Arabic" },
          { id: "wiki_src_en", label: "English" },
          { id: "wiki_src_ja", label: "Japanese" },
          { id: "wiki_src_he", label: "Hebrew" },
          { id: "wiki_src_es", label: "Spanish" },
          { id: "wiki_src_pt", label: "Portuguese" },
          { id: "wiki_src_pl", label: "Polish" },
          { id: "wiki_src_ru", label: "Russian" }
        ]
      },
      {
        title: "WikiQuote",
        items: [
          { id: "wiki_qt_ar", label: "Arabic" },
          { id: "wiki_qt_en", label: "English" },
          { id: "wiki_qt_ja", label: "Japanese" },
          { id: "wiki_qt_he", label: "Hebrew" },
          { id: "wiki_qt_es", label: "Spanish" },
          { id: "wiki_qt_pt", label: "Portuguese" },
          { id: "wiki_qt_pl", label: "Polish" },
          { id: "wiki_qt_ru", label: "Russian" }
        ]
      },
      {
        title: "WikiTravel",
        items: [
          { id: "wiki_t_ar", label: "Arabic" },
          { id: "wiki_t_en", label: "English" },
          { id: "wiki_t_ja", label: "Japanese" },
          { id: "wiki_t_he", label: "Hebrew" },
          { id: "wiki_t_es", label: "Spanish" },
          { id: "wiki_t_pt", label: "Portuguese" },
          { id: "wiki_t_pl", label: "Polish" },
          { id: "wiki_t_ru", label: "Russian" }
        ]
      }
    ],
    exactMatchOption: {
      id: "wikiExactMatchOnly",
      label: "Exact matches only",
      tooltip: "Require a matching page title or redirect for every provider on this tab. Uncheck to include full-text search results."
    },
    masterOption: {
      id: "wiki_as_adictionary",
      label: "Use Wikipedia as a dictionary"
    }
  }
];

export const LEGACY_TRANSLATION_SOURCE_ITEMS = [
  { id: "translateFromArabic", label: "Arabic" },
  { id: "translateFromEnglish", label: "English" },
  { id: "translateFromLatin", label: "Latin" },
  { id: "translateFromGeez", label: "Ge'ez" },
  { id: "translateFromJapanese", label: "Japanese" },
  { id: "translateFromYiddish", label: "Yiddish" },
  { id: "translateFromSpanish", label: "Spanish" },
  { id: "translateFromLadino", label: "Ladino" },
  { id: "translateFromMaltese", label: "Maltese" },
  { id: "translatePersian", label: "Persian" },
  { id: "translateFromPolish", label: "Polish" },
  { id: "translateFromPortuguese", label: "Portuguese" },
  { id: "turkish", label: "Turkish" }
];

export const LEGACY_TRANSLATION_TARGET_ITEMS = AynAyn.LOOKUP_TARGET_LANGUAGES.flatMap(language =>
  language.code === "ru" ? [language, {
    id: "forceTranslateCyrillicToRussian",
    label: "Force translate Cyrillic to Russian",
    suboption: true
  }] : [language]
);

export const LEGACY_TRANSLATION_COMPATIBILITY_ITEMS = [
  { id: "translateSyriacAsHebrew", label: "Translate Syriac with Hebrew dictionaries" },
  { id: "translateHebrewAsSyriac", label: "Translate Hebrew text with Syriac dictionaries" },
  { id: "translatePhoenicianAsHebrew", label: "Translate Phoenician with Hebrew dictionaries" },
  { id: "translateHebrewAsPhoenician", label: "Translate  Hebrew  with Phoenician dictionaries" }
];

export const TABS = [
  {
    id: "translation",
    label: "Translation",
    kind: "legacy-translation"
  },
  {
    id: "translit",
    label: "Translit",
    layout: "stacked",
    groups: [
      {
        header:
            `<p class="translit-header-link">
               See:&nbsp;<a href="https://aynay.in/#principles" target="_blank" rel="noopener noreferrer">Principles of the Transliteration</a>.
             </p>`,
        items: [
          {
            id: "translitDisplayMode",
            kind: "select",
            label: "Translit mode",
            description: "Choose what appears in the upper text pane.",
            options: [
              { value: "translit", label: "Transliterated text only" },
              { value: "original", label: "Original text only" },
              { value: "combined", label: "Original + transliteration" }
            ]
          },
          {
            id: "suppressComments",
            label: "Suppress comments",
            description: "Hide explanatory annotations in the transliterated text."
          }
        ]
      },
      {
        id: "translit-scripts",
        label: "Transliteration scripts",
        subtabs: [
          {
            id: "semitic",
            label: "Semitic scripts",
            items: [
              {
                id: "translitTarget",
                kind: "select",
                label: "Translit target",
                description: "Latin uses ISO 259:1984 / ISO 233:1984; Smart mode applies reading rules.",
                options: [
                  { value: "hebrew", label: "Hebrew" },
                  { value: "latin", label: "Latin" }
                ]
              },
              ETHIOPIC_SCRIPT_OPTION,
              ETHIOPIC_VOWEL_OPTION,
              ETHIOPIC_PRONUNCIATION_OPTION,
              {
                id: "omitSilentArticleLetters",
                label: "Omit silent wasla and article letters",
                tooltip: "With comments suppressed, omit silent wasla alif and assimilated article lam in Hebrew and Smart Latin. Uncheck to retain both. Pure ISO is unchanged."
              },
              {
                id: "replaceShadda",
                label: "Replace Shadda with the Consonant Duplication",
                description: "Keeps the classic transliteration behavior for doubled consonants."
              },
              {
                id: "omitDageshFromUngeminatedDaletTav",
                label: "Omit dagesh from ungeminated ד and ת",
                tooltip: "Applies to Arabic, including Ta Marbuta rendered as ת. Dagesh is retained for written or restored Shadda and for Syriac Qushshaya."
              },
              {
                id: "useHatafPatah4AlifHamzaAbove",
                label: "Use Hataf Patah for Hamza followed by short /a/",
                tooltip: "Represent Hamza followed by short /a/ using Hebrew Hataf Patah (אֲ) instead of ordinary Patah (אַ)"
              },
              {
                id: "useHatafQamatz4WawHamzaAbove",
                label: "Use Hataf Qamatz for Hamza followed by short /u/",
                tooltip: "Represent Hamza followed by short /u/ using Hebrew Hataf Qamatz (אֳ) instead of Qubuts (אֻ). Note that Hataf Qamatz normally represents an /o/-like vowel in Hebrew."
              },
              {
                id: "useShvaForHamzaOnly",
                label: "Use Shva for Hamza, WaW and Yud only"
              },
              {
                id: "ignoreStandaloneMadda",
                label: "Read standalone Madda as vowel elongation"
              },
              {
                id: "ancientHejaziReading",
                label: "Ancient Hejazi reading reconstruction: no Hamza, long vowels instead, etc",
                description: "Reconstructed reading based on the following research, with assistance from ChatGPT:",
                references: [
                  {
                    title: "Marijn van Putten (2022) — Quranic Arabic: From its Hijazi Origins to its Classical Reading Traditions",
                    url: "https://doi.org/10.1163/9789004506251"
                  },
                  {
                    title: "Marijn van Putten (2018) — Hamzah in the Quranic Consonantal Text",
                    url: "https://doi.org/10.2143/ORI.87.1.3293194"
                  },
                  {
                    title: "Marijn van Putten (2019) — Inferring the Phonetics of Quranic Arabic from the Quranic Consonantal Text",
                    url: "https://doi.org/10.34874/PRSM.ijal-vol5.16945"
                  }
                ]
              },
              {
                id: "use4AlifHamzaBelow",
                kind: "select",
                label: "Represent Hamza with short /i/ as",
                options: [
                  {
                    value: "alefWithShvaAndAlefWithHiriq",
                    label: "Alef with Hiriq"
                  },
                  {
                    value: "alefWithHatafHiriq",
                    label: "Alef with Hataf Hiriq (as Shva+Hiriq)"
                  },
                  { value: "alefWithHatafSegol", label: "Alef with Hataf Segol" }
                ]
              },
              {
                id: "dontUseSofiyot",
                label: "Don't use sofit form if it disturbs to read the niqud",
                description: "Matches the old option for final Hebrew letter forms when niqqud is present."
              }
            ]
          },
          {
            id: "indian",
            label: "Indic scripts",
            note: "Transliterate the checked scripts to Latin. Devanagari, Brahmi and Gupta share language and reading settings.",
            items: INDIAN_SCRIPT_OPTIONS
          },
          {
            id: "other",
            label: "Other scripts",
            note: "Transliterate the checked scripts. Korean also offers Cyrillic output.",
            items: OTHER_SCRIPT_OPTIONS
          }
        ]
      }
    ]
  },
  {
    id: "search",
    label: "Lookup Sources",
    kind: "legacy-search"
  },
  {
    id: "downloads", label: "Downloads", layout: "stacked",
    groups: [{items:[
      {id:"automaticDownloads",label:"Automatic downloads",description:"Download required datasets automatically when first needed."},
      {id:"automaticUpdates",label:"Automatic updates",description:"Download updates when the corresponding dataset is needed. Keep using the installed version until the update is ready."},
      {id:"respectDataSaving",label:"Respect data-saving mode",description:"When the browser reports data-saving mode, defer automatic downloads and updates. Manual downloads and updates remain available."}
    ]}]
  },
  {
    id: "other",
    label: "Other",
    layout: "stacked",
    groups: [
      {
        id: "other-options",
        label: "Other settings",
        subtabs: [
          {
            id: "vocalization",
            label: "Vocalization",
            items: [
              {
                id: "restoreArabicSourceHarakat",
                label: "Arabic — Restore Harakat (Tashkeel)",
                suboptionsLabel: "",
                suboptions: [
                  {
                    id: "arabicTashkeelMode",
                    kind: "select",
                    label: "Restoration mode",
                    options: [
                      {
                        value: "balanced",
                        label: "Balanced (filtered Rawi)",
                        description: "AynAyn preserves the original marks and adds the ones it can determine directly. " +
                          "Rawi proposes marks for the remaining gaps. Its proposals are checked against the surrounding words, " +
                          "or against word-form counts if no context matches."
                      },
                      {
                        value: "coverage",
                        label: "Higher coverage (Rawi)",
                        description: "AynAyn preserves the original marks and adds the ones it can determine directly. " +
                          "It then applies Rawi's proposals directly to the remaining gaps. This fills more gaps and " +
                          "can introduce more incorrect marks."
                      },
                      {
                        value: "statistical",
                        label: "Statistical only (AynAyn)",
                        description: "AynAyn preserves the original marks and adds the ones it can determine directly. " +
                          "Its statistical tables then use the surrounding words and word-form counts to fill supported gaps. " +
                          "Uncertain positions stay unmarked."
                      },
                      {
                        value: "unconditional",
                        label: "Unconditional only",
                        description: "Preserves written marks and adds only AynAyn's fixed recovery marks and certain syntax endings. " +
                          "No Rawi inference, statistical gap filling or experimental filters."
                      }
                    ],
                    references: [
                      { title: "Rawi INT8 model", url: "https://huggingface.co/TigreGotico/rawi-ensemble" },
                      { title: "Rawi license (Apache 2.0)", url: "https://www.apache.org/licenses/LICENSE-2.0" }
                    ]
                  },
                  {
                    id: "arabicDictionaryAgreement",
                    label: "Experimental conservative dictionary agreement",
                    description: "Fill an internal gap only when both the corpus dictionary and UniMorph agree with the written marks."
                  },
                  {
                    id: "arabicProsodyFilter",
                    label: "Experimental poetry metre filter",
                    description: "Only for multiple clearly delimited Arabic verse lines with the same unambiguous metre. May withhold uncertain automatic marks; never changes the written text."
                  }
                ]
              }
            ]
          },
          {
            id: "history",
            label: "History",
            action: "history",
            items: []
          },
          {
            id: "more",
            label: "More ...",
            action: "reset",
            items: [
              {
                id: "translate",
                label: "Translate w/online translation services",
                description: "Shows or hides online results and controls online searches for new lookups."
              },
              {
                id: "showUnicode",
                label: "Show unicode info (debug)",
                description: "Adds the legacy Unicode result tab."
              },
              {
                id: "showScriptDetectionDiagnostics",
                label: "Show script detection diagnostics",
                description: "Shows script counts and Han classification scores when hovering over the toolbar progress indicator area."
              },
              {
                id: "fakeDataSaving",
                label: "Fake data-saving mode (debug)",
                description: "Simulates browser data-saving mode for automatic dataset downloads and updates."
              },
              {
                id: "closeHistoryOnOutsideClick",
                label: "Click out of the history closes it"
              },
              ...((globalThis.browser?.runtime?.getURL?.("")?.startsWith("moz-extension:") &&
                   globalThis.browser?.storage?.local) ||
                  (globalThis.chrome?.runtime?.getURL?.("")?.startsWith("chrome-extension:") &&
                   globalThis.chrome?.storage?.session && globalThis.chrome.runtime.getContexts) ? [{
                id: "allowResultExtensions",
                label: "Allow other extensions in results (experimental)",
                description: "Uses zeevvladimirbelkin.github.io/aynayn-helper-site/result.html on this device. The host page can read up to 30 characters of the lookup in the window title. Other extensions with site access may read or change results and send selected text elsewhere. Avoid sensitive lookups. The open results window switches automatically. If unavailable, AynAyn opens locally."
              }] : [])
            ]
          }
        ]
      }
    ]
  }
];

export const CDSL_SUBOPTION_IDS = CDSL_DICTIONARY_OPTIONS.map(option => option.id);

export const SMART_LATIN_OPTION = {
  id: "smartLatin",
  label: "Smart mode",
  tooltip: "Apply Arabic/Syriac reading rules and long vowels. Suppress comments hides silent annotations; the silent-letter option controls wasla and assimilated article letters. Uncheck for pure ISO transliteration."
};

export const DEVANAGARI_LOOKUP_GROUP = {
  title: "Devanagari lookup",
  items: [
    { id: "translateBrahmiAsDevanagari", label: "Look up Brahmi / Gupta text in Devanagari" },
    {
      id: "devanagariDictionaryOrder",
      label: "Fallback order in general dictionaries",
      options: [
        { value: "sanskrit-first", label: "Sanskrit first" },
        { value: "hindi-first", label: "Hindi first" },
        { value: "longest-first", label: "Longest forms first" }
      ]
    }
  ]
};

export const SANSKRIT_RESET_ACTION = {
  id: "resetSanskritReading",
  label: "Reset reading parameters"
};
