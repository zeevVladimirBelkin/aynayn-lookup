/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import * as providerUtils from "./provider-utils.js";
import * as providerNetwork from "./provider-network.js";

  const translateToRussian = "russianDicts";
  const ACADEMIC_TARGETS = [
    { pref: "translateToEnglish", code: "en" },
    { pref: translateToRussian, code: "ru" },
    { pref: "translateToHebrew", code: "he" },
    { pref: "translateToArabic", code: "ar" },
    { pref: "translateToAmharic", code: "am" },
    { pref: "translateToJapanese", code: "ja" },
    { pref: "translateToSpanish", code: "es" },
    { pref: "translateToPortuguese", code: "pt" },
    { pref: "translateToPolish", code: "pl" },
    { pref: "translateToMaltese", code: "mt" }
  ];
  const ACADEMIC_TARGETS_BY_SOURCE = {
    en: ["ar", "he", "es", "mt", "pl", "pt", "ru", "ja"],
    la: ["en", "ru"],
    ru: ["en", "ar", "he", "es", "pl", "pt", "ja"],
    ar: ["en", "pl", "ru"],
    yi: ["en", "ru"],
    es: ["en", "ru"],
    ld: ["es"],
    mt: [],
    fa: ["pl", "ru"],
    pl: ["en", "he", "ru"],
    pt: ["en", "es", "ru"],
    tr: ["en", "ar", "pl", "ru"],
    he: ["en", "ru"]
  };
  const ACADEMIC_WESTERN_SOURCES = [
    { pref: "translateFromEnglish", code: "en" },
    { pref: "translateFromLatin", code: "la" },
    { pref: "translateFromYiddish", code: "yi" },
    { pref: "translateFromSpanish", code: "es" },
    { pref: "translateFromLadino", code: "ld" },
    { pref: "translateFromMaltese", code: "mt" },
    { pref: "translateFromPolish", code: "pl" },
    { pref: "translateFromPortuguese", code: "pt" },
    { pref: "turkish", code: "tr" }
  ];

  function buildAcademicRequest(query, srcLang, dstLang) {
    return {
      method: "GET",
      url: "https://translate.academic.ru/" + encodeURIComponent(query) +
        "/" + srcLang + "/" + dstLang + "/"
    };
  }

  function addAcademicSource(sources, code, queries, fallback) {
    if (sources.some(function (source) { return source.code === code; })) {
      return;
    }

    const normalizedQueries = providerUtils.ensureQueries(queries, fallback);
    if (normalizedQueries.length) {
      sources.push({ code: code, queries: normalizedQueries });
    }
  }

  function academicSourcesFor(model, preferences, legacy, ordinaryQueries) {
    const sources = [];

    if (model.script === "west") {
      const westernQueries = providerUtils.wordLookupQueries(model, model.input, "west");
      const forcedCodes = ACADEMIC_WESTERN_SOURCES
        .filter(function (source) {
          return preferences[source.pref];
        })
        .map(function (source) {
          return source.code;
        });
      const sourceCodes = providerUtils.providerSourceLanguageCodesFor(
        model,
        Object.keys(ACADEMIC_TARGETS_BY_SOURCE),
        forcedCodes
      );
      for (const sourceCode of sourceCodes) {
        addAcademicSource(
          sources,
          sourceCode,
          westernQueries,
          model.input
        );
      }
    } else if (model.script === "rus") {
      const russianQueries = providerUtils.wordLookupQueries(model, model.input, "rus");
      for (const sourceCode of
        providerUtils.unreliableNonRussianCyrillicSourceLanguageCodesFor(
          model,
          Object.keys(ACADEMIC_TARGETS_BY_SOURCE)
        )) {
        addAcademicSource(sources, sourceCode, russianQueries, model.input);
      }
      if (!providerUtils.isNotRussianCyrillicModel(model)) {
        addAcademicSource(sources, "ru", russianQueries, model.input);
      }
    } else if (model.script === "arab") {
      const arabicQueries = providerUtils.wordLookupQueries(model, model.input, "arab");
      addAcademicSource(sources, "ar", arabicQueries, model.input);
      if (preferences.translatePersian) {
        addAcademicSource(sources, "fa", arabicQueries, model.input);
      }
    } else if (model.script === "heb") {
      const hebrewQueries = providerUtils.wordLookupQueries(model, model.input, "heb");
      addAcademicSource(sources, "he", hebrewQueries, model.input);
      if (preferences.translateFromYiddish) {
        addAcademicSource(sources, "yi", hebrewQueries, model.input);
      }
    } else if (
      ((model.script === "syr" || model.script === "impar") &&
        preferences.translateSyriacAsHebrew) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew)
    ) {
      const hebrewQueries = providerUtils.wordLookupQueries(
        model,
        model.transliteration || model.input,
        "heb"
      );
      addAcademicSource(sources, "he", hebrewQueries, null);
    }

    return sources;
  }

  function buildLinks(model, preferences, legacy, ordinaryQueries) {
    if (!preferences.academic) {
      return [];
    }

    const links = [];
    for (const source of academicSourcesFor(
      model,
      preferences,
      legacy,
      ordinaryQueries
    )) {
      const supportedTargets = ACADEMIC_TARGETS_BY_SOURCE[source.code] || [];
      for (const target of ACADEMIC_TARGETS) {
        if (!preferences[target.pref] || !supportedTargets.includes(target.code)) {
          continue;
        }

        links.push(
          providerNetwork.buildLegacyRequestLink({
            title: "Academic(" + source.code + ">" + target.code + ")",
            primaryQuery: source.queries[0],
            queries: source.queries,
            requestFactory: function (candidate) {
              return buildAcademicRequest(candidate, source.code, target.code);
            },
            presenceRule: { notFoundString: "Ничего не найдено." },
            scrollRule: { toElementId: "article" }
          })
        );
      }
    }

    return links;
  }

export { buildLinks };
