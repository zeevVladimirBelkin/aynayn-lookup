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
