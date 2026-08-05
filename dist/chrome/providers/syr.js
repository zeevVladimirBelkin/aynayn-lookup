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
    throw new Error("AynAyn common helpers must load before Syriac providers.");
  }
  const providerNetwork = global.AynAynProviderNetwork;
  if (!providerNetwork) {
    throw new Error("Provider network helpers must load before Syriac providers.");
  }

  function buildSyriacStudiesUrl(query) {
    return "http://www.assyrianlanguages.org/sureth/words.php?searchbox=" +
      encodeURIComponent(query) + "&option=3";
  }

  function buildNashdidanRequest(query) {
    return {
      body: "search_term=" + encodeURIComponent(query),
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "http://lishan.nashdidan.co.il/main/search.php"
    };
  }

  function buildSurethRequest(query) {
    return {
      body: "syriackey=" + encodeURIComponent(query) +
        "&stdkey=&language=syriac&search=Search",
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "https://www.assyrianlanguages.org/sureth/dosearch.php"
    };
  }

  function buildLegacySurethQueries(model, preferences, legacy) {
    const filteredInput = legacy.filterOutOpts(model.input);
    const directSyriacInput = legacy.anySyr(model.input);
    const surethInput = preferences.translateHebrewAsSyriac
      ? legacy.heb2syr(filteredInput)
      : filteredInput;

    if (!legacy.anySyr(surethInput)) {
      return [];
    }

    const hebrewBase = directSyriacInput
      ? legacy.filterOutOpts(
          legacy.transliterate(model.input, false, true)
        )
      : filteredInput;
    const hebrewStems = legacy.hebStemming({
      word: hebrewBase,
      filteredOnly: true,
      hasSpaces: /\s/.test(model.input),
      tillShinDalethOnly: false,
      aramaicAlef: true
    });

    return AynAyn.uniqueStrings(legacy.heb2syr_dup(hebrewStems));
  }

  function buildClassicSourceLinks(
    model,
    preferences,
    legacy,
    hebrewQueries
  ) {
    const surethQueries = buildLegacySurethQueries(
      model,
      preferences,
      legacy
    );
    if (!surethQueries.length) {
      return [];
    }

    const links = [
      providerNetwork.buildLegacyRequestLink({
        title: "Syr>En,Fr",
        primaryQuery: surethQueries[0],
        queries: surethQueries,
        requestFactory: buildSurethRequest,
        presenceRule: {
          notFoundString: [
            "not found in dictionary",
            "Erreur SQL"
          ]
        }
      })
    ];

    if (
      preferences.translateSyriacAsHebrew &&
      hebrewQueries &&
      hebrewQueries.length
    ) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Nashdidan",
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: buildNashdidanRequest,
          presenceRule: {
            notFoundString: "נמצאו 0 תוצאות"
          }
        })
      );
    }

    return links;
  }

  function buildTranslationLinks(
    model,
    preferences,
    query,
    queryCandidates
  ) {
    if (
      !preferences.translateToAramaic &&
      model.script !== "syr" &&
      model.script !== "arab" &&
      !(model.script === "heb" && preferences.translateHebrewAsSyriac) &&
      !(model.script === "phoen" && preferences.translatePhoenicianAsHebrew) &&
      !(
        model.script === "west" &&
        (preferences.translateToArabic || preferences.translateToAramaic)
      )
    ) {
      return [];
    }

    return [
      providerNetwork.buildLegacyRequestLink({
        title: "SyriacStudiesDic",
        primaryQuery: query,
        queries: queryCandidates,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildSyriacStudiesUrl(candidate)
          };
        },
        presenceRule: {
          notFoundString: [
            "to 0 of 0",
            "Too many connections in"
          ]
        },
        scrollRule: { toClassName: "commend_arabic_search" }
      })
    ];
  }

  global.AynAynSyriacProviders = {
    buildClassicSourceLinks: buildClassicSourceLinks,
    buildTranslationLinks: buildTranslationLinks
  };
})(typeof window !== "undefined" ? window : self);
