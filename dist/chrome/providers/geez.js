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

  const ABYSSINICA_BASE_URL = "https://dictionary.abyssinica.com/";
  const ABYSSINICA_ROUTE_BY_SOURCE = {
    de: "de/",
    fr: "fr/",
    gez: "ge/",
    it: "it/"
  };
  const ABYSSINICA_WESTERN_SOURCE_CODES = ["de", "en", "fr", "it"];

  function buildPublicUrl(query, sourceLanguage) {
    const prefix = ABYSSINICA_ROUTE_BY_SOURCE[sourceLanguage] || "";
    const path = AynAyn.normalizeText(query).replace(/\s+/g, "-");
    return ABYSSINICA_BASE_URL + prefix + encodeURIComponent(path);
  }

  function buildDirectLink(query, queries, title, sourceLanguage, frameSandbox) {
    return {
      dictionaryOnly: true,
      title: title,
      note: query,
      url: buildPublicUrl(query, sourceLanguage),
      embedDirect: true,
      frameSandbox: frameSandbox,
      scrollRule: { toTagName: "h1" },
      requiresFrameHeaderSupport: false,
      probe: {
        type: "direct-frame",
        queries: queries,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPublicUrl(candidate, sourceLanguage)
          };
        },
        presenceRule: {
          foundSelector:
            "#definitionsContainer" +
            '[data-aynayn-abyssinica-presence="found"]',
          notFoundSelector:
            "#definitionsContainer" +
            '[data-aynayn-abyssinica-presence="not-found"]',
          notFoundString:
            "ቀጥታ ትርጉም አልተገኘም።",
          waitMs: 10000
        }
      }
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    const query = AynAyn.normalizeText(model.input);
    if (!query) {
      return [];
    }

    if (model.script === "geez") {
      const queries = providerUtils.wordLookupQueries(model, query, "geez");
      const links = [
        buildDirectLink(
          query,
          queries,
          "Abyssinica(am)",
          "am",
          frameSandbox
        )
      ];

      if (preferences.translateFromGeez) {
        links.push(
          buildDirectLink(
            query,
            queries,
            "Abyssinica(gez)",
            "gez",
            frameSandbox
          )
        );
      }

      return links;
    }

    if (
      model.script !== "west" ||
      !preferences.translateToAmharic
    ) {
      return [];
    }

    const forcedCodes = preferences.translateFromEnglish ? ["en"] : [];
    const sourceLanguageCodes =
      providerUtils.providerSourceLanguageCodesFor(
        model,
        ABYSSINICA_WESTERN_SOURCE_CODES,
        forcedCodes
      );

    const queries = providerUtils.wordLookupQueries(model, query, "west");
    return sourceLanguageCodes.map(function (sourceLanguageCode) {
      return buildDirectLink(
        query,
        queries,
        "Abyssinica(" + sourceLanguageCode + ">)",
        sourceLanguageCode,
        frameSandbox
      );
    });
  }

export { buildLinks };
