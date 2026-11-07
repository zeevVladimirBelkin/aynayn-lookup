/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import * as providerNetwork from "./provider-network.js";

  const SITE_URL = "https://www.sefaria.org.il/";

  function buildLink(query, queries, frameSandbox) {
    return {
      dictionaryOnly: true,
      embedDirect: true,
      frameSandbox: frameSandbox,
      note: query,
      probe: {
        queries: queries,
        type: "sefaria-bdb"
      },
      requiresFrameHeaderSupport: false,
      scrollRule: { toSelector: ".textColumn .segment", scrollNested: true, targetWaitMs: 15000 },
      title: "BDB",
      url: SITE_URL + "BDB?tab=contents"
    };
  }

  async function fetchEntries(path) {
    try {
      const response = await providerNetwork.fetchRequestWithTimeout({
        method: "GET",
        timeoutMs: 10000,
        url: SITE_URL + path
      }, "json");
      return Array.isArray(response) ? response : null;
    } catch (error) {
      // The other lookup index or a remaining Hebrew variant may still succeed.
      return null;
    }
  }

  async function resolveService(service) {
    const queries = service.probe.queries || [service.note];
    const completionCache = new Map();
    let hadResponse = false;

    for (const query of queries) {
      const normalizedQuery = query.normalize("NFC");
      // The general word index supplies inflected forms, but omits some BDB
      // headwords. Its matches must still belong to the full BDB dictionary.
      const response = await fetchEntries("api/words/" + encodeURIComponent(normalizedQuery) +
        "?always_consonants=1&never_split=1");
      hadResponse = hadResponse || response !== null;
      const entries = (response || []).filter(function (entry) {
        return entry && entry.parent_lexicon === "BDB Dictionary" &&
          typeof entry.headword === "string" && entry.headword.trim();
      });
      let entry = entries.find(function (candidate) {
        return candidate.headword.normalize("NFC") === normalizedQuery;
      }) || entries[0];

      if (!entry) {
        // BDB's own completion index requires consonants only. Reject prefix
        // suggestions and retain the exact vocalized headword when available.
        const unpointedQuery = normalizedQuery.replace(/[\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7]/g, "");
        let completions = completionCache.get(unpointedQuery);
        if (completions === undefined) {
          completions = await fetchEntries("api/words/completion/" +
            encodeURIComponent(unpointedQuery) + "/BDB%20Dictionary");
          if (completions !== null) completionCache.set(unpointedQuery, completions);
        }
        hadResponse = hadResponse || completions !== null;
        const matches = (completions || []).filter(function (row) {
          return Array.isArray(row) && row[0] === unpointedQuery &&
            typeof row[1] === "string" && row[1].trim();
        });
        const match = matches.find(function (row) {
          return row[1].normalize("NFC") === normalizedQuery;
        }) || matches[0];
        if (match) entry = { headword: match[1] };
      }

      if (entry) {
        const url = SITE_URL + "BDB,_" +
          encodeURIComponent(entry.headword.normalize("NFC").replace(/ /g, "_")) + "?lang=bi";
        return providerNetwork.buildProbeSuccess(service, url, query, undefined, url);
      }
    }

    return providerNetwork.buildProbeFailure(hadResponse ? "not_found" : "probe_failed");
  }

  function handlesProbeType(type) {
    return type === "sefaria-bdb";
  }

export { buildLink, handlesProbeType, resolveService };
