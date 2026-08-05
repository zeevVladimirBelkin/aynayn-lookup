/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
(function (global) {
  const AynAyn = global.AynAyn;
  if (!AynAyn) {
    throw new Error("The common AynAyn module is not available.");
  }
  const providerNetwork = global.AynAynProviderNetwork;
  if (!providerNetwork) {
    throw new Error("The provider network module is not available.");
  }

  const BASE_URL = "https://dictionary.alsharekh.org/";
  const ARABIC_MARKS =
    /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const ARABIC_SCRIPT =
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

  function buildAutocompleteUrl(query) {
    return BASE_URL + "autocomplete?term=" + encodeURIComponent(query);
  }

  function buildWordUrl(headword) {
    return BASE_URL + "word?search=" + encodeURIComponent(headword);
  }

  function normalizeEnglish(value) {
    return AynAyn.normalizeText(value).toLocaleLowerCase("en");
  }

  function normalizeArabic(value) {
    return AynAyn.normalizeText(value)
      .normalize("NFD")
      .replace(ARABIC_MARKS, "")
      .normalize("NFC");
  }

  function arabicQueriesFor(model, query) {
    return AynAyn.uniqueStrings(
      [query].concat(model.variants || []).filter(function (candidate) {
        return ARABIC_SCRIPT.test(AynAyn.normalizeText(candidate));
      })
    ).slice(0, 8);
  }

  function buildLink(title, sourceCode, queries, frameSandbox) {
    return {
      title: title,
      note: queries[0],
      url: buildWordUrl(queries[0]),
      embedDirect: true,
      frameSandbox: frameSandbox,
      requiresFrameHeaderSupport: false,
      scrollRule: { toSelector: ".custome > ul" },
      probe: {
        type: "qamoos-autocomplete",
        sourceCode: sourceCode,
        queries: queries
      }
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    if (!preferences.qamoos) {
      return [];
    }

    const query = AynAyn.normalizeText(model.input);
    if (!query) {
      return [];
    }

    if (model.script === "arab" && preferences.translateToEnglish) {
      const queries = arabicQueriesFor(model, query);
      return queries.length
        ? [buildLink("Qamoos(ar>en)", "ar", queries, frameSandbox)]
        : [];
    }

    if (model.script === "west" && preferences.translateToArabic) {
      return [
        buildLink("Qamoos(en>ar)", "en", [query], frameSandbox)
      ];
    }

    return [];
  }

  function findAutocompleteMatch(response, query, sourceCode) {
    const words = response && Array.isArray(response.words)
      ? response.words
      : [];
    const normalizedQuery = sourceCode === "ar"
      ? normalizeArabic(query)
      : normalizeEnglish(query);

    for (const entry of words) {
      if (!entry || typeof entry !== "object") {
        continue;
      }

      const translation = AynAyn.normalizeText(entry.Translation);
      if (!translation) {
        continue;
      }

      const candidate = sourceCode === "ar"
        ? normalizeArabic(entry.Word)
        : normalizeEnglish(entry.Translation);
      if (candidate === normalizedQuery) {
        return {
          translation: translation
        };
      }
    }

    return null;
  }

  function handlesProbeType(type) {
    return type === "qamoos-autocomplete";
  }

  async function resolveService(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const sourceCode = probe.sourceCode || "en";
    let hadResponse = false;

    for (const query of queries) {
      const sourceUrl = buildAutocompleteUrl(query);

      try {
        const response = await providerNetwork.fetchWithTimeout(
          sourceUrl,
          "json"
        );
        hadResponse = true;
        const match = findAutocompleteMatch(response, query, sourceCode);
        if (match) {
          return providerNetwork.buildProbeSuccess(
            service,
            buildWordUrl(match.translation),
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

  global.AynAynQamoosProviders = {
    buildLinks: buildLinks,
    handlesProbeType: handlesProbeType,
    resolveService: resolveService
  };
})(typeof window !== "undefined" ? window : self);
