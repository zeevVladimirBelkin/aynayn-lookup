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
import * as providerNetwork from "./provider-network.js";
import * as providerUtils from "./provider-utils.js";

  function buildSyriacStudiesUrl(query) {
    return "http://www.assyrianlanguages.org/sureth/words.php?searchbox=" +
      encodeURIComponent(query) + "&option=3";
  }

  function buildNashdidanRequest(query) {
    return {
      method: "GET",
      url: "https://nashdidan.co.il/?s=" + encodeURIComponent(query)
    };
  }

  function buildSurethRequest(query) {
    return {
      body: "syriackey=" + encodeURIComponent(query) +
        "&stdkey=&language=syriac&search=Search",
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "https://www.assyrianlanguages.org/sureth/dosearch.php"
    };
  }

  function buildSyriacDictionaryUrl(query, languageCode) {
    return "https://www.syriacdictionary.net/index.cgi?langsel=" +
      languageCode + "&word=" + encodeURIComponent(query);
  }

  function buildLegacySurethQueries(model, preferences, legacy) {
    const filteredInput = legacy.filterOutOpts(model.input);
    const directSyriacInput = legacy.anySyr(model.input);
    const surethInput = directSyriacInput ? model.input
      : preferences.translateHebrewAsSyriac ? legacy.heb2syr(filteredInput) : filteredInput;

    if (!legacy.anySyr(surethInput)) {
      return [];
    }

    const queries = providerUtils.wordLookupQueries(model, surethInput, "syr");
    if (providerUtils.wordCount(surethInput) !== 1) return queries;

    const hebrewBase = directSyriacInput
      ? legacy.filterOutOpts(
          legacy.transliterate(
            model.input,
            Object.assign({}, preferences, {
              replaceShadda: false,
              suppressComments: true
            })
          )
        )
      : filteredInput;
    const hebrewStems = legacy.hebStemming({
      word: hebrewBase,
      filteredOnly: true,
      hasSpaces: false,
      tillShinDalethOnly: false,
      aramaicAlef: true
    });

    return providerUtils.ensureQueries(
      queries.concat(legacy.heb2syr_dup(hebrewStems)),
      surethInput
    );
  }

  function buildSyriacDictionaryLink(
    title,
    languageCode,
    queries,
    frameSandbox
  ) {
    return providerNetwork.buildLegacyRequestLink({
      title: title,
      dictionaryOnly: true,
      primaryQuery: queries[0],
      queries: queries,
      requestFactory: function (candidate) {
        return {
          method: "GET",
          url: buildSyriacDictionaryUrl(candidate, languageCode)
        };
      },
      embedDirect: true,
      frameSandbox: frameSandbox,
      probeInFrame: true,
      requiresFrameHeaderSupport: false,
      scrollRule: { toSelector: "#recordContainer" },
      presenceRule: {
        foundSelector: ".wordsfound",
        notFoundString: "Sorry no match found.",
        waitMs: 10000
      }
    });
  }

  function buildSyriacDictionaryLinks(
    model,
    preferences,
    legacy,
    queryCandidates,
    frameSandbox
  ) {
    const links = [];
    const syriacQueries = buildLegacySurethQueries(
      model,
      preferences,
      legacy
    );

    if (syriacQueries.length) {
      if (preferences.translateToEnglish) {
        links.push(
          buildSyriacDictionaryLink(
            "SyriacDictionary(syr>en)",
            "en",
            syriacQueries,
            frameSandbox
          )
        );
      }
      if (preferences.translateToArabic) {
        links.push(
          buildSyriacDictionaryLink(
            "SyriacDictionary(syr>ar)",
            "ar",
            syriacQueries,
            frameSandbox
          )
        );
      }
      return links;
    }

    if (!preferences.translateToAramaic) {
      return links;
    }

    if (model.script === "arab" && preferences.translateFromArabic) {
      const arabicQueries = providerUtils.wordLookupQueries(
        model,
        model.input,
        "arab"
      );
      links.push(
        buildSyriacDictionaryLink(
          "SyriacDictionary(ar>syr)",
          "ar",
          arabicQueries,
          frameSandbox
        )
      );
      return links;
    }

    if (model.script === "west") {
      const englishQuery = AynAyn.normalizeText(model.input);
      const englishQueries = providerUtils.wordLookupQueries(
        model,
        englishQuery,
        "west"
      );
      links.push(
        buildSyriacDictionaryLink(
          "SyriacDictionary(en>syr)",
          "en",
          englishQueries,
          frameSandbox
        )
      );
    }

    return links;
  }

  function buildClassicSourceLinks(
    model,
    preferences,
    legacy,
    hebrewQueries
  ) {
    const surethQueries = buildLegacySurethQueries(
      model,
      preferences,
      legacy
    );
    if (!surethQueries.length) {
      return [];
    }

    const links = [
      providerNetwork.buildLegacyRequestLink({
        title: "Syr>En,Fr",
        dictionaryOnly: true,
        primaryQuery: surethQueries[0],
        queries: surethQueries,
        requestFactory: buildSurethRequest,
        presenceRule: {
          notFoundString: [
            "not found in dictionary",
            "Erreur SQL"
          ]
        }
      })
    ];

    if (
      preferences.translateSyriacAsHebrew &&
      hebrewQueries &&
      hebrewQueries.length
    ) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Nashdidan",
          dictionaryOnly: true,
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: buildNashdidanRequest,
          presenceRule: {
            notFoundString: [
              "לא נמצא כלום",
              "לא נמצאו תוצאות"
            ]
          },
          scrollRule: { toTagName: "article" }
        })
      );
    }

    return links;
  }

  function buildTranslationLinks(
    model,
    preferences,
    query,
    queryCandidates,
    legacy,
    frameSandbox
  ) {
    const links = buildSyriacDictionaryLinks(
      model,
      preferences,
      legacy,
      queryCandidates,
      frameSandbox
    );

    if (
      !preferences.translateToAramaic &&
      model.script !== "syr" &&
      model.script !== "arab" &&
      !(model.script === "heb" && preferences.translateHebrewAsSyriac) &&
      !(model.script === "phoen" && preferences.translatePhoenicianAsHebrew) &&
      !(
        model.script === "west" &&
        (preferences.translateToArabic || preferences.translateToAramaic)
      )
    ) {
      return links;
    }

    links.push(
      providerNetwork.buildLegacyRequestLink({
        title: "SyriacStudiesDic",
        dictionaryOnly: true,
        primaryQuery: query,
        queries: queryCandidates,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildSyriacStudiesUrl(candidate)
          };
        },
        presenceRule: {
          notFoundString: [
            "to 0 of 0",
            "Too many connections in"
          ]
        },
        scrollRule: { toClassName: "commend_arabic_search" }
      })
    );

    return links;
  }

export { buildClassicSourceLinks, buildTranslationLinks };
