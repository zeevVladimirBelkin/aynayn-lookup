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
