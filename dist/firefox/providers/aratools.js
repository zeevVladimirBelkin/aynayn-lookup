/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
