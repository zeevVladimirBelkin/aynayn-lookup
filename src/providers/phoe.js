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
    throw new Error("AynAyn common helpers must load before Phoenician providers.");
  }
  const providerUtils = global.AynAynProviderUtils;
  if (!providerUtils) {
    throw new Error("Provider utilities must load before Phoenician providers.");
  }
  const providerNetwork = global.AynAynProviderNetwork;
  if (!providerNetwork) {
    throw new Error("Provider network helpers must load before Phoenician providers.");
  }

  const PUNIC_DICTIONARY_URL =
    "https://pmp1.co.uk/subjects/latin/javascript/" +
    "Vocabulary%20List%20PMP/Punic_sortable_list.html";
  const QUERY_HASH_PREFIX = "#aynayn-phoe=";

  function buildPublicUrl(query) {
    return PUNIC_DICTIONARY_URL + QUERY_HASH_PREFIX +
      encodeURIComponent(query);
  }

  function buildQueries(model, preferences, legacy) {
    const eligible =
      model.script === "phoen" ||
      (
        model.script === "heb" &&
        preferences.translateHebrewAsPhoenician
      ) ||
      (
        model.script === "syr" &&
        preferences.translateSyriacAsHebrew
      );
    if (!eligible) {
      return [];
    }

    const allQueries = AynAyn.uniqueStrings(
      [model.input].concat(model.variants || [])
    );
    const directQueries = providerUtils.filterQueries(
      allQueries,
      providerUtils.hasPhoenician
    );
    const hebrewQueries = providerUtils.filterQueries(
      allQueries,
      function (candidate) {
        return legacy.anyHeb(candidate);
      }
    );
    const convertedQueries = legacy.heb2phoe_dup(hebrewQueries);
    const phoenicianQueries = providerUtils.filterQueries(
      directQueries.concat(convertedQueries),
      providerUtils.hasPhoenician
    );

    return providerUtils.ensureQueries(
      phoenicianQueries,
      legacy.heb2phoe(model.input)
    );
  }

  function buildLinks(model, preferences, legacy, frameSandbox) {
    const queries = buildQueries(model, preferences, legacy);
    if (!queries.length) {
      return [];
    }

    return [
      providerNetwork.buildLegacyRequestLink({
        title: "Phoenician",
        primaryQuery: queries[0],
        queries: queries,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPublicUrl(candidate)
          };
        },
        probeInFrame: true,
        presenceRule: {
          foundSelector:
            '#dataTable tbody[data-aynayn-phoe-presence="found"]',
          notFoundSelector:
            '#dataTable tbody[data-aynayn-phoe-presence="not-found"]',
          waitMs: 10000
        },
        embedDirect: true,
        frameSandbox: frameSandbox,
        requiresFrameHeaderSupport: false,
        scrollRule: { toSelector: "#dataTable" }
      })
    ];
  }

  global.AynAynPhoenicianProviders = {
    buildLinks: buildLinks
  };
})(typeof window !== "undefined" ? window : self);
