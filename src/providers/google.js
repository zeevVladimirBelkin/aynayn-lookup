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
import * as providerUtils from "./provider-utils.js";
import * as providerNetwork from "./provider-network.js";

  const forceTranslateCyrillicToRussian = "forceTranslateCyrillicToRussian";
  const TRANSLATION_TARGETS = ["en", "ru", "he", "ar", "am", "ja", "es", "pt", "pl", "mt"]
    .map(code => AynAyn.LOOKUP_TARGET_LANGUAGES.find(language => language.code === code));
  const WESTERN_SOURCE_TARGETS = [
    { pref: "translateFromEnglish", code: "en", label: "English" },
    { pref: "translateFromLatin", code: "la", label: "Latin" },
    { pref: "turkish", code: "tr", label: "Turkish" },
    { pref: "translateFromPolish", code: "pl", label: "Polish" },
    { pref: "translateFromMaltese", code: "mt", label: "Maltese" },
    { pref: "translateFromYiddish", code: "yi", label: "Yiddish" },
    { pref: "translateFromSpanish", code: "es", label: "Spanish" },
    { pref: "translateFromPortuguese", code: "pt", label: "Portuguese" },
    { pref: "translateFromLadino", code: "es", label: "Ladino" }
  ];
  // Intl.DisplayNames handles Google's standard language codes. These fallbacks
  // guarantee the reported scripts and Google-specific codes missing from ICU.
  const GOOGLE_LANGUAGE_LABEL_FALLBACKS = {
    ka: "Georgian",
    hy: "Armenian",
    th: "Thai",
    alz: "Alur",
    btx: "Batak Karo",
    bts: "Batak Simalungun",
    dov: "Dombe",
    cnh: "Hakha Chin",
    hrx: "Hunsrik",
    ktu: "Kituba",
    uk: "Ukrainian",
    yua: "Yucatec Maya"
  };
  const RUSSIAN_SOURCE_LANGUAGE_GENITIVES = {
    am: "амхарского",
    ar: "арабского",
    el: "греческого",
    en: "английского",
    es: "испанского",
    fa: "персидского",
    fr: "французского",
    he: "иврита",
    hy: "армянского",
    ja: "японского",
    ka: "грузинского",
    la: "латинского",
    mt: "мальтийского",
    pl: "польского",
    pt: "португальского",
    ru: "русского",
    syr: "сирийского",
    th: "тайского",
    tr: "турецкого",
    uk: "украинского",
    yi: "идиша"
  };
  const LOCALIZED_SOURCE_LANGUAGE_LABELS = {
    he: {
      Arabic: "ערבית", English: "אנגלית", Japanese: "יפנית",
      Ladino: "לדינו", Latin: "לטינית", Maltese: "מלטית",
      Persian: "פרסית", Polish: "פולנית", Portuguese: "פורטוגזית",
      Spanish: "ספרדית", Turkish: "טורקית", Yiddish: "יידיש"
    },
    ar: {
      Arabic: "العربية", English: "الإنجليزية", Japanese: "اليابانية",
      Ladino: "اللادينو", Latin: "اللاتينية", Maltese: "المالطية",
      Persian: "الفارسية", Polish: "البولندية", Portuguese: "البرتغالية",
      Spanish: "الإسبانية", Turkish: "التركية", Yiddish: "اليديشية"
    }
  };
  const GOOGLE_SEARCH_FRAME_HEADER_SUPPORT = {
    id: "google_search_frame_headers",
    regexFilter: "^https://www\\.google\\.com/search\\?.*",
    requestFilter: "https://www.google.com/*"
  };
  const GOOGLE_TRANSLATE_FRAME_HEADER_SUPPORT = {
    id: "google_translate_frame_headers",
    regexFilter: "^https://translate\\.google\\.com/(?:\\?.*)?$",
    requestFilter: "https://translate.google.com/*"
  };
  const GOOGLE_VERIFICATION_FRAME_SANDBOX =
    "allow-forms allow-scripts allow-same-origin allow-popups allow-storage-access-by-user-activation";

  function googleDirectFrameSandbox(frameSandbox) {
    const tokens = String(frameSandbox || "allow-forms allow-scripts allow-same-origin allow-popups")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!tokens.includes("allow-storage-access-by-user-activation")) {
      tokens.push("allow-storage-access-by-user-activation");
    }
    return tokens.join(" ");
  }

  function buildGoogleAiModeBrowserTabAction() {
    return {
      id: "google-ai-mode",
      title: "Open the current source in Google AI Mode",
      buttonClass: "browser-toolbar-button--google-ai-mode",
      requestTransform: {
        type: "set-query-parameters",
        parameters: { udm: "50" }
      }
    };
  }

  function buildDirectSearchLink(options) {
    return {
      verification: googleVerification(options.probe && options.probe.presenceRule),
      title: options.title,
      note: options.note,
      url: options.url,
      embedDirect: true,
      frameSandbox: googleDirectFrameSandbox(options.frameSandbox),
      frameCredentialless: Boolean(options.frameCredentialless),
      frameOptions: options.frameOptions,
      browserTabActions: Array.isArray(options.browserTabActions)
        ? options.browserTabActions
        : [],
      googleAiTranslation: Boolean(options.googleAiTranslation),
      notFoundFallbackService: options.notFoundFallbackService,
      requiresFrameHeaderSupport: Boolean(options.requiresFrameHeaderSupport),
      translationSourceCode: options.translationSourceCode,
      translationTargetCode: options.translationTargetCode,
      scrollRule: options.scrollRule,
      probe: options.probe
    };
  }

  function buildGoogleSearchLink(title, query, queries, frameSandbox) {
    const probe = {
      type: "direct-frame",
      queries: queries,
      requestFactory: function (candidate) {
        return { url: buildGoogleSearchUrl(candidate) };
      },
      presenceRule: {
        foundSelector: "#search",
        notFoundString: "did not match any documents."
      }
    };

    if (isMultiwordQuery(query)) {
      probe.notFoundFallbackRequestFactory = function (candidate) {
        return { url: buildGoogleSearchUrl(candidate, false) };
      };
    }

    return buildDirectSearchLink({
      title: title,
      note: query,
      url: buildGoogleSearchUrl(query),
      browserTabActions: [buildGoogleAiModeBrowserTabAction()],
      frameSandbox: frameSandbox,
      requiresFrameHeaderSupport: true,
      scrollRule: { toElementId: "resultStats" },
      probe: probe
    });
  }

  function cloneFrameHeaderSupportRule(rule) {
    return {
      id: rule.id,
      regexFilter: rule.regexFilter,
      requestFilter: rule.requestFilter
    };
  }

  function frameHeaderSupportRules() {
    return [
      cloneFrameHeaderSupportRule(GOOGLE_SEARCH_FRAME_HEADER_SUPPORT),
      cloneFrameHeaderSupportRule(GOOGLE_TRANSLATE_FRAME_HEADER_SUPPORT),
      {
        id: "google_verification_frame_headers",
        regexFilter: "^https://www\\.google\\.com/sorry/.*",
        requestFilter: "https://www.google.com/sorry/*"
      }
    ];
  }

  function buildGoogleSearchUrl(query, quoteQuery) {
    const searchQuery = quoteQuery === false ? query : '"' + query + '"';
    return "https://www.google.com/search?q=" + encodeURIComponent(searchQuery);
  }

  function isMultiwordQuery(query) {
    return normalizedTranslationWordCount(query) > 1;
  }

  function buildGoogleBooksUrl(query) {
    return "https://www.google.com/search?tbm=bks&q=" + encodeURIComponent('"' + query + '"');
  }

  function buildTranslateUrl(query, sourceCode, targetCode) {
    return "https://translate.google.com/?sl=" + sourceCode +
      "&tl=" + targetCode + "&op=translate&text=" + encodeURIComponent(query);
  }

  function normalizedTranslationWordCount(query) {
    const normalized = AynAyn.normalizeText(query);
    if (!normalized) {
      return 0;
    }

    const segments = AynAyn.segmentText(normalized);
    if (segments === null) {
      return normalized.split(" ").length;
    }

    return segments.filter(function (segment) {
      return segment.isword;
    }).length;
  }

  function containsLatinLetter(query) {
    return /\p{Script=Latin}/u.test(AynAyn.normalizeText(query));
  }

  function containsJapaneseOrChineseCharacter(query) {
    return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(AynAyn.normalizeText(query));
  }

  function useGoogleAiTranslation(query, source, target) {
    if (
      (source && source.aiOnly) ||
      (target && target.aiOnly)
    ) {
      return true;
    }
    const wordCount = normalizedTranslationWordCount(query);
    return wordCount > 0 && wordCount <= 3;
  }

  function isEtymologyLookupText(query) {
    const normalized = AynAyn.normalizeText(query);
    if (!normalized || /\s/u.test(normalized)) {
      return false;
    }

    const parts = normalized.split("-");
    return parts.length <= 3 && parts.every(function (part) {
      return part && normalizedTranslationWordCount(part) === 1;
    });
  }

  function russianSourceLanguageGenitive(source) {
    const knownGenitive = RUSSIAN_SOURCE_LANGUAGE_GENITIVES[source.code];
    if (knownGenitive) {
      return knownGenitive;
    }

    let russianLabel = source.label;
    try {
      if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
        russianLabel = new Intl.DisplayNames(["ru"], {
          type: "language"
        }).of(source.code) || russianLabel;
      }
    } catch (error) {
      // Keep the known English label inside a grammatically neutral fallback.
    }
    return "языка «" + russianLabel + "»";
  }

  function localizedSourceLanguageLabel(source, locale) {
    const knownLabel = LOCALIZED_SOURCE_LANGUAGE_LABELS[locale][source.label];
    if (knownLabel) {
      return knownLabel;
    }
    try {
      if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
        return new Intl.DisplayNames([locale], { type: "language" }).of(source.code) || source.label;
      }
    } catch (error) {
      // Retain the descriptor label if a language code is not supported.
    }
    return source.label;
  }

  function buildGoogleAiTranslationPrompt(query, source, target, includeEtymology) {
    const normalizedQuery = AynAyn.normalizeText(query);
    const omitQuotes = source.quoteQuery === false ||
      (target.code === "he" &&
        containsJapaneseOrChineseCharacter(normalizedQuery));
    const formattedQuery = omitQuotes
      ? normalizedQuery
      : JSON.stringify(normalizedQuery);
    const usesEtymology = includeEtymology && isEtymologyLookupText(normalizedQuery);
    if (target.code === "ru") {
      const russianSourceClause = source.code === "auto"
        ? ""
        : " с " + russianSourceLanguageGenitive(source);
      let russianQuery = formattedQuery;
      if (usesEtymology) {
        russianQuery = /\p{Script=Cyrillic}/u.test(normalizedQuery) ||
          containsJapaneseOrChineseCharacter(normalizedQuery)
          ? JSON.stringify(normalizedQuery)
          : normalizedQuery;
      }
      return "Перевод" + russianSourceClause + " " + russianQuery +
        (usesEtymology ? " со словарём и этимологией" :
          " на русский с расширенным словарём, ответь по-русски");
    }
    if (target.code === "he") {
      const hebrewSourceClause = source.code === "auto"
        ? "" : " מ" + localizedSourceLanguageLabel(source, "he");
      return "תרגם " + formattedQuery + hebrewSourceClause +
        " לעברית עם מילון מורחב" + (usesEtymology ? " ואטימולוגיה" : "") +
        ", והשב בעברית";
    }
    if (target.code === "ar") {
      const arabicSourceClause = source.code === "auto"
        ? "" : " من " + localizedSourceLanguageLabel(source, "ar");
      return "اكتب المقدمة والترجمة والشرح المعجمي بالكامل باللغة العربية. ترجم " + formattedQuery + arabicSourceClause +
        " إلى العربية مع قاموس موسع" + (usesEtymology ? " وشرح أصل الكلمة" : "") +
        "، واكتب الإجابة والشرح بالكامل باللغة العربية";
    }
    const sourceClause = source.code === "auto"
      ? ""
      : " from " + source.label;
    if (usesEtymology) {
      return "translate " + formattedQuery + sourceClause +
        " to " + target.label +
        " with extended dictionary and etymology, reply in " + target.label;
    }
    return "translate " + formattedQuery + sourceClause +
      " to " + target.label +
      " with extended dictionary, reply in " + target.label;
  }

  function buildGoogleAiTranslationUrl(query, source, target, includeEtymology, forceAiMode) {
    const usesEtymology = Boolean(includeEtymology) && isEtymologyLookupText(query);
    const aiModeFallback = Boolean(source.aiModeFallback || target.aiModeFallback);
    const parameters = forceAiMode || (usesEtymology && !aiModeFallback)
      ? "?udm=50&q=" : "?q=";
    return "https://www.google.com/search" + parameters + encodeURIComponent(
      buildGoogleAiTranslationPrompt(query, source, target, usesEtymology)
    ) + "#aynayn-gaitr";
  }

  function buildGoogleAiTranslationProbe(source, target, includeEtymology, forceAiMode) {
    const probe = {
      type: "direct-frame",
      requiresLayout: true,
      requestFactory: function (query) {
        return {
          url: buildGoogleAiTranslationUrl(query, source, target, includeEtymology, forceAiMode)
        };
      },
      presenceRule: {
        foundSelector: 'div[data-subtree="aimc"][data-aynayn-ai-overview-ready="true"]',
        notFoundSelector: 'div[data-subtree="aimc"][data-aynayn-ai-overview-unavailable="true"]',
        waitMs: 10000
      }
    };
    if (source.aiModeFallback || target.aiModeFallback) {
      probe.timeoutMs = 35000;
      probe.presenceRule.waitMs = 15000;
      if (!forceAiMode) probe.presenceRule.notFoundOnTimeout = true;
    }
    return probe;
  }

  function dedupeTranslationSources(sources) {
    const seen = new Set();
    const result = [];

    for (const source of sources || []) {
      if (!source || !source.code || !source.query) {
        continue;
      }
      const key = source.code + "|" + AynAyn.normalizeText(source.query);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      result.push(source);
    }

    return result;
  }

  function sourceLanguageLabel(code) {
    if (code === "auto") {
      return "Auto";
    }
    const configured = WESTERN_SOURCE_TARGETS
      .concat(TRANSLATION_TARGETS)
      .find(function (source) {
        return source.code === code;
      });
    if (code === "fa") {
      return "Persian";
    }
    if (code === "la") {
      return "Latin";
    }
    if (configured) {
      return configured.label;
    }
    const googleLabel = GOOGLE_LANGUAGE_LABEL_FALLBACKS[code];
    if (googleLabel) {
      return googleLabel;
    }
    try {
      if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
        const displayName = new Intl.DisplayNames(["en"], {
          type: "language"
        }).of(code);
        if (displayName && displayName !== code) {
          return displayName;
        }
      }
    } catch (error) {
      // Fall back to the legacy code label for malformed or unsupported codes.
    }
    return code.charAt(0).toUpperCase() + code.slice(1);
  }

  function translationSourcesFor(model, preferences, primaryQuery) {
    const sources = [];

    switch (model.script) {
      case "arab": {
        if (preferences.translatePersian) {
          sources.push({
            code: "fa",
            label: "Persian",
            query: primaryQuery,
            forcedSourceCode: "fa"
          });
        }
        if (preferences.translateFromArabic) {
          sources.push({
            code: "ar",
            label: "Arabic",
            query: primaryQuery,
            forcedSourceCode: "ar"
          });
        }
        sources.push({ code: "auto", label: "Auto", query: primaryQuery });
        break;
      }
      case "heb":
        if (preferences.translateFromYiddish) {
          sources.push({
            code: "yi",
            label: "Yiddish",
            query: primaryQuery,
            forcedSourceCode: "yi"
          });
        }
        sources.push({ code: "he", label: "Hebrew", query: primaryQuery });
        break;
      case "syr":
        sources.push({
          code: "auto",
          label: "Auto",
          query: AynAyn.normalizeText(model.input),
          autoDetectSource: true,
          aiOnly: true,
          aiModeFallback: true
        });
        break;
      case "phoen":
        if (preferences.translatePhoenicianAsHebrew) {
          sources.push({ code: "he", label: "Hebrew", query: primaryQuery });
        }
        break;
      case "geez":
        sources.push({ code: "am", label: "Amharic", query: primaryQuery });
        break;
      case "rus":
        sources.push({ code: "auto", label: "Auto", query: primaryQuery });
        break;
      case "west": {
        const forcedSources = WESTERN_SOURCE_TARGETS
          .filter(function (source) {
            return preferences[source.pref];
          });
        const forcedCodes = forcedSources.map(function (source) {
          return source.code;
        });
        const sourceCodes = providerUtils.providerSourceLanguageCodesFor(
          model,
          null,
          forcedCodes
        );
        for (const sourceCode of sourceCodes) {
          sources.push({
            code: sourceCode,
            label: sourceLanguageLabel(sourceCode),
            query: primaryQuery,
            forcedSourceCode: forcedCodes.includes(sourceCode)
              ? sourceCode
              : ""
          });
        }
        if (forcedCodes.length && !sourceCodes.includes("auto")) {
          sources.push({ code: "auto", label: "Auto", query: primaryQuery });
        }
        break;
      }
      default:
        sources.push({ code: "auto", label: "Auto", query: primaryQuery });
        break;
    }

    if (
      preferences.translateFromJapanese &&
      containsJapaneseOrChineseCharacter(primaryQuery)
    ) {
      sources.push({
        code: "ja",
        label: "Japanese",
        query: primaryQuery,
        forcedSourceCode: "ja"
      });
    }

    return dedupeTranslationSources(sources).map(function (source) {
      return Object.assign({}, source, {
        quoteQuery: model.script === "west" || containsLatinLetter(source.query) ||
          containsJapaneseOrChineseCharacter(source.query)
      });
    });
  }

  function googleTranslationSource(model, source) {
    if (source.code !== "auto" || source.autoDetectSource) {
      return source;
    }
    const detectedCodes = Array.isArray(model.sourceLanguageCodes)
      ? model.sourceLanguageCodes
      : [];
    const contextCodes = model.contextLanguageInfo &&
      model.contextLanguageInfo.script === model.script &&
      Array.isArray(model.contextLanguageInfo.sourceLanguageCodes)
      ? model.contextLanguageInfo.sourceLanguageCodes
      : [];
    const detectedCode = detectedCodes.find(function (code) {
      return code && code !== "auto";
    }) || (
      model.sourceLanguageCode && model.sourceLanguageCode !== "auto"
        ? model.sourceLanguageCode
        : ""
    ) || contextCodes.find(function (code) {
      return code && code !== "auto";
    });
    const rejectsRussianDetection =
      detectedCode === "ru" &&
      providerUtils.isNotRussianCyrillicModel(model);
    const rejectsArabicDetection =
      detectedCode === "ar" &&
      providerUtils.isNotArabicScriptModel(model);
    if (!detectedCode || rejectsRussianDetection || rejectsArabicDetection) {
      return source;
    }
    return Object.assign({}, source, {
      code: detectedCode,
      label: sourceLanguageLabel(detectedCode)
    });
  }

  function buildSearchLinks(
    model,
    preferences,
    primaryQuery,
    queryCandidates,
    frameSandbox
  ) {
    const links = [];

    if (preferences.google_search) {
      links.push(
        buildGoogleSearchLink(
          "Google Search",
          model.input,
          [model.input],
          frameSandbox
        )
      );
    }

    if (
      preferences.google_search_transliteration &&
      model.transliteration !== model.input
    ) {
      links.push(
        buildGoogleSearchLink(
          "Google Search (transliteration)",
          model.transliteration,
          [model.transliteration],
          frameSandbox
        )
      );
    }

    if (preferences.google_books) {
      links.push(
        buildDirectSearchLink({
          title: "Google Books",
          note: primaryQuery,
          url: buildGoogleBooksUrl(primaryQuery),
          frameSandbox: frameSandbox,
          requiresFrameHeaderSupport: true,
          probe: {
            type: "google-books",
            queries: queryCandidates,
            presenceRule: {
              notFoundString: [
                "No standard web pages containing all your search terms were found.",
                "did not match any documents.",
                "No results found for",
                "did not match any book results."
              ]
            }
          }
        })
      );
    }

    return links;
  }

  function translationTargetIsEnabled(model, preferences, target, source, includeEtymology) {
    if (!preferences[target.id] && !(target.code === "en" && includeEtymology)) {
      return false;
    }
    if (target.code === "ar" && model.script === "arab") {
      return source.forcedSourceCode
        ? source.forcedSourceCode !== "ar"
        : providerUtils.isNotArabicScriptModel(model);
    }
    if (target.code !== "ru" || model.script !== "rus") {
      return true;
    }

    return Boolean(preferences[forceTranslateCyrillicToRussian]) ||
      providerUtils.isNotRussianCyrillicModel(model);
  }

  function buildGoogleTranslationLink(query, requestSourceCode, forcedSourceCode, target) {
    return {
      verification: googleVerification({ foundSelector: "span.ryNqvb", waitMs: 15000 }),
      title: "Google " + sourceLanguageLabel(requestSourceCode) + ">" + target.label,
      note: query,
      url: buildTranslateUrl(query, requestSourceCode, target.code),
      embedDirect: true,
      frameSandbox: GOOGLE_VERIFICATION_FRAME_SANDBOX,
      requiresFrameHeaderSupport: true,
      translationSourceCode: requestSourceCode,
      translationTargetCode: target.code,
      scrollRule: { toSelector: "span.ryNqvb", scrollNested: true, targetTopMargin: 90, targetTextRequired: true, targetTextStableMs: 1000, targetWaitMs: 15000 },
      probe: {
        type: "direct-frame",
        requiresLayout: true,
        queries: [query],
        requestFactory: function (candidate) {
          return { url: buildTranslateUrl(candidate, requestSourceCode, target.code) };
        },
        sourceCode: requestSourceCode,
        forcedSourceCode: forcedSourceCode || "",
        targetCode: target.code,
        presenceRule: {
          foundSelector: "span.ryNqvb",
          notFoundString: [
            "We are not yet able to translate from"
          ],
          waitMs: 15000
        }
      }
    };
  }

  function buildTranslationLinks(
    model,
    preferences,
    primaryQuery,
    frameSandbox
  ) {
    if (!preferences.google_translate) {
      return [];
    }

    const etymologyTarget = preferences.googleAiEtymology === true
      ? AynAyn.LOOKUP_TARGET_LANGUAGES.find(language => language.code === preferences.primaryLookupLanguage)
      : undefined;
    const extraEtymologyTarget = etymologyTarget && !TRANSLATION_TARGETS.includes(etymologyTarget);
    const targets = extraEtymologyTarget ? [...TRANSLATION_TARGETS, etymologyTarget] : TRANSLATION_TARGETS;

    const links = [];
    const browserDetection = model.browserLanguageDetection;
    const detectedYiddishSourceCode = model.script === "heb" &&
      browserDetection && browserDetection.isReliable === true &&
      providerUtils.sourceLanguageCodeFor(browserDetection) === "yi"
      ? "yi" : "";

    for (const source of translationSourcesFor(
      model,
      preferences,
      primaryQuery
    )) {
      const detectedSource = detectedYiddishSourceCode && !source.forcedSourceCode
        ? { code: "yi", label: "Yiddish" }
        : googleTranslationSource(model, source);
      // Detection filters same-language targets. Only an explicitly forced
      // source belongs in a Google AI prompt or AI service label.
      const effectiveSource = source.forcedSourceCode
        ? source
        : Object.assign({}, source, { code: "auto", label: "Auto" });
      const requestSourceCode = source.forcedSourceCode ||
        detectedYiddishSourceCode ||
        (model.script === "phoen" ? source.code : "auto");
      const wantsEtymology = Boolean(etymologyTarget) && isEtymologyLookupText(source.query);
      for (const target of targets) {
        const includeEtymology = wantsEtymology && target === etymologyTarget;
        const etymologyOnly = extraEtymologyTarget && target === etymologyTarget;
        if (
          (etymologyOnly && !includeEtymology) ||
          !translationTargetIsEnabled(model, preferences, target, source, includeEtymology) ||
          target.code === detectedSource.code
        ) {
          continue;
        }

        const useAi = useGoogleAiTranslation(
          source.query,
          effectiveSource,
          target
        );

        if (useAi || includeEtymology) {
          links.push(
            buildDirectSearchLink({
              title: "Google AI trans " + effectiveSource.label + ">" + target.label,
              note: source.query,
              url: buildGoogleAiTranslationUrl(
                source.query,
                effectiveSource,
                target,
                includeEtymology
              ),
              browserTabActions: includeEtymology
                ? []
                : [buildGoogleAiModeBrowserTabAction()],
              frameSandbox: frameSandbox,
              frameOptions: {
                expandedGoogleAiSearch: Boolean(preferences.expandedGoogleAiSearch),
                removeUrlParameters: ["csuir"]
              },
              googleAiTranslation: true,
              notFoundFallbackService: !etymologyOnly && preferences[target.id]
                ? buildGoogleTranslationLink(source.query, requestSourceCode, source.forcedSourceCode, target)
                : undefined,
              requiresFrameHeaderSupport: true,
              translationSourceCode: effectiveSource.code,
              translationTargetCode: target.code,
              scrollRule: {
                toSelector: 'div[data-subtree="aimc"][data-aynayn-ai-overview-ready="true"]',
                targetRetryIntervalMs: 100,
                targetTopMargin: 90,
                targetTextRequired: true,
                targetWaitMs: 30000
              },
              probe: buildGoogleAiTranslationProbe(
                effectiveSource,
                target,
                includeEtymology
              )
            })
          );
          if (effectiveSource.aiModeFallback || target.aiModeFallback) {
            const link = links[links.length - 1];
            link.frameOptions = Object.assign({}, link.frameOptions, { aiModeFallback: true });
            const aiModeProbe = buildGoogleAiTranslationProbe(
              effectiveSource, target, includeEtymology, true
            );
            link.notFoundFallbackService = Object.assign({}, link, {
              verification: googleVerification(aiModeProbe.presenceRule),
              url: buildGoogleAiTranslationUrl(
                source.query, effectiveSource, target, includeEtymology, true
              ),
              googleAiMode: true,
              notFoundFallbackService: undefined,
              scrollRule: Object.assign({}, link.scrollRule, { scrollNested: true }),
              probe: aiModeProbe
            });
          }
          continue;
        }

        links.push(buildGoogleTranslationLink(
          source.query,
          requestSourceCode,
          source.forcedSourceCode,
          target
        ));
      }
    }

    // Detected and forced sources can produce the same AI prompt. Multiple
    // detected languages can also produce the same automatic Translate URL.
    return links.filter(function (link, index) {
      return links.findIndex(function (candidate) {
        return candidate.url === link.url;
      }) === index;
    });
  }

  function googleVerification(presenceRule) {
    return {
      group: "google",
      label: "Google",
      origins: ["https://www.google.com", "https://translate.google.com"],
      frameSandbox: GOOGLE_VERIFICATION_FRAME_SANDBOX,
      challenge: {
        urlPrefixes: ["https://www.google.com/sorry/"],
        selector: 'form[action*="/sorry/"] .g-recaptcha, form[action*="/sorry/"] iframe[src*="/recaptcha/"]'
      },
      presenceRule: presenceRule || { foundSelector: "#search" }
    };
  }

  async function probeGoogleLike(service, buildUrl, notFoundTexts) {
    const queries = service.probe && service.probe.queries
      ? service.probe.queries
      : [service.note];
    const presenceRule = service.probe && service.probe.presenceRule
      ? service.probe.presenceRule
      : notFoundTexts;
    let hadResponse = false;

    for (const query of queries) {
      const url = buildUrl(query);

      try {
        const text = await providerNetwork.fetchWithTimeout(url, "text", service.verification);
        hadResponse = true;

        if (providerNetwork.responseMatchesLegacyRule(text, presenceRule)) {
          return providerNetwork.buildProbeSuccess(service, url, query);
        }
      } catch (error) {
        if (providerNetwork.accessFailure(error)) return providerNetwork.accessFailure(error);
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (hadResponse) {
      return providerNetwork.buildProbeFailure("not_found");
    }

    return providerNetwork.buildProbeFailure("probe_failed");
  }

  async function probeGoogleTranslate(service) {
    const probe = service.probe || {};
    const query = (probe.queries && probe.queries[0]) || service.note || "";
    const sourceCode = probe.sourceCode || "auto";
    const url = buildTranslateUrl(
      query,
      sourceCode,
      probe.targetCode || "en"
    );

    try {
      const text = await providerNetwork.fetchWithTimeout(url, "text", service.verification);
      if (!providerNetwork.responseMatchesLegacyRule(text, probe.presenceRule)) {
        return providerNetwork.buildProbeFailure("not_found");
      }
      return providerNetwork.buildProbeSuccess(service, url, query);
    } catch (error) {
      if (providerNetwork.accessFailure(error)) return providerNetwork.accessFailure(error);
      return providerNetwork.buildProbeFailure("probe_failed");
    }
  }

  function handlesProbeType(type) {
    return type === "google-books" ||
      type === "google-translate";
  }

  async function resolveService(service) {
    const type = service && service.probe ? service.probe.type : "";

    if (type === "google-books") {
      return probeGoogleLike(service, buildGoogleBooksUrl, {
        notFoundString: [
          "No standard web pages containing all your search terms were found.",
          "did not match any documents.",
          "No results found for",
          "did not match any book results."
        ]
      });
    }
    if (type === "google-translate") {
      return probeGoogleTranslate(service);
    }

    throw new Error("Unsupported Google probe type: " + type);
  }

export {
  buildSearchLinks, buildTranslationLinks, frameHeaderSupportRules,
  handlesProbeType, resolveService
};
