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

  const BASE_URL = "https://dictionary.alsharekh.org/";
  const ARABIC_MARKS =
    /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

  function buildAutocompleteUrl(query) {
    return BASE_URL + "autocomplete?term=" + encodeURIComponent(query);
  }

  function buildWordUrl(headword) {
    return BASE_URL + "word?search=" + encodeURIComponent(headword);
  }

  function normalizeEnglish(value) {
    return AynAyn.normalizeText(value).toLocaleLowerCase("en");
  }

  function normalizeArabic(value) {
    return AynAyn.normalizeText(value)
      .normalize("NFD")
      .replace(ARABIC_MARKS, "")
      .normalize("NFC");
  }

  function arabicQueriesFor(model, query) {
    return providerUtils.wordLookupQueries(model, query, "arab");
  }

  function buildLink(title, sourceCode, queries, frameSandbox) {
    return {
      title: title,
      note: queries[0],
      url: buildWordUrl(queries[0]),
      embedDirect: true,
      frameSandbox: frameSandbox,
      requiresFrameHeaderSupport: false,
      scrollRule: { toSelector: ".custome > ul" },
      probe: {
        type: "qamoos-autocomplete",
        sourceCode: sourceCode,
        queries: queries
      }
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    if (!preferences.qamoos) {
      return [];
    }

    const query = AynAyn.normalizeText(model.input);
    if (!query) {
      return [];
    }

    if (model.script === "arab" && preferences.translateToEnglish) {
      const queries = arabicQueriesFor(model, query);
      return queries.length
        ? [buildLink("Qamoos(ar>en)", "ar", queries, frameSandbox)]
        : [];
    }

    if (model.script === "west" && preferences.translateToArabic) {
      const queries = providerUtils.wordLookupQueries(model, query, "west");
      return [
        buildLink("Qamoos(en>ar)", "en", queries, frameSandbox)
      ];
    }

    return [];
  }

  function findAutocompleteMatch(response, query, sourceCode) {
    const words = response && Array.isArray(response.words)
      ? response.words
      : [];
    const normalizedQuery = sourceCode === "ar"
      ? normalizeArabic(query)
      : normalizeEnglish(query);

    for (const entry of words) {
      if (!entry || typeof entry !== "object") {
        continue;
      }

      const translation = AynAyn.normalizeText(entry.Translation);
      if (!translation) {
        continue;
      }

      const candidate = sourceCode === "ar"
        ? normalizeArabic(entry.Word)
        : normalizeEnglish(entry.Translation);
      if (candidate === normalizedQuery) {
        return {
          translation: translation
        };
      }
    }

    return null;
  }

  function handlesProbeType(type) {
    return type === "qamoos-autocomplete";
  }

  async function resolveService(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const sourceCode = probe.sourceCode || "en";
    let hadResponse = false;

    for (const query of queries) {
      const sourceUrl = buildAutocompleteUrl(query);

      try {
        const response = await providerNetwork.fetchWithTimeout(
          sourceUrl,
          "json"
        );
        hadResponse = true;
        const match = findAutocompleteMatch(response, query, sourceCode);
        if (match) {
          return providerNetwork.buildProbeSuccess(
            service,
            buildWordUrl(match.translation),
            query,
            undefined,
            sourceUrl
          );
        }
      } catch (error) {
        // Continue through bounded variants before classifying the provider.
      }
    }

    return providerNetwork.buildProbeFailure(
      hadResponse ? "not_found" : "probe_failed"
    );
  }

export { buildLinks, handlesProbeType, resolveService };
