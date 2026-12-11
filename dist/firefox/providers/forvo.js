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
const FORVO_FRAME_HEADER_SUPPORT = {
  id: "forvo_frame_headers",
  regexFilter: "^https://forvo\\.com/search(-translations)?/.*",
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

function buildQueries(model, query, queryWordCount) {
  if (queryWordCount !== 1) {
    return [query];
  }

  return providerUtils.wordLookupQueries(model, query);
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
