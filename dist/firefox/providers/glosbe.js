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

  const translateToRussian = "russianDicts";
  const TARGETS = [
    { pref: "translateToAmharic", code: "am" },
    { pref: "translateToAramaic", code: "arc" },
    { pref: "translateToArabic", code: "ar" },
    { pref: "translateToEnglish", code: "en" },
    { pref: "translateToHebrew", code: "he" },
    { pref: "translateToJapanese", code: "ja" },
    { pref: "translateToMaltese", code: "mt" },
    { pref: "translateToSpanish", code: "es" },
    { pref: "translateToPortuguese", code: "pt" },
    { pref: "translateToPolish", code: "pl" },
    { pref: translateToRussian, code: "ru" },
    { pref: "translateToYiddish", code: "yi" }
  ];
  const WESTERN_SOURCES = [
    { pref: "translateFromEnglish", code: "en" },
    { pref: "translateFromLatin", code: "la" },
    { pref: "translateFromYiddish", code: "yi" },
    { pref: "translateFromSpanish", code: "es" },
    { pref: "translateFromLadino", code: "lad" },
    { pref: "translateFromMaltese", code: "mt" },
    { pref: "translateFromPolish", code: "pl" },
    { pref: "translateFromPortuguese", code: "pt" },
    { pref: "turkish", code: "tr" }
  ];
  const GLOSBE_FRAME_HEADER_SUPPORT = {
    id: "glosbe_frame_headers",
    regexFilter:
      "^https://glosbe\\.com/[a-z0-9-]+/[a-z0-9-]+/.*",
    requestFilter: "https://glosbe.com/*"
  };

  function frameHeaderSupportRules() {
    return [{
      id: GLOSBE_FRAME_HEADER_SUPPORT.id,
      regexFilter: GLOSBE_FRAME_HEADER_SUPPORT.regexFilter,
      requestFilter: GLOSBE_FRAME_HEADER_SUPPORT.requestFilter
    }];
  }

  function buildPublicUrl(query, sourceCode, targetCode) {
    return "https://glosbe.com/" + sourceCode + "/" + targetCode + "/" +
      encodeURIComponent(query);
  }

  function sourceLanguageCodesFor(model, preferences) {
    if (model.devanagariDictionaryQueries) {
      return ["hi", "sa"];
    }
    const result = [];

    function add(code) {
      const normalizedCode = String(code || "").trim().toLowerCase();
      if (
        !normalizedCode ||
        normalizedCode === "auto" ||
        result.includes(normalizedCode)
      ) {
        return;
      }
      result.push(normalizedCode);
    }

    switch (model.script) {
      case "west": {
        const forcedCodes = WESTERN_SOURCES
          .filter(function (source) {
            return preferences[source.pref];
          })
          .map(function (source) {
            return source.code;
          });
        const selectedCodes = providerUtils.providerSourceLanguageCodesFor(
          model,
          null,
          forcedCodes
        );
        for (const code of selectedCodes) {
          add(code);
        }
        break;
      }
      case "heb":
        add("he");
        if (preferences.translateFromYiddish) {
          add("yi");
        }
        break;
      case "arab":
        if (preferences.translateFromArabic || !providerUtils.isNotArabicScriptModel(model)) {
          add("ar");
        }
        if (preferences.translatePersian) {
          add("fa");
        }
        break;
      case "rus":
        for (const code of
          providerUtils.unreliableNonRussianCyrillicSourceLanguageCodesFor(
            model,
            null
          )) {
          add(code);
        }
        if (!providerUtils.isNotRussianCyrillicModel(model)) {
          add("ru");
        }
        break;
      case "geez":
        add("am");
        if (preferences.translateFromGeez) {
          add("gez");
        }
        break;
      case "syr":
        add("syr");
        break;
      case "phoen":
        add("phn");
        break;
      case "impar":
        add("arc");
        break;
      case "other":
        for (const code of providerUtils.providerSourceLanguageCodesFor(
          model,
          ["el"],
          []
        )) {
          add(code);
        }
        break;
    }

    return result;
  }

  function lookupQueriesForSource(model, query, sourceCode) {
    if (model.devanagariDictionaryQueries) {
      return model.devanagariDictionaryQueries[sourceCode];
    }
    const lookupScripts = {
      am: "geez",
      ar: "arab",
      arc: "impar",
      fa: "arab",
      gez: "geez",
      he: "heb",
      phn: "phoen",
      ru: "rus",
      syr: "syr",
      yi: "heb"
    };
    return providerUtils.wordLookupQueries(
      model,
      query,
      lookupScripts[sourceCode] || model.script
    );
  }

  function buildLink(query, queries, sourceCode, targetCode, frameSandbox) {
    return {
      title: "Glosbe(" + sourceCode + ">" + targetCode + ")",
      note: query,
      url: buildPublicUrl(query, sourceCode, targetCode),
      embedDirect: true,
      frameSandbox: frameSandbox,
      requiresFrameHeaderSupport: true,
      scrollRule: { toElementId: "dictionary-content" },
      probe: {
        type: "direct-frame",
        queries: queries,
        sequentialQueries: sourceCode === "hi" || sourceCode === "sa",
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPublicUrl(candidate, sourceCode, targetCode)
          };
        },
        presenceRule: {
          foundSelector: '[id^="translation__"]',
          notFoundString: "Currently, we have no translations for",
          waitMs: 10000
        }
      }
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    if (!preferences.glosbe) {
      return [];
    }

    const query = AynAyn.normalizeText(model.input);
    if (!query) {
      return [];
    }

    const links = [];
    for (const sourceCode of sourceLanguageCodesFor(model, preferences)) {
      const queries = lookupQueriesForSource(model, query, sourceCode);
      for (const target of TARGETS) {
        if (!preferences[target.pref] || target.code === sourceCode) {
          continue;
        }
        links.push(buildLink(
          query,
          queries,
          sourceCode,
          target.code,
          frameSandbox
        ));
      }
    }

    return links;
  }

export { buildLinks, frameHeaderSupportRules };
