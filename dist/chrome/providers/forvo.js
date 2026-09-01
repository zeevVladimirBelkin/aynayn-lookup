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

const LETTER = /\p{L}/u;
const SCRIPT_LETTERS = {
  arab: /\p{Script=Arabic}/u,
  heb: /\p{Script=Hebrew}/u
};
const FORVO_FRAME_HEADER_SUPPORT = {
  id: "forvo_frame_headers",
  regexFilter: "^https://forvo\\.com/search/.*",
  requestFilter: "https://forvo.com/*"
};

function frameHeaderSupportRules() {
  return [{
    id: FORVO_FRAME_HEADER_SUPPORT.id,
    regexFilter: FORVO_FRAME_HEADER_SUPPORT.regexFilter,
    requestFilter: FORVO_FRAME_HEADER_SUPPORT.requestFilter
  }];
}

function buildPublicUrl(query) {
  return "https://forvo.com/search/" + encodeURIComponent(query) + "/";
}

function wordCount(query) {
  const segments = AynAyn.segmentText(query);
  if (segments === null) {
    return query.split(" ").filter(function (token) {
      return /[\p{L}\p{N}]/u.test(token);
    }).length;
  }

  return segments.filter(function (segment) {
    return segment.isword;
  }).length;
}

function hasOnlyScriptLetters(query, scriptPattern) {
  const letters = Array.from(query).filter(function (character) {
    return LETTER.test(character);
  });

  return letters.length > 0 && letters.every(function (character) {
    return scriptPattern.test(character);
  });
}

function buildQueries(model, query, queryWordCount) {
  const scriptPattern = SCRIPT_LETTERS[model.script];
  if (queryWordCount !== 1 || !scriptPattern) {
    return [query];
  }

  return AynAyn.uniqueStrings([query].concat(model.variants || [])).filter(function (candidate) {
    return wordCount(candidate) === 1 && hasOnlyScriptLetters(candidate, scriptPattern);
  }).slice(0, 8);
}

function buildLinks(model, preferences, frameSandbox) {
  if (!preferences.forvo) {
    return [];
  }

  const query = AynAyn.normalizeText(model && model.input);
  const queryWordCount = wordCount(query);
  if (!query || queryWordCount < 1 || queryWordCount > 3) {
    return [];
  }

  const queries = buildQueries(model, query, queryWordCount);

  return [{
    title: "Forvo",
    note: query,
    url: buildPublicUrl(query),
    embedDirect: true,
    frameSandbox: frameSandbox,
    requiresFrameHeaderSupport: true,
    scrollRule: { toTagName: "h1" , zoom: 0.2},
    probe: {
      type: "direct-frame",
      queries: queries,
      requestFactory: function (candidate) {
        return { url: buildPublicUrl(candidate) };
      },
      presenceRule: {
        foundString: " pronunciation",
        notFoundString: "Wow, you actually found a word not on Forvo!",
        waitMs: 10000
      }
    }
  }];
}

export { buildLinks, frameHeaderSupportRules };
