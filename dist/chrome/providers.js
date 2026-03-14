(function (global) {
  const SCRIPT_LABELS = {
    arab: "Arabic",
    syr: "Syriac",
    heb: "Hebrew",
    geez: "Ge'ez / Ethiopic",
    rus: "Russian / Cyrillic",
    west: "Latin",
    other: "Mixed"
  };

  const WIKIPEDIA_LANGS = [
    { pref: "wiki_en", code: "en", label: "Wikipedia (English)" },
    { pref: "wiki_he", code: "he", label: "Wikipedia (Hebrew)" },
    { pref: "wiki_ru", code: "ru", label: "Wikipedia (Russian)" },
    { pref: "wiki_ar", code: "ar", label: "Wikipedia (Arabic)" },
    { pref: "wiki_am", code: "am", label: "Wikipedia (Amharic)" },
    { pref: "wiki_es", code: "es", label: "Wikipedia (Spanish)" },
    { pref: "wiki_pt", code: "pt", label: "Wikipedia (Portuguese)" },
    { pref: "wiki_pl", code: "pl", label: "Wikipedia (Polish)" },
    { pref: "wiki_ja", code: "ja", label: "Wikipedia (Japanese)" }
  ];

  const WIKTIONARY_LANGS = [
    { enabled: function () { return true; }, code: "en", label: "Wiktionary (English)" },
    { enabled: function (prefs) { return prefs.translateToHebrew; }, code: "he", label: "Wiktionary (Hebrew)" },
    { enabled: function (prefs) { return prefs.russianDicts; }, code: "ru", label: "Wiktionary (Russian)" },
    { enabled: function (prefs) { return prefs.translateToArabic; }, code: "ar", label: "Wiktionary (Arabic)" },
    { enabled: function (prefs) { return prefs.translateToAmharic; }, code: "am", label: "Wiktionary (Amharic)" }
  ];

  const WIKISOURCE_LANGS = [
    { pref: "wiki_src_en", code: "en", label: "Wikisource (English)" },
    { pref: "wiki_src_he", code: "he", label: "Wikisource (Hebrew)" },
    { pref: "wiki_src_ru", code: "ru", label: "Wikisource (Russian)" },
    { pref: "wiki_src_ar", code: "ar", label: "Wikisource (Arabic)" },
    { pref: "wiki_src_am", code: "am", label: "Wikisource (Amharic)" },
    { pref: "wiki_src_es", code: "es", label: "Wikisource (Spanish)" },
    { pref: "wiki_src_pt", code: "pt", label: "Wikisource (Portuguese)" },
    { pref: "wiki_src_pl", code: "pl", label: "Wikisource (Polish)" },
    { pref: "wiki_src_ja", code: "ja", label: "Wikisource (Japanese)" }
  ];

  const WIKIQUOTE_LANGS = [
    { pref: "wiki_qt_en", code: "en", label: "Wikiquote (English)" },
    { pref: "wiki_qt_he", code: "he", label: "Wikiquote (Hebrew)" },
    { pref: "wiki_qt_ru", code: "ru", label: "Wikiquote (Russian)" },
    { pref: "wiki_qt_ar", code: "ar", label: "Wikiquote (Arabic)" },
    { pref: "wiki_qt_am", code: "am", label: "Wikiquote (Amharic)" },
    { pref: "wiki_qt_es", code: "es", label: "Wikiquote (Spanish)" },
    { pref: "wiki_qt_pt", code: "pt", label: "Wikiquote (Portuguese)" },
    { pref: "wiki_qt_pl", code: "pl", label: "Wikiquote (Polish)" },
    { pref: "wiki_qt_ja", code: "ja", label: "Wikiquote (Japanese)" }
  ];

  const WIKIVOYAGE_LANGS = [
    { pref: "wiki_t_en", code: "en", label: "Wikivoyage (English)" },
    { pref: "wiki_t_he", code: "he", label: "Wikivoyage (Hebrew)" },
    { pref: "wiki_t_ru", code: "ru", label: "Wikivoyage (Russian)" },
    { pref: "wiki_t_ar", code: "ar", label: "Wikivoyage (Arabic)" },
    { pref: "wiki_t_es", code: "es", label: "Wikivoyage (Spanish)" },
    { pref: "wiki_t_pt", code: "pt", label: "Wikivoyage (Portuguese)" },
    { pref: "wiki_t_pl", code: "pl", label: "Wikivoyage (Polish)" },
    { pref: "wiki_t_ja", code: "ja", label: "Wikivoyage (Japanese)" }
  ];

  const TRANSLATION_TARGETS = [
    { pref: "translateToHebrew", code: "he", label: "Hebrew" },
    { pref: "translateToArabic", code: "ar", label: "Arabic" },
    { pref: "translateToAmharic", code: "am", label: "Amharic" },
    { pref: "translateToJapanese", code: "ja", label: "Japanese" },
    { pref: "translateToSpanish", code: "es", label: "Spanish" },
    { pref: "translateToPortuguese", code: "pt", label: "Portuguese" },
    { pref: "translateToPolish", code: "pl", label: "Polish" },
    { pref: "translateToMaltese", code: "mt", label: "Maltese" }
  ];

  function ensureLegacyCore() {
    if (!global.com || !global.com.zeevbelkin || !global.com.zeevbelkin.alifAlef) {
      throw new Error("The legacy transliteration core is not available.");
    }
    return global.com.zeevbelkin.alifAlef;
  }

  function detectScript(metrics) {
    if (metrics.syr > 0) {
      return "syr";
    }
    if (metrics.arab > 0) {
      return "arab";
    }
    if (metrics.heb > 0) {
      return "heb";
    }
    if (metrics.geez > 0) {
      return "geez";
    }
    if (metrics.rus > 0) {
      return "rus";
    }
    if (metrics.west > 0) {
      return "west";
    }
    return "other";
  }

  function dedupeLinks(links) {
    const seen = new Set();
    const result = [];
    for (const link of links) {
      if (!link || !link.url || seen.has(link.url)) {
        continue;
      }
      seen.add(link.url);
      result.push(link);
    }
    return result;
  }

  function buildMediaWikiSearchUrl(domain, languageCode, query) {
    return "https://" + languageCode + "." + domain + "/wiki/Special:Search?search=" + encodeURIComponent(query);
  }

  function buildGoogleSearchUrl(query) {
    return "https://www.google.com/search?q=" + encodeURIComponent('"' + query + '"');
  }

  function buildGoogleBooksUrl(query) {
    return "https://www.google.com/search?tbm=bks&q=" + encodeURIComponent('"' + query + '"');
  }

  function buildWolframUrl(query) {
    return "https://www.wolframalpha.com/input?i=" + encodeURIComponent(query);
  }

  function buildTranslateUrl(query, sourceCode, targetCode) {
    return "https://translate.google.com/?sl=" + sourceCode + "&tl=" + targetCode + "&text=" + encodeURIComponent(query) + "&op=translate";
  }

  function buildYandexSearchUrl(query) {
    return "https://yandex.com/search/?text=" + encodeURIComponent(query);
  }

  function formatUnicodeNote(text) {
    const codePoints = Array.from(text || "").map(function (character) {
      return "U+" + character.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
    });

    if (codePoints.length > 12) {
      return "Unicode: " + codePoints.slice(0, 12).join(" ") + " ...";
    }

    return "Unicode: " + codePoints.join(" ");
  }

  function googleQueryFor(model) {
    if (model.script === "syr" && model.transliteration !== model.input) {
      return model.transliteration;
    }
    return model.input;
  }

  function translationSourceFor(model) {
    switch (model.script) {
      case "arab":
        return "ar";
      case "heb":
        return "he";
      case "rus":
        return "ru";
      case "geez":
        return "am";
      case "syr":
        return "he";
      default:
        return "auto";
    }
  }

  function buildVariants(legacy, input, transliteration, script, preferences) {
    const hasSpaces = /\s/.test(input);
    const filteredInput = legacy.filterOutOpts(input);
    const variants = [input, filteredInput];

    if (transliteration && transliteration !== input) {
      variants.push(transliteration, legacy.filterOutOpts(transliteration));
    }

    if (script === "arab") {
      variants.push.apply(variants, legacy.arStemming(input, true, hasSpaces));
    } else if (script === "heb") {
      variants.push.apply(
        variants,
        legacy.hebStemming({
          word: input,
          filteredOnly: true,
          hasSpaces: hasSpaces,
          tillShinDalethOnly: false,
          aramaicAlef: true
        })
      );
    } else if (script === "syr") {
      const hebrewBase = legacy.filterOutOpts(transliteration);
      const hebrewStems = legacy.hebStemming({
        word: hebrewBase,
        filteredOnly: true,
        hasSpaces: hasSpaces,
        tillShinDalethOnly: false,
        aramaicAlef: true
      });
      variants.push(hebrewBase);
      variants.push.apply(variants, hebrewStems);
      variants.push.apply(variants, legacy.heb2syr_dup(hebrewStems));
    } else if (script === "geez" && preferences.translateToAmharic) {
      variants.push(legacy.filterOutOpts(transliteration));
    }

    return AynAyn.uniqueStrings(variants).slice(0, 12);
  }

  function buildQuickLinks(model, preferences) {
    const query = googleQueryFor(model);
    const links = [];

    if (preferences.google_search) {
      links.push({
        title: "Google Search",
        note: query,
        url: buildGoogleSearchUrl(query)
      });
      if (model.transliteration !== model.input && model.script !== "syr") {
        links.push({
          title: "Google Search (transliteration)",
          note: model.transliteration,
          url: buildGoogleSearchUrl(model.transliteration)
        });
      }
    }

    if (preferences.google_books) {
      links.push({
        title: "Google Books",
        note: query,
        url: buildGoogleBooksUrl(query)
      });
    }

    if (preferences.wolframalpha) {
      links.push({
        title: "WolframAlpha",
        note: query,
        url: buildWolframUrl(query)
      });
    }

    if (preferences.russianDicts && (model.script === "rus" || model.script === "west")) {
      links.push({
        title: "Yandex Search",
        note: query,
        url: buildYandexSearchUrl(query)
      });
    }

    return {
      title: "Quick Links",
      links: dedupeLinks(links)
    };
  }

  function buildTranslationLinks(model, preferences) {
    const sourceCode = translationSourceFor(model);
    const query = googleQueryFor(model);
    const targets = [];

    if (sourceCode !== "en") {
      targets.push({ code: "en", label: "English" });
    }
    if (preferences.russianDicts && sourceCode !== "ru") {
      targets.push({ code: "ru", label: "Russian" });
    }
    for (const target of TRANSLATION_TARGETS) {
      if (preferences[target.pref] && target.code !== sourceCode) {
        targets.push(target);
      }
    }

    return {
      title: "Translation",
      links: dedupeLinks(
        targets.map(function (target) {
          return {
            title: "Google Translate -> " + target.label,
            note: query,
            url: buildTranslateUrl(query, sourceCode, target.code)
          };
        })
      )
    };
  }

  function buildWikiLinks(model, preferences) {
    const query = googleQueryFor(model);
    const links = [];

    for (const wiki of WIKIPEDIA_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikipedia.org", wiki.code, query)
        });
      }
    }

    for (const wiki of WIKTIONARY_LANGS) {
      if (wiki.enabled(preferences)) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wiktionary.org", wiki.code, query)
        });
      }
    }

    for (const wiki of WIKISOURCE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikisource.org", wiki.code, query)
        });
      }
    }

    for (const wiki of WIKIQUOTE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikiquote.org", wiki.code, query)
        });
      }
    }

    for (const wiki of WIKIVOYAGE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikivoyage.org", wiki.code, query)
        });
      }
    }

    return {
      title: "Wikimedia",
      links: dedupeLinks(links)
    };
  }

  function buildModel(input, preferences) {
    const legacy = ensureLegacyCore();
    const normalizedInput = AynAyn.normalizeText(input);
    const metrics = legacy.calcTextMetrics(normalizedInput);
    const script = detectScript(metrics);
    const transliteration = legacy.anyTransliterable(normalizedInput)
      ? legacy.transliterate(
          normalizedInput,
          preferences.replaceShadda,
          false,
          preferences.dontUseSofiyot
        )
      : normalizedInput;

    const parts = legacy
      .transliterate2(
        normalizedInput,
        preferences.replaceShadda,
        false,
        preferences.dontUseSofiyot
      )
      .textParts.map(function (part, index) {
        return {
          id: index,
          isword: part.isword,
          src: part.src,
          trans: part.trans || part.src
        };
      });

    const model = {
      input: normalizedInput,
      transliteration: transliteration,
      script: script,
      scriptLabel: SCRIPT_LABELS[script],
      direction: metrics.rtl ? "rtl" : "ltr"
    };

    const variants = buildVariants(legacy, normalizedInput, transliteration, script, preferences);
    const groups = preferences.translate
      ? [
          buildQuickLinks(model, preferences),
          buildTranslationLinks(model, preferences),
          buildWikiLinks(model, preferences)
        ].filter(function (group) {
          return group.links.length > 0;
        })
      : [];

    const notes = [];
    if (script === "syr" && transliteration !== normalizedInput) {
      notes.push("Syriac web lookups use the Hebrew transliteration because most public search providers do not support Syriac search well.");
    }
    if (script === "geez") {
      notes.push("Ge'ez / Ethiopic queries are sent directly; transliteration is still shown for comparison.");
    }
    if (!preferences.translate) {
      notes.push("Online lookup services are disabled in the Other options tab.");
    }
    if (preferences.showUnicode) {
      notes.push(formatUnicodeNote(normalizedInput));
    }

    return Object.assign(model, {
      parts: parts,
      variants: variants,
      groups: groups,
      notes: notes
    });
  }

  global.AynAynProviders = {
    buildModel: buildModel
  };
})(window);
