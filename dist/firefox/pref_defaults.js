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
(function (global) {
  const AynAyn = global.AynAyn || {};

  // A single registry supplies the available profiles, descriptions, references
  // and per-profile preference controls. Resolver dispatch lives in transliterate-word.js.
  AynAyn.ARABIC_READING_PROFILES = [
    {
      value: "msa",
      label: "Default (MSA)",
      description: "Standard Arabic reading from the original or restored Arabic pointing."
    },
    {
      value: "ancientHejazi",
      legacyPreference: "ancientHejaziReading",
      label: "Ancient Hejazi",
      description: "Reconstructed reading with historical hamza treatment and vowel length, based on the following research, with assistance from ChatGPT:",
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
      value: "urbanPalestinian",
      label: "Urban Palestinian",
      description: "Experimental projection of selected dialect sounds onto Hebrew and Smart Latin without modifying Arabic pointing.",
      suboptions: [
        { id: "urbanPalestinianJimAsZh", label: "Pronounce Jim (ج) as /ʒ/ (ז׳) instead of /dʒ/ (גּ)" },
        {
          id: "urbanPalestinianShortO",
          kind: "select",
          label: "Render short /o/ in Hebrew as",
          options: [
            { value: "holamHaser", label: "Holam haser (בֹ)" },
            { value: "qamatsQatan", label: "Qamats qatan (בׇ)" },
            { value: "hatafQamats", label: "Hataf qamats (בֳ)" }
          ]
        },
        { id: "urbanPalestinianSuffixHolamMale", label: "Use holam male for the masculine possessive suffix (e.g. בָּאבּוֹ[ה])" },
      ],
      references: [
        { title: "Jarrar et al. (2017) — Curras: an annotated corpus for Palestinian Arabic", url: "https://jarrar.info/publications/JHRAZ17.pdf" },
        { title: "Abo Mokh and Davis (2020) — What triggers imāla", url: "https://doi.org/10.1075/sal.9.02abo" }
      ]
    }
  ];

  AynAyn.resolveArabicReadingProfile = function (preferences) {
    if (preferences?.arabicReadingProfile !== undefined) {
      return AynAyn.ARABIC_READING_PROFILES.some(profile => profile.value === preferences.arabicReadingProfile)
        ? preferences.arabicReadingProfile : "msa";
    }
    // Migrate the published Ancient Hejazi preference; the experimental
    // Palestinian flag was never released.
    return AynAyn.ARABIC_READING_PROFILES.find(profile =>
      profile.legacyPreference && preferences?.[profile.legacyPreference] === true)?.value ?? "msa";
  };

  AynAyn.DEFAULT_PREFERENCES = {
    // Enable diagnostic behavior intended for development and troubleshooting.
    debug: false,
    automaticDownloads: true,
    automaticUpdates: true,
    respectDataSaving: true,
    // Simulate browser data-saving mode for resource policy testing.
    fakeDataSaving: false,
    showScriptDetectionDiagnostics: false,

    // Close the history list when the user clicks outside it.
    closeHistoryOnOutsideClick: true,

    // Replace Arabic shadda according to the legacy transliteration behavior.
    replaceShadda: false,
    // Omit automatic Arabic Dalet/Tav plosive dagesh while preserving gemination.
    omitDageshFromUngeminatedDaletTav: false,
    // Hide explanatory comments in generated transliterations.
    suppressComments: false,
    // Omit silent wasla/article letters by default in uncommented Hebrew and Smart Latin.
    omitSilentArticleLetters: true,
    // Keep the Hataf Patah transcription preference enabled by default.
    useHatafPatah4AlifHamzaAbove: true,
    // Use Hataf Qamatz for Hamza followed by short /u/.
    useHatafQamatz4WawHamzaAbove: false,
    // Use Shva under/before Alef only; preserve all Hataf vowels, including Shva+Hiriq.
    useShvaForHamzaOnly: true,
    // Read standalone maddah as elongation rather than composing Alif Madda.
    ignoreStandaloneMadda: true,
    // Mutually exclusive Arabic pronunciation profile; independent of tashkeel.
    arabicReadingProfile: "msa",
    // Optional urban fricative reflex of Jim, rather than the default affricate.
    urbanPalestinianJimAsZh: false,
    // Select the Hebrew niqqud used for a short urban Palestinian /o/.
    urbanPalestinianShortO: "holamHaser",
    // Keep the masculine third-person possessive suffix visually distinct as holam male.
    urbanPalestinianSuffixHolamMale: true,
    // Choose the transliteration form for Alif with Hamza Below:
    // - "alefWithShvaAndAlefWithHiriq": Hiriq; retain Shva + Alef for unwritten kasra.
    // - "alefWithHatafHiriq": Alef with Hataf Hiriq (rendered as Shva+Hiriq).
    // - "alefWithHatafSegol": Alef with Hataf Segol.
    use4AlifHamzaBelow: "alefWithHatafHiriq",
    // Avoid Hebrew final-letter forms in generated transliterations.
    dontUseSofiyot: false,
    // Set the default font size for transliteration in result windows.
    translitFontSize: 26,
    // Choose whether the upper pane shows transliteration ("translit"), original text ("original"), or both ("combined").
    translitDisplayMode: "combined",
    // Show recovered vowel marks in the original Arabic text.
    restoreArabicSourceHarakat: true,
    // Choose how Tashkeel fills gaps after the ordinary Arabic reading.
    arabicTashkeelMode: "balanced",
    // Experimental: only suppress metrically incompatible automatic marks.
    arabicProsodyFilter: false,
    // Experimental, two-source agreement for written-vowel anchored gaps.
    arabicDictionaryAgreement: false,
    // Keep the current Hebrew engine for Semitic scripts unless Latin is selected.
    translitTarget: "hebrew",
    // Apply shared reading rules to Latin; false retains strict ISO spelling.
    smartLatin: true,
    // Enable the independent Ethiopic-to-Latin mapping only by explicit choice.
    translitEthiopic: false,
    // Approximate ALA-LC sixth-order vowel omission; false retains every vowel.
    approximateEthiopicVowels: true,
    // Use first-order e/a and sixth-order ɨ instead of ALA-LC vowel spelling.
    pronunciationEthiopicVowels: true,
    // Transliterate Devanagari to Latin independently of the Semitic target.
    translitDevanagari: true,
    // Choose the language for optional Devanagari reading; ISO remains default.
    devanagariLanguage: "hindi",
    // Include written ISO output; combine it with Reading as ISO:reading.
    devanagariIso: true,
    // Enable approximate Hindi reading or the selected Sanskrit reading.
    devanagariReading: false,
    // Opt in to the colloquial gg reading of ज्ञ in Hindi.
    hindiJnaAsGg: false,
    // Show only ISO when paired spellings differ only in length or diacritics.
    devanagariHideEquivalentReadings: true,
    // An empty preset infers Default or Custom from previously saved parameters.
    sanskritReadingPreset: "",
    // Changes only the Sanskrit ज्ञ cluster, without Hindi vowel deletion.
    sanskritJnaReading: "jñ",
    // Retain vocalic r by default; optionally use ri/rī or ru/rū in Reading.
    sanskritVocalicRReading: "iso",
    // Retain vocalic l by default; optionally use li/lī in Reading.
    sanskritVocalicLReading: "iso",
    // Keep ś and ṣ distinct unless a merged Sanskrit reading is selected.
    sanskritSibilantReading: "iso",
    // Keep written v unless another Sanskrit glide/stop reading is selected.
    sanskritVaReading: "v",
    // Keep written anusvara; class-nasal and m readings are explicit choices.
    sanskritAnusvaraReading: "iso",
    // Keep visarga ḥ; h and a word-final short echo are optional readings.
    sanskritVisargaReading: "iso",
    // Keep c/ch notation; optionally write ch/chh for palatal affricates.
    sanskritPalatalReading: "iso",
    // Keep the Sanskrit retroflex-stop and nasal distinctions.
    sanskritRetroflexReading: "iso",
    // Keep vowel-length marks; doubling and unmarked spelling are optional.
    sanskritVowelLengthReading: "iso",
    // Retain written chandrabindu unless vowel-tilde notation is selected.
    sanskritChandrabinduReading: "iso",
    // Transliterate Bengali/Assamese to Latin.
    translitBengali: true,
    // Transliterate Gurmukhi to Latin.
    translitGurmukhi: true,
    // Transliterate Gujarati to Latin.
    translitGujarati: true,
    // Transliterate Odia to Latin.
    translitOdia: true,
    // Transliterate Tamil to Latin.
    translitTamil: true,
    // Transliterate Telugu to Latin.
    translitTelugu: true,
    // Transliterate Kannada to Latin.
    translitKannada: true,
    // Transliterate Malayalam to Latin.
    translitMalayalam: true,
    // Transliterate Sinhala to Latin.
    translitSinhala: true,
    // Transliterate Armenian to Latin.
    translitArmenian: true,
    // Transliterate Georgian to Latin.
    translitGeorgian: true,
    // Transliterate Greek to Latin.
    translitGreek: true,
    // Transcribe Thai to Latin.
    translitThai: true,
    // Read Japanese kanji and kana as Latin using the bundled dictionaries.
    translitJapanese: true,
    // Show spelling-based and phonetic Japanese romaji together by default.
    japaneseTransliterationMode: "both",
    // Transliterate Hangul independently of the Semitic target.
    translitKorean: true,
    // Read Mandarin Han characters and Zhuyin syllables as tone-marked Hanyu Pinyin.
    translitChinese: true,
    // Show character-based and contextual Pinyin together by default.
    chineseTransliterationMode: "both",
    // Join character-based readings into words; otherwise separate them with hyphens.
    chineseJoinCharacters: true,
    // Optional practical reading follows the selected Pinyin output.
    chineseAdditionalTransliteration: "none",
    // Add character-based Zhuyin alongside the source in combined view.
    chineseShowBopomofo: false,
    chineseMenuTransliteration: "none",
    // Show Yale spelling, a phonetic reading, or both.
    koreanTransliterationMode: "both",
    // Choose McCune–Reischauer, Revised Romanization, or Kontsevich for the reading.
    koreanPhoneticSystem: "mr",
    // Use ɨ for the Hangul vowel ㅡ in Latin output.
    koreanUseBarredI: false,

    // Enable the lower pane of online dictionary and research services.
    translate: true,
    // Use Wikipedia language links as dictionary results.
    wiki_as_adictionary: true,
    // Require title matches for all providers listed on the Wiki tab.
    wikiExactMatchOnly: true,
    // Show the Unicode information tool in result windows.
    showUnicode: false,

    // Search Hebrew-compatible providers for Syriac input.
    translateSyriacAsHebrew: true,
    // Search Syriac-compatible providers for Hebrew input.
    translateHebrewAsSyriac: false,
    // Search Hebrew-compatible providers for Phoenician input.
    translatePhoenicianAsHebrew: true,
    // Search Phoenician-compatible providers for Hebrew input.
    translateHebrewAsPhoenician: false,
    // Use Devanagari spelling for Brahmi/Gupta in all online lookup providers.
    translateBrahmiAsDevanagari: true,
    // Order Hindi and Sanskrit fallback forms in general dictionaries.
    devanagariDictionaryOrder: "sanskrit-first",

    // Enable Arabic as a source language for provider routing.
    translateFromArabic: false,
    // Enable English as a source language for provider routing.
    translateFromEnglish: false,
    // Enable Latin as a source language for provider routing.
    translateFromLatin: false,
    // Enable Ge'ez as a source language for provider routing.
    translateFromGeez: false,
    // Force Japanese as a source language for Google translation.
    translateFromJapanese: false,
    // Enable Yiddish as a source language for provider routing.
    translateFromYiddish: false,
    // Enable Yiddish as a translation target.
    translateToYiddish: false,
    // Enable Spanish as a source language for provider routing.
    translateFromSpanish: false,
    // Enable Ladino as a source language for provider routing.
    translateFromLadino: false,
    // Enable Maltese as a source language for provider routing.
    translateFromMaltese: false,
    // Enable Portuguese as a source language for provider routing.
    translateFromPortuguese: false,
    // Enable Polish as a source language for provider routing.
    translateFromPolish: false,
    // Enable Persian as a source language for provider routing.
    translatePersian: false,
    // Enable Turkish as a source language for provider routing.
    turkish: false,

    // Enable English as a translation target.
    translateToEnglish: true,

    // Enable Answers.com results.
    answers_com: false,
    // Enable Britannica results.
    britannica: false,
    // Enable Daat encyclopedia results.
    daat: true,
    // Enable ЭЕЭ results.
    ehe: false,
    // Enable Academic dictionary results.
    academic: true,
    // Enable Glosbe results.
    glosbe: true,
    // Enable the selected Cologne Sanskrit dictionaries.
    cdsl: true,
    // Enable the Monier-Williams Sanskrit–English dictionary.
    cdslMw: false,
    // Enable Apte's Sanskrit–English dictionary.
    cdslAp90: true,
    // Enable the Śabdakalpadruma Sanskrit lexicon.
    cdslSkd: false,
    // Enable the Vācaspatyam Sanskrit lexicon.
    cdslVcp: false,
    // Enable Edgerton's Buddhist Hybrid Sanskrit dictionary.
    cdslBhs: true,
    // Enable the index of names in Gupta inscriptions.
    cdslPgn: true,
    // Enable Forvo pronunciation results.
    forvo: false,
    // Enable Qamoos results.
    qamoos: true,
    // Enable Aratools results.
    aratools: true,
    // Enable the selected Arabic Lexicon (Hawramani) sources.
    hawramaniEnabled: true,
    // Search all Arabic Lexicon dictionaries together.
    hawramani: false,
    // Store checked Arabic Lexicon category IDs. Salmone and Lane's Lexicon are selected by default.
    hawramaniDictionaries: [52, 50],
    // Enable RomajiDesu Japanese translation results.
    romajidesu: true,
    // Enable Living Arabic results.
    livingarabic: true,
    // Include the Classical dictionary in Living Arabic searches.
    livingArabicClassical: true,
    // Include the Levantine Arabic-English dictionary.
    livingArabicLevantineArEn: true,
    // Include the Levantine Arabic-Arabic dictionary.
    livingArabicLevantineArAr: true,
    // Include the Egyptian dictionary.
    livingArabicEgyptian: true,
    // Include the Maghrebi dictionary.
    livingArabicMaghrebi: true,
    // Include the Gulf dictionary.
    livingArabicGulf: true,
    // Include the Iraqi dictionary.
    livingArabicIraqi: true,
    // Include the Sudanese dictionary.
    livingArabicSudanese: true,
    // Include the Yemeni dictionary.
    livingArabicYemeni: true,
    // Search Arabic roots in Living Arabic.
    livingArabicRoot: true,
    // Search Arabic words in Living Arabic.
    livingArabicWord: true,
    // Search English-Arabic meanings in Living Arabic.
    livingArabicMeaning: true,
    // Search examples in Living Arabic.
    livingArabicExamples: true,
    // Enable Google AI/mobile translation results.
    google_translate: true,
    chatgpt: false,
    // Use this language for lookup features that request a primary target.
    primaryLookupLanguage: "en",
    // Include etymology in eligible Google AI lookups in the primary language.
    googleAiEtymology: false,
    // Expand Google AI Search results by clicking Show More automatically.
    expandedGoogleAiSearch: true,
    // Keep the primary-language Google AI response selected as results arrive.
    keepPrimaryGoogleAiSelected: false,
    stickyServiceTitle: null,
    // Enable Wiktionary results.
    wiktionary: true,
    // Require a matching Wiktionary entry rather than full-text search results.
    wiktionaryExactMatchOnly: true,
    // Enable etymolog.ruslang.ru results.
    etymolog: false,
    // Enable Etymonline results.
    etymonline: true,
    // Retain the legacy Google provider preference for stored-setting compatibility.
    google: false,
    // Enable Google Search results.
    google_search: false,
    // Enable a separate Google Search result for the transliterated query.
    google_search_transliteration: false,
    // Enable Google Books results.
    google_books: false,
    // Enable Kitzur results.
    kitzur: true,
    // Enable Lyrics Wiki results.
    lyricsWikia: false,
    // Enable Lurkmore results.
    lurkmore: false,
    // Enable Urbanculture results.
    urbanculture: false,
    // Enable Mima song-interpretation results.
    mima: false,
    // Enable Free Online Thesaurus results.
    thesaurus: true,
    // Enable Urban Dictionary results.
    urbandictionary: false,
    // Enable ВикиЗнание results.
    wikiznanie: false,
    // Enable Wikispecies results.
    wikiSpecies: false,
    // Enable WolframAlpha results.
    wolframalpha: false,
    // Enable Yandex Search automatically for Cyrillic input.
    yandex_search_cyr: false,
    // Enable Yandex Search for input in any script.
    yandex_search: false,

    // Enable Russian as a translation target.
    russianDicts: true,
    // Force the enabled Russian target for Cyrillic text without a non-Russian signal.
    forceTranslateCyrillicToRussian: false,
    // Enable Aramaic as a translation target.
    translateToAramaic: false,
    // Enable Hebrew as a translation target.
    translateToHebrew: true,
    // Enable Arabic as a translation target.
    translateToArabic: true,
    // Enable Amharic as a translation target.
    translateToAmharic: false,
    // Enable Japanese as a translation target.
    translateToJapanese: false,
    // Enable Spanish as a translation target.
    translateToSpanish: true,
    // Enable Portuguese as a translation target.
    translateToPortuguese: false,
    // Enable Polish as a translation target.
    translateToPolish: false,
    // Enable Maltese as a translation target.
    translateToMaltese: false,

    // Enable English Wikipedia results.
    wiki_en: true,
    // Enable Hebrew Wikipedia results.
    wiki_he: true,
    // Enable Russian Wikipedia results.
    wiki_ru: true,
    // Enable Arabic Wikipedia results.
    wiki_ar: false,
    // Enable Amharic Wikipedia results.
    wiki_am: false,
    // Enable Syriac Wikipedia results.
    wiki_syr: false,
    // Enable Ladino Wikipedia results.
    wiki_lad: false,
    // Enable Spanish Wikipedia results.
    wiki_es: false,
    // Enable Maltese Wikipedia results.
    wiki_mt: false,
    // Enable Portuguese Wikipedia results.
    wiki_pt: false,
    // Enable Polish Wikipedia results.
    wiki_pl: false,
    // Enable Japanese Wikipedia results.
    wiki_ja: false,

    // Enable English Wikisource results.
    wiki_src_en: false,
    // Enable Hebrew Wikisource results.
    wiki_src_he: false,
    // Enable Russian Wikisource results.
    wiki_src_ru: false,
    // Enable Arabic Wikisource results.
    wiki_src_ar: false,
    // Retain the unsupported Amharic Wikisource preference for compatibility.
    wiki_src_am: false,
    // Enable Spanish Wikisource results.
    wiki_src_es: false,
    // Enable Portuguese Wikisource results.
    wiki_src_pt: false,
    // Enable Polish Wikisource results.
    wiki_src_pl: false,
    // Enable Japanese Wikisource results.
    wiki_src_ja: false,

    // Enable English Wikiquote results.
    wiki_qt_en: true,
    // Enable Hebrew Wikiquote results.
    wiki_qt_he: false,
    // Enable Russian Wikiquote results.
    wiki_qt_ru: false,
    // Enable Arabic Wikiquote results.
    wiki_qt_ar: false,
    // Retain the unsupported Amharic Wikiquote preference for compatibility.
    wiki_qt_am: false,
    // Enable Spanish Wikiquote results.
    wiki_qt_es: false,
    // Enable Portuguese Wikiquote results.
    wiki_qt_pt: false,
    // Enable Polish Wikiquote results.
    wiki_qt_pl: false,
    // Enable Japanese Wikiquote results.
    wiki_qt_ja: false,

    // Enable English Wikivoyage results.
    wiki_t_en: false,
    // Enable Hebrew Wikivoyage results.
    wiki_t_he: false,
    // Enable Russian Wikivoyage results.
    wiki_t_ru: false,
    // Enable Arabic Wikivoyage results.
    wiki_t_ar: false,
    // Enable Spanish Wikivoyage results.
    wiki_t_es: false,
    // Enable Portuguese Wikivoyage results.
    wiki_t_pt: false,
    // Enable Polish Wikivoyage results.
    wiki_t_pl: false,
    // Enable Japanese Wikivoyage results.
    wiki_t_ja: false
  };

  global.AynAyn = AynAyn;
})(globalThis);
