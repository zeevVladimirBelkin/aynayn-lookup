/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "../common-module.js";
import * as providerUtils from "./provider-utils.js";
import * as providerNetwork from "./provider-network.js";

  const PUNIC_DICTIONARY_URL =
    "https://pmp1.co.uk/subjects/latin/javascript/" +
    "Vocabulary%20List%20PMP/Punic_sortable_list.html";
  const QUERY_HASH_PREFIX = "#aynayn-phoe=";

  function buildPublicUrl(query) {
    return PUNIC_DICTIONARY_URL + QUERY_HASH_PREFIX +
      encodeURIComponent(query);
  }

  function buildQueries(model, preferences, legacy) {
    const eligible =
      model.script === "phoen" ||
      (
        model.script === "heb" &&
        preferences.translateHebrewAsPhoenician
      ) ||
      (
        model.script === "syr" &&
        preferences.translateSyriacAsHebrew
      );
    if (!eligible) {
      return [];
    }

    const allQueries = AynAyn.uniqueStrings(
      [model.input].concat(model.variants || [])
    );
    const directQueries = providerUtils.filterQueries(
      allQueries,
      providerUtils.hasPhoenician
    );
    const hebrewQueries = providerUtils.filterQueries(
      allQueries,
      function (candidate) {
        return legacy.anyHeb(candidate);
      }
    );
    const convertedQueries = legacy.heb2phoe_dup(hebrewQueries);
    const phoenicianQueries = providerUtils.filterQueries(
      directQueries.concat(convertedQueries),
      providerUtils.hasPhoenician
    );

    return providerUtils.ensureQueries(
      phoenicianQueries,
      legacy.heb2phoe(model.input)
    );
  }

  function buildLinks(model, preferences, legacy, frameSandbox) {
    const queries = buildQueries(model, preferences, legacy);
    if (!queries.length) {
      return [];
    }

    return [
      providerNetwork.buildLegacyRequestLink({
        title: "Phoenician",
        dictionaryOnly: true,
        primaryQuery: queries[0],
        queries: queries,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPublicUrl(candidate)
          };
        },
        probeInFrame: true,
        presenceRule: {
          foundSelector:
            '#dataTable tbody[data-aynayn-phoe-presence="found"]',
          notFoundSelector:
            '#dataTable tbody[data-aynayn-phoe-presence="not-found"]',
          waitMs: 10000
        },
        embedDirect: true,
        frameSandbox: frameSandbox,
        requiresFrameHeaderSupport: false,
        scrollRule: { toSelector: "#dataTable" }
      })
    ];
  }

export { buildLinks };
