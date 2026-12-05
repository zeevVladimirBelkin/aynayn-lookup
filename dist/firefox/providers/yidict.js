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

  const API_URL =
    "https://yiddishdictionary.net/.netlify/functions/search";
  const SITE_URL = "https://yiddishdictionary.net/";

  function buildSearchUrl(query, searchType) {
    return SITE_URL + "search?type=" + encodeURIComponent(searchType) +
      "&term=" + encodeURIComponent(query) + "&exact=true";
  }

  function buildRequest(query, searchType) {
    return {
      body: JSON.stringify({
        searchTerm: query,
        searchType: searchType,
        exact: true
      }),
      contentType: "application/json",
      method: "POST",
      url: API_URL
    };
  }

  function buildLink(query, queries, searchType, title, frameSandbox) {
    return {
      dictionaryOnly: true,
      embedDirect: true,
      frameSandbox: frameSandbox,
      note: query,
      probe: {
        queries: queries,
        requestFactory: function (candidate) {
          return buildRequest(candidate, searchType);
        },
        searchType: searchType,
        type: "yidict-search"
      },
      requiresFrameHeaderSupport: false,
      title: title,
      url: buildSearchUrl(query, searchType)
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    const query = AynAyn.normalizeText(model.input);
    const links = [];

    if (!query) {
      return links;
    }
    const queries = providerUtils.wordLookupQueries(model, query);

    if (model.script === "west") {
      if (preferences.translateToYiddish) {
        links.push(
          buildLink(
            query,
            queries,
            "english",
            "Yidict(en>yi)",
            frameSandbox
          )
        );
      }

      if (preferences.translateFromYiddish) {
        links.push(
          buildLink(
            query,
            queries,
            "romanization",
            "Yidict(yi>en)",
            frameSandbox
          )
        );
      }
    } else if (
      model.script === "heb" &&
      preferences.translateFromYiddish &&
      !/\s/u.test(query)
    ) {
      links.push(
        buildLink(
          query,
          queries,
          "yiddish",
          "Yidict(yi>en)",
          frameSandbox
        )
      );
    }

    return links;
  }

  function normalizeRows(response) {
    if (!Array.isArray(response)) {
      return null;
    }

    return response.filter(Array.isArray).map(function (row) {
      return [0, 1, 2, 3, 4].map(function (index) {
        return AynAyn.normalizeText(row[index]);
      });
    }).filter(function (row) {
      return row.some(Boolean);
    });
  }

  async function resolveService(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const searchType = probe.searchType || "yiddish";
    let hadResponse = false;

    for (const query of queries) {
      const request = probe.requestFactory(query);

      try {
        const response = await providerNetwork.fetchRequestWithTimeout(
          request,
          "json"
        );
        hadResponse = true;
        const rows = normalizeRows(response);

        if (rows === null) {
          return providerNetwork.buildProbeFailure("probe_failed");
        }

        if (rows.length) {
          const sourceUrl = buildSearchUrl(query, searchType);
          return providerNetwork.buildProbeSuccess(
            service,
            sourceUrl,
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


  function handlesProbeType(type) {
    return type === "yidict-search";
  }

export { buildLinks, handlesProbeType, resolveService };
