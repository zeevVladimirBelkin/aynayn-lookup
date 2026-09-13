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
