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
import { englishWordlist } from "./wordlists/english.js";

  const LEGACY_ENGLISH_RULES = [
    [/.+'s$/, 1],
    [/.+some$/, 1],
    [/.+side/, 1],
    [/.+less$/, 0.95],
    [/.+ing$/, 0.95],
    [/.+ight$/, 0.8],
    [/.+ed$/, 0.6],
    [/.+tion$/, 0.3],
    [/.+ssion$/, 0.3],
    [/.+ly$/, 0.3],
    [/.+ty$/, 0.3],
    [/.+er$/, 0.3],
    [/.+ist$/, 0.3],
    [/.+en$/, 0.2],
    [/.+es$/, 0.1],
    [/.+s$/, 0.05]
  ];

  function hasPhoenician(text) {
    for (const character of String(text || "")) {
      const codePoint = character.codePointAt(0);
      if (codePoint >= 0x10900 && codePoint <= 0x1091f) {
        return true;
      }
    }
    return false;
  }

  function detectScript(metrics) {
    if (metrics.prev === "phoe") {
      return "phoen";
    }
    if (
      metrics.prev === "syr" ||
      metrics.prev === "arab" ||
      metrics.prev === "heb" ||
      metrics.prev === "impar" ||
      metrics.prev === "geez" ||
      metrics.prev === "rus" ||
      metrics.prev === "west" ||
      metrics.prev === "han" ||
      metrics.prev === "kana"
    ) {
      return metrics.prev;
    }
    return "other";
  }

  const LETTER = /\p{L}/u;
  const CYRILLIC_LETTER = /\p{Script=Cyrillic}/u;
  const RUSSIAN_CYRILLIC_LETTER = /[А-Яа-яЁё]/u;
  // Distinctive Persian, Urdu, Pashto, Sindhi, Kurdish, Uyghur, and Kashmiri letters.
  // Regional Arabic f/q forms, Quranic modifier letters, and digits are excluded.
  const NON_ARABIC_SCRIPT_LETTER = /[\u0620\u063b-\u063f\u0679-\u06a0\u06a6\u06a9-\u06d3\u06d5\u06ee-\u06ef\u06fa-\u06fc\u06ff]/u;
  const NON_ARABIC_SCRIPT_LANGUAGE_CODES = new Set([
    "az", "bal", "ckb", "fa", "ff", "ha", "jv", "ks", "ku", "ms",
    "pa", "pnb", "prs", "ps", "sd", "tg", "tk", "ug", "ur", "uz", "wo"
  ]);
  const LOOKUP_SCRIPT_LETTERS = {
    arab: /\p{Script_Extensions=Arabic}/u,
    geez: /\p{Script_Extensions=Ethiopic}/u,
    heb: /\p{Script_Extensions=Hebrew}/u,
    impar: /\p{Script_Extensions=Imperial_Aramaic}/u,
    phoen: /\p{Script_Extensions=Phoenician}/u,
    rus: /\p{Script_Extensions=Cyrillic}/u,
    syr: /\p{Script_Extensions=Syriac}/u,
    west: /\p{Script_Extensions=Latin}/u
  };

  function classifyArabicScriptLanguage(text, script) {
    const normalizedScript = String(script || "other");
    return {
      script: normalizedScript,
      classification: normalizedScript !== "arab"
        ? "not-arabic-script"
        : NON_ARABIC_SCRIPT_LETTER.test(String(text || "").normalize("NFKC"))
          ? "not-arabic"
          : "arabic-or-unknown"
    };
  }

  function isNotArabicScriptModel(model) {
    if (!model || model.script !== "arab") {
      return false;
    }
    const languageInfos = [
      model.languageInfo || classifyArabicScriptLanguage(model.input, model.script),
      model.contextLanguageInfo
    ].filter(function (languageInfo) {
      return languageInfo && languageInfo.script === "arab";
    });
    if (languageInfos.some(function (languageInfo) {
      return languageInfo.classification === "not-arabic";
    })) {
      return true;
    }

    // The model and inherited context keep only reliable majority detections.
    const detectedCodes = (model.sourceLanguageCodes || [model.sourceLanguageCode])
      .concat(languageInfos.flatMap(function (languageInfo) {
        return languageInfo.sourceLanguageCodes || [];
      }));
    return detectedCodes.some(function (code) {
      return NON_ARABIC_SCRIPT_LANGUAGE_CODES.has(
        String(code || "").toLowerCase().split(/[-_]/)[0]
      );
    });
  }

  function wordHasNonRussianCyrillicLetter(word) {
    const characters = Array.from(word);
    if (!characters.some(function (character) {
      return CYRILLIC_LETTER.test(character);
    })) {
      return false;
    }

    return characters.some(function (character) {
      if (CYRILLIC_LETTER.test(character)) {
        return !RUSSIAN_CYRILLIC_LETTER.test(character);
      }
      return LETTER.test(character);
    });
  }

  function classifyCyrillicLanguage(text, script) {
    const normalizedScript = String(script || "other");
    if (normalizedScript !== "rus") {
      return { script: normalizedScript, classification: "not-cyrillic" };
    }

    const words = String(text || "").match(/[\p{L}\p{M}]+/gu) || [];
    return {
      script: normalizedScript,
      classification: words.some(wordHasNonRussianCyrillicLetter)
        ? "not-russian"
        : "russian-or-unknown"
    };
  }

  function isNotRussianCyrillicModel(model) {
    if (!model || model.script !== "rus") {
      return false;
    }
    return [model.languageInfo, model.contextLanguageInfo].some(function (languageInfo) {
      return Boolean(
        languageInfo &&
        languageInfo.script === "rus" &&
        languageInfo.classification === "not-russian"
      );
    });
  }

  function legacyEnglishWeight(text) {
    const wordlist = englishWordlist;
    let weight = 0;
    let count = 0;

    for (const token of String(text || "").toLowerCase().split(/\s+/)) {
      const word = token.replace(/\W+[^']{1}$/, "");
      if (!/^\w+(-\w+)?('\w*)?$/.test(word)) {
        continue;
      }

      count += 1;
      if (wordlist[word]) {
        weight += Number(wordlist[word]) || 0;
        continue;
      }
      for (const rule of LEGACY_ENGLISH_RULES) {
        if (rule[0].test(word)) {
          weight += rule[1];
          break;
        }
      }
    }

    return count ? weight / count : 0;
  }

  function normalizedLanguageCode(language) {
    const code = String(language || "").trim().toLowerCase();
    return code && code !== "und" ? code : "";
  }

  function combineLanguageDetection(text, browserDetection) {
    const languages = [];
    const seen = new Set();

    if (legacyEnglishWeight(text) > 0.33) {
      languages.push({
        language: "en",
        percentage: 100,
        isReliable: true,
        source: "legacy"
      });
      seen.add("en");
    }

    const browserLanguages = browserDetection &&
      browserDetection.isReliable === true &&
      Array.isArray(browserDetection.languages)
      ? browserDetection.languages
      : [];
    for (const candidate of browserLanguages) {
      const code = normalizedLanguageCode(candidate && candidate.language);
      if (!code || seen.has(code)) {
        continue;
      }
      const percentage = Number(candidate && candidate.percentage);
      languages.push({
        language: code,
        percentage: Number.isFinite(percentage) ? percentage : 100,
        isReliable: Boolean(browserDetection && browserDetection.isReliable),
        source: "browser"
      });
      seen.add(code);
    }

    return {
      isReliable: languages.some(function (candidate) {
        return candidate.isReliable;
      }),
      languages: languages
    };
  }

  function sourceLanguageCodesFor(languageDetection) {
    const languages = languageDetection && Array.isArray(languageDetection.languages)
      ? languageDetection.languages
      : [];
    const codes = [];

    for (const candidate of languages) {
      const code = normalizedLanguageCode(candidate && candidate.language);
      const percentage = Number(candidate && candidate.percentage);
      if (
        !code ||
        (Number.isFinite(percentage) && percentage < 50) ||
        codes.includes(code)
      ) {
        continue;
      }
      codes.push(code);
    }

    return codes;
  }

  function sourceLanguageCodeFor(languageDetection) {
    return sourceLanguageCodesFor(languageDetection)[0] || "auto";
  }

  function providerSourceLanguageCodesFor(model, supportedCodes, forcedCodes) {
    const supported = Array.isArray(supportedCodes)
      ? new Set(supportedCodes)
      : null;
    const result = [];

    function add(code) {
      const normalized = normalizedLanguageCode(code);
      if (
        !normalized ||
        (supported && !supported.has(normalized)) ||
        result.includes(normalized)
      ) {
        return;
      }
      result.push(normalized);
    }

    const detectedCodes = model &&
      Array.isArray(model.sourceLanguageCodes) &&
      model.sourceLanguageCodes.length
      ? model.sourceLanguageCodes
      : [model && model.sourceLanguageCode];
    for (const code of detectedCodes) {
      add(code);
    }

    const candidates = model && Array.isArray(model.sourceLanguageCandidates)
      ? model.sourceLanguageCandidates
      : [];
    const legacyDetectedEnglish = candidates.some(function (candidate) {
      return candidate &&
        candidate.source === "legacy" &&
        normalizedLanguageCode(candidate.language) === "en";
    });
    const browserCandidates = candidates.filter(function (candidate) {
      return candidate && candidate.source === "browser";
    });
    if (
      !legacyDetectedEnglish &&
      browserCandidates.length === 1 &&
      browserCandidates[0].isReliable === false &&
      supported &&
      supported.has("en") &&
      !supported.has(normalizedLanguageCode(browserCandidates[0].language))
    ) {
      add("en");
    }

    for (const code of forcedCodes || []) {
      add(code);
    }

    return result;
  }

  function unreliableNonRussianCyrillicSourceLanguageCodesFor(model, supportedCodes) {
    if (!isNotRussianCyrillicModel(model)) {
      return [];
    }

    const browserDetection = model && model.browserLanguageDetection;
    if (
      !browserDetection ||
      browserDetection.isReliable !== false ||
      !Array.isArray(browserDetection.languages)
    ) {
      return [];
    }

    const supported = Array.isArray(supportedCodes)
      ? new Set(supportedCodes.map(normalizedLanguageCode).filter(Boolean))
      : null;
    const result = [];
    for (const candidate of browserDetection.languages) {
      const code = normalizedLanguageCode(candidate && candidate.language);
      const percentage = Number(candidate && candidate.percentage);
      if (
        !code ||
        code === "auto" ||
        code === "ru" ||
        percentage !== 100 ||
        (supported && !supported.has(code)) ||
        result.includes(code)
      ) {
        continue;
      }
      result.push(code);
    }

    return result;
  }

  function dedupeLinks(links) {
    const seen = new Set();
    const result = [];
    for (const link of links) {
      if (!link || !link.url || seen.has(link.url)) {
        continue;
      }
      seen.add(link.url);
      result.push(link);
    }
    return result;
  }

  function ensureQueries(candidates, fallback) {
    const list = AynAyn.uniqueStrings(
      (candidates && candidates.length ? candidates : [fallback]).filter(Boolean)
    );
    return list.slice(0, 8);
  }

  function filterQueries(candidates, predicate) {
    const matches = [];
    for (const candidate of candidates || []) {
      const text = AynAyn.normalizeText(candidate);
      if (text && predicate(text)) {
        matches.push(text);
      }
    }
    return AynAyn.uniqueStrings(matches);
  }

  function wordCount(text, preferences = {}) {
    const segments = AynAyn.segmentText(text, undefined, preferences);
    if (segments === null) {
      return (String(text || "").match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) || []).length;
    }

    return segments.filter(function (segment) {
      return segment.isword;
    }).length;
  }

  function hasOnlyScriptLetters(text, scriptPattern) {
    const letters = Array.from(String(text || "")).filter(function (character) {
      return LETTER.test(character);
    });

    return letters.length > 0 && letters.every(function (character) {
      return scriptPattern.test(character);
    });
  }

  function wordLookupQueries(model, fallback, lookupScript) {
    const query = AynAyn.normalizeText(fallback);
    const script = lookupScript || (model && model.script);
    const scriptPattern = LOOKUP_SCRIPT_LETTERS[script];
    if (!query) {
      return [];
    }

    if (!scriptPattern) return [query];

    const count = wordCount(query);
    const hebrewVariants = script === "heb" ? model?.hebrewLookupVariants || [] : [];
    const matchesQuery = (candidate) =>
      wordCount(candidate) === count && hasOnlyScriptLetters(candidate, scriptPattern);
    if (count !== 1) {
      return ensureQueries([query, ...filterQueries(hebrewVariants, matchesQuery)], query);
    }

    return filterQueries([query, ...(model?.variants || []), ...hebrewVariants], matchesQuery).slice(0, 8);
  }

  function valueAtPath(value, path) {
    if (path === undefined || path === null || path === "") {
      return value;
    }

    const segments = Array.isArray(path) ? path : String(path).split(".");
    let current = value;

    for (const segment of segments) {
      if (current === undefined || current === null) {
        return undefined;
      }
      current = current[segment];
    }

    return current;
  }

  function findResponseQueryMatch(response, queryMatch, query) {
    const collection = valueAtPath(response, queryMatch.collectionPath);
    const entries = Array.isArray(collection) ? collection : [collection];
    const valuePaths = queryMatch.valuePaths || [queryMatch.valuePath];

    for (const valuePath of valuePaths) {
      for (const entry of entries) {
        if (valueAtPath(entry, valuePath) === query) {
          return entry;
        }
      }
    }

    return null;
  }

  function responseMatchesQuery(response, queryMatch, query) {
    return Boolean(findResponseQueryMatch(response, queryMatch, query));
  }

export {
  classifyArabicScriptLanguage, classifyCyrillicLanguage, combineLanguageDetection, dedupeLinks, detectScript,
  ensureQueries,
  filterQueries, findResponseQueryMatch, hasPhoenician, isNotArabicScriptModel, isNotRussianCyrillicModel,
  providerSourceLanguageCodesFor, responseMatchesQuery,
  sourceLanguageCodeFor, sourceLanguageCodesFor,
  unreliableNonRussianCyrillicSourceLanguageCodesFor,
  valueAtPath, wordCount, wordLookupQueries
};
