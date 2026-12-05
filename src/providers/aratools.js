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
import { buildProbeFailure, buildProbeSuccess } from "./provider-network.js";

const SITE_URL = "https://www.aratools.com/";

export function buildLinks(model, preferences) {
  if (!preferences.aratools || !model.input) {
    return [];
  }

  let sourceCode;
  let targetCode;
  if (model.script === "arab" && preferences.translateToEnglish) {
    sourceCode = "ar";
    targetCode = "en";
  } else if (model.script === "west" && preferences.translateToArabic) {
    sourceCode = "en";
    targetCode = "ar";
  } else {
    return [];
  }

  // Aratools looks up inflected forms itself. Use the same query in its live UI.
  const query = model.input;
  const hash = "#aynayn-aratools=" + encodeURIComponent(query) + "&source=" + sourceCode;
  return [{
    title: "Aratools(" + sourceCode + ">" + targetCode + ")",
    dictionaryOnly: true,
    note: query,
    url: SITE_URL + hash,
    embedDirect: true,
    frameSandbox: "allow-forms allow-scripts allow-same-origin",
    scrollRule: { toElementId: "word-dict-tab" },
    probe: { type: "aratools", sourceCode: sourceCode }
  }];
}

export async function resolveService(service) {
  const query = service.note;
  const lookupUrl = SITE_URL + "api/v1/dictionary/lookup/" + service.probe.sourceCode +
    "/" + encodeURIComponent(query) + "?filter_diacritics=true";

  try {
    const response = await fetch(lookupUrl, {
      credentials: "omit",
      signal: AbortSignal.timeout(5000)
    });
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data?.words)) {
        return data.words.length
          ? buildProbeSuccess(service, service.url, query)
          : buildProbeFailure("not_found");
      }
    } else if (response.status === 404 && (await response.json())?.detail === "No words found") {
      return buildProbeFailure("not_found");
    }
  } catch (error) {
    // A network or response error leaves the dictionary entry unverified.
  }
  return buildProbeFailure("probe_failed");
}
