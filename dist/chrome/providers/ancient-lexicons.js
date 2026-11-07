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
