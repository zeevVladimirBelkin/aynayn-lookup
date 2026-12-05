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
import { legacyCore } from "../legacy/index.js";

  function buildRequest(word) {
    return {
      method: "GET",
      url: "https://www.2letterlookup.com/HebrewLexicon.php?word=" +
        encodeURIComponent(word) + "&language=Heb"
    };
  }

  function buildLink(queries, frameSandbox) {
    return {
      dictionaryOnly: true,
      embedDirect: true,
      frameSandbox: frameSandbox,
      note: queries[0],
      probe: {
        queries: queries,
        requestFactory: function (query) {
          return buildRequest(legacyCore.heb2lat(query));
        },
        type: "ancient-lexicons"
      },
      requiresFrameHeaderSupport: false,
      scrollRule: { toSelector: ":target", targetTopMargin: 60, targetWaitMs: 10000 },
      title: "Ancient Lexicons",
      url: buildRequest(legacyCore.heb2lat(queries[0])).url
    };
  }

  function findHeadword(html, word) {
    const headings = /<a\b[^>]*\bonclick\s*=\s*"ToggleWriteId\('(SH\d+)'\)"[^>]*>\s*<table\b[^>]*>\s*<tr\b[^>]*>\s*<td\b[^>]*\bclass\s*=\s*"Heb-(?:Hebrew|Aramaic|ProperN)"[^>]*>([\s\S]*?)<\/td>/gi;
    for (const heading of html.matchAll(headings)) {
      const text = heading[2].replace(/<[^>]*>/g, "").replace(/&#(?:x([\da-f]+)|(\d+));/gi,
        function (_entity, hex, decimal) {
          const codePoint = parseInt(hex || decimal, hex ? 16 : 10);
          return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : "";
        });
      if (legacyCore.heb2lat(text) === word) return heading[1];
    }
    return "";
  }

  async function resolveService(service) {
    const queries = service.probe.queries || [service.note];
    const responses = new Map();
    let hadResponse = false;

    async function lookup(request) {
      if (responses.has(request.url)) return responses.get(request.url);
      let page = null;
      try {
        const html = await providerNetwork.fetchRequestWithTimeout(request, "text");
        const count = html.match(/\bvar\s+LastWord\s*=\s*(-?\d+)\s*;/);
        if (count) {
          hadResponse = true;
          page = { html: html, found: Number(count[1]) > 0 };
        }
      } catch (error) {
        // Continue through the other word variants and the exact-headword fallback.
      }
      responses.set(request.url, page);
      return page;
    }

    function found(request, query, anchor) {
      const url = request.url + (anchor ? "#" + anchor : "");
      return providerNetwork.buildProbeSuccess(service, url, query, undefined, url);
    }

    // Preserve whole-word lookups and all Hebrew stem variants before using
    // the site's two-letter index, whose results can include unrelated words.
    for (const query of queries) {
      const request = service.probe.requestFactory(query);
      const page = await lookup(request);
      if (page && page.found) {
        return found(request, query, findHeadword(page.html, legacyCore.heb2lat(query)));
      }
    }
    for (const query of queries) {
      const word = legacyCore.heb2lat(query);
      if (word.length <= 2 || /\s/.test(query)) continue;
      const request = buildRequest(word.slice(0, 2));
      const page = await lookup(request);
      const anchor = page && page.found ? findHeadword(page.html, word) : "";
      if (anchor) return found(request, query, anchor);
    }

    return providerNetwork.buildProbeFailure(hadResponse ? "not_found" : "probe_failed");
  }

  function handlesProbeType(type) {
    return type === "ancient-lexicons";
  }

export { buildLink, handlesProbeType, resolveService };
