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

const BASE_URL = "https://livingarabic.com/en/search";
const DICTIONARIES = [
  { preference: "livingArabicClassical", value: "1" },
  { preference: "livingArabicLevantineArEn", value: "8" },
  { preference: "livingArabicLevantineArAr", value: "3" },
  { preference: "livingArabicEgyptian", value: "2" },
  { preference: "livingArabicMaghrebi", value: "4" },
  { preference: "livingArabicGulf", value: "6" },
  { preference: "livingArabicIraqi", value: "5" },
  { preference: "livingArabicSudanese", value: "10" },
  { preference: "livingArabicYemeni", value: "9" }
];
const SEARCH_MODES = [
  { preference: "livingArabicRoot", value: "0" },
  { preference: "livingArabicWord", value: "1" },
  { preference: "livingArabicMeaning", value: "2" },
  { preference: "livingArabicExamples", value: "3" }
];
const LIVING_ARABIC_FRAME_HEADER_SUPPORT = {
  id: "livingarabic_frame_headers",
  regexFilter: "^https://livingarabic\\.com/en/search\\?.*",
  requestFilter: "https://livingarabic.com/*"
};

function frameHeaderSupportRules() {
  return [{
    id: LIVING_ARABIC_FRAME_HEADER_SUPPORT.id,
    regexFilter: LIVING_ARABIC_FRAME_HEADER_SUPPORT.regexFilter,
    requestFilter: LIVING_ARABIC_FRAME_HEADER_SUPPORT.requestFilter
  }];
}

function selectedValues(options, preferences) {
  return options
    .filter(function (option) {
      return Boolean(preferences[option.preference]);
    })
    .map(function (option) {
      return option.value;
    });
}

function buildSearchUrl(query, preferences) {
  const dictionaries = selectedValues(DICTIONARIES, preferences);
  const searchModes = selectedValues(SEARCH_MODES, preferences);
  if (!dictionaries.length || !searchModes.length) {
    return "";
  }

  const parameters = ["q=" + encodeURIComponent(query)];
  for (const dictionary of dictionaries) {
    parameters.push("dc%5B%5D=" + dictionary);
  }
  for (const searchMode of searchModes) {
    parameters.push("st%5B%5D=" + searchMode);
  }
  return BASE_URL + "?" + parameters.join("&");
}

function buildLinks(model, preferences, frameSandbox) {
  if (!preferences.livingarabic) {
    return [];
  }

  const query = AynAyn.normalizeText(model.input);
  if (!query) {
    return [];
  }
  const queries = providerUtils.wordLookupQueries(model, query);

  let title = "";
  if (model.script === "arab" && preferences.translateToEnglish) {
    title = "Living Arabic(ar>en)";
  } else if (model.script === "west" && preferences.translateToArabic) {
    title = "Living Arabic(en>ar)";
  } else {
    return [];
  }

  const url = buildSearchUrl(query, preferences);
  if (!url) {
    return [];
  }

  return [{
    dictionaryOnly: true,
    title: title,
    note: query,
    url: url,
    embedDirect: true,
    frameSandbox: frameSandbox,
    requiresFrameHeaderSupport: true,
    scrollRule: { toSelector: ".search-result" },
    probe: {
      type: "direct-frame",
      queries: queries,
      requestFactory: function (candidate) {
        return {
          method: "GET",
          url: buildSearchUrl(candidate, preferences)
        };
      },
      presenceRule: {
        foundSelector: ".search-result",
        notFoundString: "Sorry, no results were found!",
        waitMs: 10000
      }
    }
  }];
}

export { buildLinks, frameHeaderSupportRules };
