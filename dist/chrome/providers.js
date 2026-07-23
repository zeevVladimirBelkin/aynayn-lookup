(function (global) {
  const providerUtils = global.AynAynProviderUtils;
  if (!providerUtils) {
    throw new Error("The provider utilities module is not available.");
  }

  const SCRIPT_LABELS = {
    arab: "Arabic",
    syr: "Syriac",
    heb: "Hebrew",
    phoen: "Phoenician",
    impar: "Imperial Aramaic",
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
    { pref: "wiki_syr", code: "arc", label: "Wikipedia (Syriac)" },
    { pref: "wiki_lad", code: "lad", label: "Wikipedia (Ladino)" },
    { pref: "wiki_es", code: "es", label: "Wikipedia (Spanish)" },
    { pref: "wiki_mt", code: "mt", label: "Wikipedia (Maltese)" },
    { pref: "wiki_pt", code: "pt", label: "Wikipedia (Portuguese)" },
    { pref: "wiki_pl", code: "pl", label: "Wikipedia (Polish)" },
    { pref: "wiki_ja", code: "ja", label: "Wikipedia (Japanese)" }
  ];

  const WIKTIONARY_LANGS = [
    { enabled: function (prefs) { return prefs.translateToEnglish; }, code: "en", label: "Wiktionary (English)" },
    { enabled: function (prefs) { return prefs.translateToHebrew; }, code: "he", label: "Wiktionary (Hebrew)" },
    { enabled: function (prefs) { return prefs.russianDicts; }, code: "ru", label: "Wiktionary (Russian)" },
    { enabled: function (prefs) { return prefs.translateToArabic; }, code: "ar", label: "Wiktionary (Arabic)" },
    { enabled: function (prefs) { return prefs.translateToAmharic; }, code: "am", label: "Wiktionary (Amharic)" },
    { enabled: function (prefs) { return prefs.translateToJapanese; }, code: "ja", label: "Wiktionary (Japanese)" },
    { enabled: function (prefs) { return prefs.translateToMaltese; }, code: "mt", label: "Wiktionary (Maltese)" },
    { enabled: function (prefs) { return prefs.translateToSpanish; }, code: "es", label: "Wiktionary (Spanish)" },
    { enabled: function (prefs) { return prefs.translateToPortuguese; }, code: "pt", label: "Wiktionary (Portuguese)" },
    { enabled: function (prefs) { return prefs.translateToPolish; }, code: "pl", label: "Wiktionary (Polish)" }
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
    { pref: "translateToEnglish", code: "en", label: "English" },
    { pref: "russianDicts", code: "ru", label: "Russian" },
    { pref: "translateToHebrew", code: "he", label: "Hebrew" },
    { pref: "translateToArabic", code: "ar", label: "Arabic" },
    { pref: "translateToAmharic", code: "am", label: "Amharic" },
    { pref: "translateToJapanese", code: "ja", label: "Japanese" },
    { pref: "translateToSpanish", code: "es", label: "Spanish" },
    { pref: "translateToPortuguese", code: "pt", label: "Portuguese" },
    { pref: "translateToPolish", code: "pl", label: "Polish" },
    { pref: "translateToMaltese", code: "mt", label: "Maltese" }
  ];
  const ACADEMIC_TARGETS_BY_SOURCE = {
    en: ["ar", "he", "es", "mt", "pl", "pt", "ru", "ja"],
    ru: ["en", "ar", "he", "es", "pl", "pt", "ja"],
    ar: ["en", "pl", "ru"],
    yi: ["en", "ru"],
    es: ["en", "ru"],
    ld: ["es"],
    mt: [],
    fa: ["pl", "ru"],
    pl: ["en", "he", "ru"],
    pt: ["en", "es", "ru"],
    tr: ["en", "ar", "pl", "ru"],
    he: ["en", "ru"]
  };
  const ACADEMIC_WESTERN_SOURCES = [
    { pref: "translateFromEnglish", code: "en" },
    { pref: "translateFromYiddish", code: "yi" },
    { pref: "translateFromSpanish", code: "es" },
    { pref: "translateFromLadino", code: "ld" },
    { pref: "translateFromMaltese", code: "mt" },
    { pref: "translateFromPolish", code: "pl" },
    { pref: "translateFromPortuguese", code: "pt" },
    { pref: "turkish", code: "tr" }
  ];
  const WIKIPEDIA_DICTIONARY_TARGETS = [
    { pref: "translateToAmharic", code: "am" },
    { pref: "translateToAramaic", code: "arc" },
    { pref: "translateToArabic", code: "ar" },
    { pref: "translateToEnglish", code: "en" },
    { pref: "translateToHebrew", code: "he" },
    { pref: "translateToJapanese", code: "ja" },
    { pref: "translateToMaltese", code: "mt" },
    { pref: "translateToSpanish", code: "es" },
    { pref: "translateToPortuguese", code: "pt" },
    { pref: "translateToPolish", code: "pl" },
    { pref: "russianDicts", code: "ru" }
  ];
  const WIKIPEDIA_WESTERN_SOURCES = [
    { code: "en", label: "En" },
    { pref: "translateFromLadino", code: "lad", label: "Lad" },
    { pref: "translateFromPolish", code: "pl", label: "Pl" },
    { pref: "translateFromPortuguese", code: "pt", label: "Pt" },
    { pref: "translateFromSpanish", code: "es", label: "Es" },
    { pref: "translateFromMaltese", code: "mt", label: "Mt" }
  ];
  const WESTERN_SOURCE_TARGETS = [
    { pref: "translateFromEnglish", code: "en", label: "English" },
    { pref: "turkish", code: "tr", label: "Turkish" },
    { pref: "translateFromPolish", code: "pl", label: "Polish" },
    { pref: "translateFromMaltese", code: "mt", label: "Maltese" },
    { pref: "translateFromYiddish", code: "yi", label: "Yiddish" },
    { pref: "translateFromSpanish", code: "es", label: "Spanish" },
    { pref: "translateFromPortuguese", code: "pt", label: "Portuguese" },
    { pref: "translateFromLadino", code: "es", label: "Ladino" }
  ];
  const PROBE_TIMEOUT_MS = 3500;
  // Live provider pages keep their own origin for cookies and scripts, but cannot navigate the add-on window.
  const DIRECT_WEB_FRAME_SANDBOX = "allow-forms allow-scripts allow-same-origin";
  const GOOGLE_SEARCH_FRAME_HEADER_SUPPORT = {
    id: "google_search_frame_headers",
    regexFilter: "^https://www\\.google\\.com/search\\?.*",
    requestFilter: "https://www.google.com/*"
  };
  const YANDEX_SEARCH_FRAME_HEADER_SUPPORT = {
    id: "yandex_search_frame_headers",
    regexFilter: "^https://yandex\\.com/search\\?.*",
    requestFilter: "https://yandex.com/*"
  };
  const MARBLE_DICTIONARY_FRAME_HEADER_SUPPORT = {
    id: "marble_dictionary_frame_headers",
    regexFilter: "^https://marble\\.bible/dictionary(?:\\?.*)?$",
    requestFilter: "https://marble.bible/*"
  };
  const MORFIX_FRAME_HEADER_SUPPORT = {
    id: "morfix_frame_headers",
    regexFilter: "^https://www\\.morfix\\.co\\.il/[^/?#]+(?:\\?.*)?$",
    requestFilter: "https://www.morfix.co.il/*"
  };
  const IRIS_FRAME_HEADER_SUPPORT = {
    id: "iris_frame_headers",
    regexFilter: "^https://www\\.slovar\\.co\\.il/translate\\.php\\?.*",
    requestFilter: "https://www.slovar.co.il/*"
  };
  const BRITANNICA_FRAME_HEADER_SUPPORT = {
    id: "britannica_frame_headers",
    regexFilter: "^https://www\\.britannica\\.com/.*",
    requestFilter: "https://www.britannica.com/*"
  };
  const MEDIAWIKI_SCROLL_RULE = { toElementId: "firstHeading" };

  function ensureLegacyCore() {
    if (!global.com || !global.com.zeevbelkin || !global.com.zeevbelkin.alifAlef) {
      throw new Error("The legacy transliteration core is not available.");
    }
    return global.com.zeevbelkin.alifAlef;
  }

  function buildDirectSearchLink(options) {
    return {
      title: options.title,
      note: options.note,
      url: options.url,
      embedDirect: true,
      frameSandbox: options.frameSandbox,
      requiresFrameHeaderSupport: Boolean(options.requiresFrameHeaderSupport),
      scrollRule: options.scrollRule,
      probe: options.probe
    };
  }

  function cloneFrameHeaderSupportRule(rule) {
    return {
      id: rule.id,
      regexFilter: rule.regexFilter,
      requestFilter: rule.requestFilter
    };
  }

  function specialIframeSupportRules() {
    return [
      GOOGLE_SEARCH_FRAME_HEADER_SUPPORT,
      YANDEX_SEARCH_FRAME_HEADER_SUPPORT,
      MARBLE_DICTIONARY_FRAME_HEADER_SUPPORT,
      MORFIX_FRAME_HEADER_SUPPORT,
      IRIS_FRAME_HEADER_SUPPORT,
      BRITANNICA_FRAME_HEADER_SUPPORT
    ].map(cloneFrameHeaderSupportRule);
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
    return "https://translate.google.com/m?sl=" + sourceCode + "&tl=" + targetCode + "&q=" + encodeURIComponent(query);
  }

  function buildSyriacStudiesUrl(query) {
    return "http://www.assyrianlanguages.org/sureth/words.php?searchbox=" + encodeURIComponent(query) + "&option=3";
  }

  function buildYandexSearchUrl(query) {
    return "https://yandex.com/search?text=" + encodeURIComponent(query);
  }

  function buildAskUrl(query) {
    return "http://www.ask.com/web?q=" + encodeURIComponent('"' + query + '"');
  }

  function buildAnswersUrl(query) {
    return "http://www.answers.com/main/ntquery?s=" + encodeURIComponent(query) + "&gwp=13";
  }

  function buildBritannicaUrl(query) {
    return "https://www.britannica.com/search?query=" + encodeURIComponent(query);
  }

  function buildEolUrl(query) {
    return "http://www.eol.org/search?search_type=text&q=" + encodeURIComponent(query);
  }

  function buildUrbanDictionaryUrl(query) {
    return "http://www.urbandictionary.com/define.php?term=" + encodeURIComponent(query);
  }

  function buildEtymonlineUrl(query) {
    return "http://www.etymonline.com/index.php?search=" + encodeURIComponent(query);
  }

  function buildThesaurusUrl(query) {
    return "https://freethesaurus.net/s.php?q=" + encodeURIComponent(query);
  }

  function buildEtymologUrl(query) {
    return "http://etymolog.ruslang.ru/index.php?wholeword=checked&act=search" +
      "&vasmer=checked&chernykh=checked&vinogradov=checked&wordhist=checked" +
      "&novoe=checked&etymology=checked&word=" +
        escape(legacyUtils().unicodeConverter("windows-1251").ConvertFromUnicode(query));
  }

  function buildTwitterUrl(query) {
    return "https://twitter.com/search?q=" + encodeURIComponent(query);
  }

  function buildDaatUrl(query) {
    return "http://www.daat.ac.il/encyclopedia/value_menu.asp?text1=" + encodeURIComponent(query);
  }

  function buildWikiZnanieUrl(query) {
    return "http://www.wikiznanie.ru/ru-wz/index.php?title=Special%3ASearch&search=" +
      encodeURIComponent(query) + "&go=Go";
  }

  function buildEheUrl(query) {
    return "https://www.eleven.co.il/?mode=search&query=" + encodeURIComponent(query);
  }

  function buildAmharicDictionaryUrl(query) {
    return "http://www.amharicdictionary.com/index.aspx?EnglishText=&SearchEnglish=Search&AmharicText=" +
      encodeURIComponent(query);
  }

  function buildAncientLexiconsUrl(query, legacy) {
    return "https://www.2letterlookup.com/HebrewLexicon.php?word=" +
      encodeURIComponent(legacy.heb2lat(query)) + "&language=Heb";
  }

  function buildArRuUrl(query) {
    return "http://www.ar-ru.ru/slovar/index.php?SStr=" + encodeURIComponent(query);
  }

  function buildFasmerUrl(query) {
    return "http://starling.rinet.ru/cgi-bin/response.cgi" +
      "?root=%2Fusr%2Flocal%2Fshare%2Fstarling%2Fmorpho" +
      "&morpho=1" +
      "&basename=morpho\\vasmer\\vasmer" +
      "&first=1" +
      "&off=" +
      "&text_word=" + encodeURIComponent(query) +
      "&method_word=substring" +
      "&ic_word=on" +
      "&text_general=" +
      "&method_general=substring" +
      "&ic_general=on&text_origin=" +
      "&method_origin=substring" +
      "&ic_origin=on" +
      "&text_trubachev=" +
      "&method_trubachev=substring" +
      "&ic_trubachev=on" +
      "&text_editorial=" +
      "&method_editorial=substring" +
      "&ic_editorial=on" +
      "&text_pages=" +
      "&method_pages=substring" +
      "&ic_pages=on" +
      "&text_any=" +
      "&method_any=substring" +
      "&sort=word" +
      "&ic_any=on";
  }

  function buildIrisUrl(query, lang) {
    return "https://www.slovar.co.il/translate.php?word=" + encodeURIComponent(query) +
      "&nikud=1&lang=" + String(lang || 1);
  }

  function buildKizurUrl(query) {
    return "http://www.kizur.co.il/search_word.php?abbr=" + encodeURIComponent(query);
  }

  function buildMorfixUrl(query) {
    return "https://www.morfix.co.il/" + encodeURIComponent(query);
  }

  function buildPhoenicianDictionaryUrl(query) {
    return "http://canaanite.org/dictionary/index.php?q=" + encodeURIComponent(query) +
      "&search=Search&srch%5Badv%5D=all&srch%5Bby%5D=d&srch%5Bin%5D=-1&a=srch&d=18&sid=";
  }

  function buildPshitaUrl(query) {
    return "http://wikimedia.cet.ac.il/mediawiki/index.php?title=" + encodeURIComponent(query);
  }

  function buildMarbleDictionaryUrl(query) {
    return "https://marble.bible/dictionary?s=" + encodeURIComponent(query) + "&db=Hebrew";
  }

  function buildTwitterSearchUrl(query) {
    return "https://twitter.com/search?q=" + encodeURIComponent(query);
  }

  function buildMimaRequest(query) {
    return {
      body: "search=" + encodeURIComponent(query),
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "http://www.mima.co.il/search_result.php"
    };
  }

  function buildAcademicRequest(query, srcLang, dstLang) {
    return {
      method: "GET",
      url: "https://translate.academic.ru/" + encodeURIComponent(query) +
        "/" + srcLang + "/" + dstLang + "/"
    };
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
      body: "syriackey=" + encodeURIComponent(query) + "&stdkey=&language=syriac&search=Search",
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "https://www.assyrianlanguages.org/sureth/dosearch.php"
    };
  }

  function buildMediaWikiBaseUrl(domain, languageCode, apiBasePath) {
    const host = languageCode ? languageCode + "." + domain : domain;
    return "https://" + host + (apiBasePath || "");
  }

  function buildLegacyMediaWikiSearchUrl(baseUrl, query) {
    return baseUrl + "/index.php?title=Special%3ASearch&search=" + encodeURIComponent(query);
  }

  function buildLegacyRequestService(config) {
    const initialRequest = config.requestFactory(config.primaryQuery);

    return {
      note: config.primaryQuery,
      probe: {
        charset: config.charset,
        presenceRule: config.presenceRule,
        presenceRuleFactory: config.presenceRuleFactory,
        queries: config.queries,
        requestFactory: config.requestFactory,
        reuseResponse: Boolean(config.reuseResponse),
        responseType: config.responseType || "text",
        type: config.probeInFrame ? "direct-frame" : "legacy-request"
      },
      request: initialRequest,
      title: config.title,
      url: config.displayUrlFactory
        ? config.displayUrlFactory(config.primaryQuery, initialRequest)
        : initialRequest.url
    };
  }

  function buildLegacyRequestLink(config) {
    const initialRequest = config.requestFactory(config.primaryQuery);

    const link = {
      note: config.primaryQuery,
      probe: {
        charset: config.charset,
        displayUrlFactory: config.displayUrlFactory,
        presenceRule: config.presenceRule,
        presenceRuleFactory: config.presenceRuleFactory,
        queries: config.queries,
        requestFactory: config.requestFactory,
        reuseResponse: Boolean(config.reuseResponse),
        responseType: config.responseType || "text",
        type: config.probeInFrame ? "direct-frame" : "legacy-request"
      },
      scrollRule: config.scrollRule || null,
      title: config.title,
      url: config.displayUrlFactory
        ? config.displayUrlFactory(config.primaryQuery, initialRequest, "")
        : initialRequest.url
    };

    for (const property of ["charset", "embedDirect", "frameSandbox", "requiresFrameHeaderSupport"]) {
      if (Object.prototype.hasOwnProperty.call(config, property)) {
        link[property] = config[property];
      }
    }

    return link;
  }

  function buildIrisLink(primaryQuery, queries, lang) {
    return buildLegacyRequestLink({
      title: "Iris",
      primaryQuery: primaryQuery,
      queries: queries,
      requestFactory: function (candidate) {
        return {
          method: "GET",
          url: buildIrisUrl(candidate, lang)
        };
      },
      displayUrlFactory: function (_candidate, request) {
        return request.url + "#translation";
      },
      embedDirect: true,
      frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
      probeInFrame: true,
      requiresFrameHeaderSupport: true,
      presenceRule: {
        foundSelector: "#translation .word",
        readySelector: "#translation .splitter",
        waitMs: 10000
      },
      scrollRule: { toElementId: "translation", scrollCenter: true, zoom: 0.4 }
    });
  }

  function buildCustomMediaWikiLink(config) {
    return {
      note: config.primaryQuery,
      probe: {
        apiBaseUrl: config.apiBaseUrl,
        queries: config.queries,
        searchUrlFactory: config.searchUrlFactory,
        type: "mediawiki"
      },
      scrollRule: config.scrollRule || MEDIAWIKI_SCROLL_RULE,
      title: config.title,
      url: config.searchUrlFactory(config.primaryQuery)
    };
  }

  function buildLegacyUnicodeHtml(s) {
    const html = legacyUtils().html;
    var r = '<html><head><title>Unicode</title></head><body>';
    for (var i = 0; i < s.length; i++) {
      var cc = s.charCodeAt(i), c = s.charAt(i);
      if (cc == 0x20) {
        r += ' ';
        continue;
      }
      var h = cc.toString(16), hh = h;
      while (hh.length < 4) hh = '0' + hh;
      // http://www.fileformat.info/info/unicode/char/0985/index.htm
      r += "<a href='http://www.fileformat.info/info/unicode/char/" + hh + "'> " +
        html.encode(c) + " " + html.encode("&x" + h + ";") + "</a>";
    }
    r += "</body>";
    return r;
  }

  function buildUnicodeLink(text) {
    const html = buildLegacyUnicodeHtml(text);
    const url = "data:text/html;charset=utf-8," + encodeURIComponent(html);

    return {
      backUrl: url,
      embedDirect: true,
      note: text,
      probe: { type: "always" },
      title: "Unicode",
      url: url
    };
  }

  function googleQueryFor(model) {
    if (
      (model.script === "syr" || model.script === "phoen" || model.script === "impar") &&
      model.transliteration !== model.input
    ) {
      return model.transliteration;
    }
    return model.input;
  }

  function buildQueryCandidates(model, primaryQuery) {
    const variants = [primaryQuery];

    if (model.transliteration && model.transliteration !== primaryQuery) {
      variants.push(model.transliteration);
    }

    if (model.variants && model.variants.length) {
      variants.push.apply(variants, model.variants);
    }

    return AynAyn.uniqueStrings(variants).slice(0, 8);
  }

  function addAcademicSource(sources, code, queries, fallback) {
    if (sources.some(function (source) { return source.code === code; })) {
      return;
    }

    const normalizedQueries = providerUtils.ensureQueries(queries, fallback);
    if (normalizedQueries.length) {
      sources.push({ code: code, queries: normalizedQueries });
    }
  }

  function academicSourcesFor(model, preferences, legacy) {
    const query = googleQueryFor(model);
    const ordinaryQueries = buildQueryCandidates(model, query);
    const sources = [];

    if (model.script === "west") {
      addAcademicSource(sources, "en", ordinaryQueries, model.input);
      for (const source of ACADEMIC_WESTERN_SOURCES) {
        if (preferences[source.pref]) {
          addAcademicSource(sources, source.code, ordinaryQueries, model.input);
        }
      }
    } else if (model.script === "rus") {
      addAcademicSource(sources, "ru", ordinaryQueries, model.input);
    } else if (model.script === "arab") {
      addAcademicSource(sources, "ar", ordinaryQueries, model.input);
      if (preferences.translatePersian) {
        addAcademicSource(sources, "fa", ordinaryQueries, model.input);
      }
    } else if (model.script === "heb") {
      const hebrewQueries = providerUtils.filterQueries(model.variants, function (candidate) {
        return legacy.anyHeb(candidate);
      });
      addAcademicSource(sources, "he", hebrewQueries, model.input);
      if (preferences.translateFromYiddish) {
        addAcademicSource(sources, "yi", hebrewQueries, model.input);
      }
    } else if (
      (model.script === "syr" && preferences.translateSyriacAsHebrew) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew) ||
      model.script === "impar"
    ) {
      const hebrewQueries = providerUtils.filterQueries(model.variants, function (candidate) {
        return legacy.anyHeb(candidate);
      });
      addAcademicSource(sources, "he", hebrewQueries, null);
    }

    return sources;
  }

  function buildAcademicLinks(model, preferences, legacy) {
    if (!preferences.academic) {
      return [];
    }

    const links = [];
    for (const source of academicSourcesFor(model, preferences, legacy)) {
      const supportedTargets = ACADEMIC_TARGETS_BY_SOURCE[source.code] || [];
      for (const target of TRANSLATION_TARGETS) {
        if (!preferences[target.pref] || !supportedTargets.includes(target.code)) {
          continue;
        }

        links.push(
          buildLegacyRequestLink({
            title: "Academic(" + source.code + ">" + target.code + ")",
            primaryQuery: source.queries[0],
            queries: source.queries,
            requestFactory: function (candidate) {
              return buildAcademicRequest(candidate, source.code, target.code);
            },
            presenceRule: { notFoundString: "Ничего не найдено." },
            scrollRule: { toElementId: "article" }
          })
        );
      }
    }

    return links;
  }

  function dedupeTranslationSources(sources) {
    const seen = new Set();
    const result = [];

    for (const source of sources || []) {
      if (!source || !source.code || !source.query) {
        continue;
      }
      const key = source.code + "|" + AynAyn.normalizeText(source.query);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      result.push(source);
    }

    return result;
  }

  function translationSourcesFor(model, preferences) {
    const query = googleQueryFor(model);
    const sources = [];

    switch (model.script) {
      case "arab":
        if (preferences.translateFromArabic) {
          sources.push({ code: "ar", label: "Arabic", query: query });
        }
        if (preferences.translatePersian) {
          sources.push({ code: "fa", label: "Persian", query: query });
        }
        break;
      case "heb":
        sources.push({ code: "he", label: "Hebrew", query: query });
        break;
      case "syr":
        if (preferences.translateSyriacAsHebrew) {
          sources.push({ code: "he", label: "Hebrew", query: query });
        }
        break;
      case "phoen":
        if (preferences.translatePhoenicianAsHebrew) {
          sources.push({ code: "he", label: "Hebrew", query: query });
        }
        break;
      case "geez":
        sources.push({ code: "am", label: "Amharic", query: query });
        break;
      case "rus":
        sources.push({ code: "ru", label: "Russian", query: query });
        break;
      case "west":
        sources.push({ code: "auto", label: "Auto", query: query });
        for (const source of WESTERN_SOURCE_TARGETS) {
          if (preferences[source.pref]) {
            sources.push({
              code: source.code,
              label: source.label,
              query: query
            });
          }
        }
        break;
      default:
        sources.push({ code: "auto", label: "Auto", query: query });
        break;
    }

    return dedupeTranslationSources(sources);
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
      const hebrewStems = legacy.hebStemming({
        word: input,
        filteredOnly: true,
        hasSpaces: hasSpaces,
        tillShinDalethOnly: false,
        aramaicAlef: true
      });
      variants.push.apply(variants, hebrewStems);

      if (preferences.translateHebrewAsSyriac) {
        variants.push.apply(variants, legacy.heb2syr_dup(hebrewStems));
      }
    } else if (script === "syr") {
      if (preferences.translateSyriacAsHebrew) {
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
      }
    } else if (script === "phoen") {
      if (preferences.translatePhoenicianAsHebrew) {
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
      }
    } else if (script === "impar") {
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
    } else if (script === "geez" && preferences.translateToAmharic) {
      variants.push(legacy.filterOutOpts(transliteration));
    }

    return AynAyn.uniqueStrings(variants).slice(0, 12);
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
      ? legacy.filterOutOpts(legacy.transliterate(model.input, false, true))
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

  function buildClassicSourceLinks(model, preferences, legacy) {
    const allQueries = AynAyn.uniqueStrings([model.input].concat(model.variants || []));
    const hebrewQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return legacy.anyHeb(candidate);
      }),
      model.transliteration
    );
    const arabicQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return legacy.anyHejazi(candidate);
      }),
      model.input
    );
    const surethQueries = buildLegacySurethQueries(model, preferences, legacy);
    const geezQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return legacy.anyGeez(candidate);
      }),
      model.input
    );
    const phoenicianQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return providerUtils.hasPhoenician(candidate) || (legacy.anyPhoe && legacy.anyPhoe(candidate));
      }),
      model.input
    );
    const russianQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return legacy.anyRus(candidate);
      }),
      model.input
    );
    const links = [];
    const wantsHebrewDictionaries =
      model.script === "heb" ||
      (model.script === "syr" && preferences.translateSyriacAsHebrew) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew);

    if (wantsHebrewDictionaries && hebrewQueries.length) {
      if (preferences.russianDicts) {
        links.push(
          buildIrisLink(hebrewQueries[0], hebrewQueries, 1)
        );
      }

      links.push(
        buildLegacyRequestLink({
          title: "Ancient Lexicons",
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildAncientLexiconsUrl(candidate, legacy)
            };
          },
          presenceRule: {
            notFoundString: [
              "var LastWord = 0;",
              "var LastWord = -1;",
              "This site is temporally inaccessible."
            ]
          }
        })
      );

      links.push(
        buildLegacyRequestLink({
          title: "MARBLE(he>en)",
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: function () {
            return {
              method: "GET",
              timeoutMs: 10000,
              url: "https://marble.bible/searchIndex/SDBH-en-index-with-domain-gloss-pair.json"
            };
          },
          displayUrlFactory: buildMarbleDictionaryUrl,
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          requiresFrameHeaderSupport: true,
          responseType: "json",
          reuseResponse: true,
          presenceRule: {
            queryMatch: {
              collectionPath: "",
              valuePaths: ["word", "key", "alternateLemma"],
              resultPath: "word"
            }
          },
          embedDirect: true
        })
      );

      links.push(
        buildLegacyRequestLink({
          title: "Morfix",
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildMorfixUrl(candidate)
            };
          },
          displayUrlFactory: function (_candidate, request) {
            return request.url;
          },
          embedDirect: true,
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          probeInFrame: true,
          requiresFrameHeaderSupport: true,
          presenceRule: {
            foundSelector: 'article[id^="word-"]',
            notFoundString: [
              "לא נמצא תרגום",
              "מילה לא נמצאה",
              "Word or phrase not found",
              "Word not found."
            ],
            failureString: ["Service Unavailable", "Access denied", "HTTP ERROR 403", "Just a moment..."],
            notFoundOnTimeout: true,
            waitMs: 10000
          },
          scrollRule: { right: true, targetRetryIntervalMs: 50, targetTopMargin: 90, targetWaitMs: 10000, toSelector: 'article[id^="word-"] header', zoom: 0.17 }
        })
      );

      links.push(
        buildLegacyRequestLink({
          title: "Pshita",
          primaryQuery: hebrewQueries[0],
          queries: hebrewQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildPshitaUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: "אין עדיין טקסט בדף זה"
          }
        })
      );

      if (preferences.kitzur) {
        links.push(
          buildLegacyRequestLink({
            title: "Kitzur",
            primaryQuery: hebrewQueries[0],
            queries: hebrewQueries,
            requestFactory: function (candidate) {
              return {
                method: "GET",
                url: buildKizurUrl(candidate)
              };
            },
            presenceRule: {
              notFoundString: "לא נמצאו קיצורים לערך"
            },
            scrollRule: { right: true, toClassName: "sr_results_title" }
          })
        );
      }
    }

    if (surethQueries.length) {
      links.push(
        buildLegacyRequestLink({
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
      );

      if (preferences.translateSyriacAsHebrew && hebrewQueries.length) {
        links.push(
          buildLegacyRequestLink({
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
    }

    if (model.script === "phoen" && phoenicianQueries.length) {
      links.push(
        buildLegacyRequestLink({
          title: "Phoenician",
          primaryQuery: phoenicianQueries[0],
          queries: phoenicianQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildPhoenicianDictionaryUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: "No matches."
          }
        })
      );
    }

    if (model.script === "geez" && geezQueries.length) {
      links.push(
        buildLegacyRequestLink({
          title: "Amharic(E)",
          primaryQuery: geezQueries[0],
          queries: geezQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildAmharicDictionaryUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "was not found.",
              "You may log in to avoid the captchas"
            ]
          },
          scrollRule: { toElementId: "adBanner", timeoutMs: 1500 }
        })
      );
    }

    if (model.script === "arab" && preferences.russianDicts && arabicQueries.length) {
      links.push(
        buildLegacyRequestLink({
          title: "ar-ru",
          primaryQuery: arabicQueries[0],
          queries: arabicQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildArRuUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "Не найдено ничего",
              "Access denied"
            ]
          },
          scrollRule: { zoom: 0.2 }
        })
      );
    }

    if (model.script === "rus" && russianQueries.length) {
      links.push(
        buildLegacyRequestLink({
          title: "Fasmer",
          primaryQuery: russianQueries[0],
          queries: russianQueries,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildFasmerUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "No records found.",
              "The database server is temporarily inaccessible.",
              "Sorry, the server may be busy"
            ]
          },
          scrollRule: { toTagName: "h3" }
        })
      );

      if (preferences.translateToHebrew) {
        links.push(
          buildIrisLink(russianQueries[0], russianQueries, 2)
        );
      }
    }

    return {
      title: "Classic Sources",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildQuickLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.answers_com) {
      links.push(
        buildLegacyRequestLink({
          title: "Answers",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildAnswersUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "It's not in our massive collection of Answers - and we couldn't find it on the web either!",
              "Did You Mean:",
              "Check your spelling.",
              "Try more general keywords.",
              "page not found"
            ]
          },
          scrollRule: { toElementId: "resultsFor" }
        })
      );
    }

    if (preferences.google_search) {
      links.push(
        buildDirectSearchLink({
          title: "Google Search",
          note: query,
          url: buildGoogleSearchUrl(query),
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          requiresFrameHeaderSupport: true,
          scrollRule: { toElementId: "resultStats" },
          probe: {
            type: "google-search",
            queries: queryCandidates,
            presenceRule: {
              notFoundString: "did not match any documents."
            }
          }
        })
      );
      if (model.transliteration !== model.input && model.script !== "syr") {
        links.push(
          buildDirectSearchLink({
            title: "Google Search (transliteration)",
            note: model.transliteration,
            url: buildGoogleSearchUrl(model.transliteration),
            frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
            requiresFrameHeaderSupport: true,
            scrollRule: { toElementId: "resultStats" },
            probe: {
              type: "google-search",
              queries: buildQueryCandidates(model, model.transliteration),
              presenceRule: {
                notFoundString: "did not match any documents."
              }
            }
          })
        );
      }
    }

    if (preferences.google_books) {
      links.push(
        buildDirectSearchLink({
          title: "Google Books",
          note: query,
          url: buildGoogleBooksUrl(query),
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          requiresFrameHeaderSupport: true,
          probe: {
            type: "google-books",
            queries: queryCandidates,
            presenceRule: {
              notFoundString: [
                "No standard web pages containing all your search terms were found.",
                "did not match any documents.",
                "No results found for",
                "did not match any book results."
              ]
            }
          }
        })
      );
    }

    if (preferences.ask) {
      links.push(
        buildLegacyRequestLink({
          title: "Ask",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildAskUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: "did not match with any Web results."
          },
          scrollRule: { toElementId: "zoomTop" }
        })
      );
    }

    if (preferences.wolframalpha) {
      links.push({
        title: "WolframAlpha",
        note: query,
        url: buildWolframUrl(query),
        scrollRule: { toElementId: "iAssum" },
        probe: {
          type: "always"
        }
      });
    }

    const useYandexSearch =
      preferences.yandex_search ||
      (preferences.yandex_search_cyr && model.script === "rus");

    if (useYandexSearch) {
      links.push(
        buildDirectSearchLink({
          title: "Yandex Search",
          note: query,
          url: buildYandexSearchUrl(query),
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          requiresFrameHeaderSupport: true,
          probe: {
            type: "always"
          }
        })
      );
    }

    return {
      title: "Quick Links",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildLanguageLinks(model, preferences, legacy) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.thesaurus) {
      links.push(
        buildLegacyRequestLink({
          title: "Thesaurus",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildThesaurusUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "Displaying 0 match and 0 supplemental result for",
              "The page is unavailable.",
              "Fatal error"
            ]
          },
          scrollRule: { toClassName: "me-tag" }
        })
      );
    }

    if (preferences.etymonline && model.script === "west") {
      links.push(
        buildLegacyRequestLink({
          title: "Etymonline",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildEtymonlineUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "No matching terms found",
              "No results were found for"
            ]
          },
          scrollRule: { toElementId: "dictionary" }
        })
      );
    }

    if (preferences.etymolog) {
      links.push(
        buildLegacyRequestLink({
          title: "Etymolog",
          primaryQuery: query,
          queries: queryCandidates,
          charset: "windows-1251",
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildEtymologUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "Ничего не найдено",
              "mysql_connect"
            ]
          },
          scrollRule: { toTagName: "hr" }
        })
      );
    }

    if (preferences.urbandictionary) {
      links.push(
        buildLegacyRequestLink({
          title: "U.D.",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildUrbanDictionaryUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "isn't defined",
              "No definitions found for"
            ]
          },
          scrollRule: { toClassName: "items-start" }
        })
      );
    }

    links.push.apply(links, buildAcademicLinks(model, preferences, legacy));

    return {
      title: "Language",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildBioLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.eolife) {
      links.push(
        buildLegacyRequestLink({
          title: "EOL",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildEolUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "No search results were found",
              "0 results for"
            ]
          },
          scrollRule: { toElementId: "page-content" }
        })
      );
    }

    if (preferences.wikiSpecies) {
      links.push(
        buildCustomMediaWikiLink({
          title: "WiSp",
          primaryQuery: query,
          queries: queryCandidates,
          apiBaseUrl: "https://species.wikimedia.org/w",
          searchUrlFactory: function (candidate) {
            return buildLegacyMediaWikiSearchUrl("https://species.wikimedia.org/w", candidate);
          }
        })
      );
    }

    return {
      title: "Bio",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildHebrewLinks(model, preferences) {
    const query = model.input;
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.mima) {
      links.push(
        buildLegacyRequestLink({
          title: "מימה",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: buildMimaRequest,
          presenceRule: {
            foundString: "fact_page.php",
            dontHtml2text: true
          },
          scrollRule: { toLinkHref: "song_letter.php?let=%D7%AA" }
        })
      );
    }

    if (preferences.daat) {
      links.push(
        buildLegacyRequestLink({
          title: "דעת",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildDaatUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: "עדיין אינו מופיע באנציקלופדיה"
          }
        })
      );
    }

    if (preferences.ehe) {
      links.push(
        buildLegacyRequestLink({
          title: "ЭЕЭ",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildEheUrl(candidate)
            };
          },
          presenceRule: {
            foundString: "href=/article/",
            dontHtml2text: true
          },
          scrollRule: { toLinkPrefix: "/letter/192" }
        })
      );
    }

    return {
      title: "Heb/Isr",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildSocialLinks(model, preferences) {
    const query = googleQueryFor(model);
    const links = [];

    if (preferences.twitter) {
      links.push({
        title: "Twitter",
        note: query,
        url: buildTwitterSearchUrl(query),
        probe: {
          type: "always"
        }
      });
    }

    return {
      title: "Social",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildLyricsLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.lyricsWikia) {
      links.push(
        buildCustomMediaWikiLink({
          title: "LyricsWikia",
          primaryQuery: query,
          queries: queryCandidates,
          apiBaseUrl: "https://lyrics.wikia.com",
          searchUrlFactory: function (candidate) {
            return buildLegacyMediaWikiSearchUrl("https://lyrics.wikia.com", candidate);
          }
        })
      );
    }

    return {
      title: "Lyrics",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildFunnyLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.lurkmore) {
      links.push(
        buildCustomMediaWikiLink({
          title: "Lurkmore",
          primaryQuery: query,
          queries: queryCandidates,
          apiBaseUrl: "https://lurkmore.to",
          searchUrlFactory: function (candidate) {
            return buildLegacyMediaWikiSearchUrl("https://lurkmore.to", candidate);
          }
        })
      );
    }

    return {
      title: "Funny",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildEncyclopediaLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.britannica && model.script === "west") {
      links.push(
        buildLegacyRequestLink({
          title: "Britannica",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildBritannicaUrl(candidate)
            };
          },
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          requiresFrameHeaderSupport: true,
          presenceRule: {
            notFoundString: [
              "There are currently no results related to your search"
            ]
          }
        })
      );
    }

    if (preferences.wikiznanie) {
      links.push(
        buildLegacyRequestLink({
          title: "ВикиЗнание",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildWikiZnanieUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
              "Соответствий запросу не найдено.",
              "Отображение 0-0 из 0 совпадений по запросу",
              "Нет совпадений в названиях статей",
              "Нет совпадений в текстах страниц",
              "Нет совпадений в тексте статей"
            ]
          },
          scrollRule: MEDIAWIKI_SCROLL_RULE
        })
      );
    }

    return {
      title: "Enc-as",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildTranslationLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const sources = translationSourcesFor(model, preferences);
    const links = [];

    for (const source of sources) {
      for (const target of TRANSLATION_TARGETS) {
        if (!preferences[target.pref] || target.code === source.code) {
          continue;
        }

        links.push({
          title: "Google " + source.label + ">" + target.label,
          note: source.query,
          url: buildTranslateUrl(source.query, source.code, target.code),
          scrollRule: { toElementId: "gt-text-c", right: true },
          probe: {
            type: "google-translate",
            queries: [source.query],
            sourceCode: source.code,
            targetCode: target.code,
            presenceRule: {
              notFoundString: [
                "We are not yet able to translate from"
              ]
            }
          }
        });
      }
    }

    if (
      preferences.translateToAramaic ||
      model.script === "syr" ||
      model.script === "arab" ||
      (model.script === "heb" && preferences.translateHebrewAsSyriac) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew) ||
      (model.script === "west" && (preferences.translateToArabic || preferences.translateToAramaic))
    ) {
      links.push(
        buildLegacyRequestLink({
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
      );
    }

    return {
      title: "Translation",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function wikipediaDictionarySources(model, preferences, legacy) {
    const hasSpaces = /\s/.test(model.input);
    const sources = [];

    if (model.script === "west") {
      for (const source of WIKIPEDIA_WESTERN_SOURCES) {
        if (!source.pref || preferences[source.pref]) {
          sources.push({
            code: source.code,
            label: source.label,
            queries: [model.input]
          });
        }
      }
    } else if (model.script === "rus") {
      sources.push({
        code: "ru",
        label: "Ru",
        queries: [model.input]
      });
    } else if (model.script === "heb") {
      const queries = AynAyn.uniqueStrings(legacy.hebStemming({
        word: model.input,
        filteredOnly: true,
        hasSpaces: hasSpaces,
        tillShinDalethOnly: true,
        aramaicAlef: true
      }));
      if (queries.length) {
        sources.push({
          code: "he",
          label: "He",
          queries: queries
        });
      }
    } else if (model.script === "arab" && preferences.translateFromArabic) {
      const queries = AynAyn.uniqueStrings(legacy.arStemming(model.input, false, hasSpaces));
      if (queries.length) {
        sources.push({
          code: "ar",
          label: "Ar",
          queries: queries
        });
      }
    }

    return sources;
  }

  function buildWikipediaDictionaryLinks(model, preferences, legacy) {
    const links = [];

    if (!preferences.wiki_as_adictionary) {
      return {
        title: "Translation",
        links: links
      };
    }

    const sources = wikipediaDictionarySources(model, preferences, legacy);
    for (const source of sources) {
      for (const target of WIKIPEDIA_DICTIONARY_TARGETS) {
        if (!preferences[target.pref] || target.code === source.code) {
          continue;
        }

        links.push({
          title: "Wiki(" + source.label + ">" + target.code + ")",
          note: source.queries[0],
          url: buildMediaWikiSearchUrl("wikipedia.org", target.code, source.queries[0]),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "wikipedia-langlink",
            queries: source.queries,
            sourceLanguageCode: source.code,
            targetLanguageCode: target.code
          }
        });
      }
    }

    return {
      title: "Translation",
      // These share a provisional target search URL, but each source language
      // has a distinct legacy langlink probe and must stay visible.
      links: links
    };
  }

  function buildWikiLinks(model, preferences) {
    const query = googleQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    for (const wiki of WIKIPEDIA_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikipedia.org", wiki.code, query),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wikipedia.org",
            languageCode: wiki.code,
            queries: queryCandidates
          }
        });
      }
    }

    for (const wiki of WIKTIONARY_LANGS) {
      if (wiki.enabled(preferences)) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wiktionary.org", wiki.code, query),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wiktionary.org",
            languageCode: wiki.code,
            queries: queryCandidates
          }
        });
      }
    }

    for (const wiki of WIKISOURCE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikisource.org", wiki.code, query),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wikisource.org",
            languageCode: wiki.code,
            queries: queryCandidates
          }
        });
      }
    }

    for (const wiki of WIKIQUOTE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikiquote.org", wiki.code, query),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wikiquote.org",
            languageCode: wiki.code,
            queries: queryCandidates
          }
        });
      }
    }

    for (const wiki of WIKIVOYAGE_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: query,
          url: buildMediaWikiSearchUrl("wikivoyage.org", wiki.code, query),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wikivoyage.org",
            languageCode: wiki.code,
            queries: queryCandidates
          }
        });
      }
    }

    return {
      title: "Wikimedia",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildModel(input, preferences) {
    const legacy = ensureLegacyCore();
    const normalizedInput = AynAyn.normalizeText(input);
    const metrics = legacy.calcTextMetrics(normalizedInput);
    const script = providerUtils.detectScript(metrics);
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
    model.variants = variants;
    const groups = preferences.translate
      ? [
          buildQuickLinks(model, preferences),
          buildLanguageLinks(model, preferences, legacy),
          buildBioLinks(model, preferences),
          buildHebrewLinks(model, preferences),
          buildClassicSourceLinks(model, preferences, legacy),
          buildSocialLinks(model, preferences),
          buildLyricsLinks(model, preferences),
          buildFunnyLinks(model, preferences),
          buildEncyclopediaLinks(model, preferences),
          buildTranslationLinks(model, preferences),
          buildWikipediaDictionaryLinks(model, preferences, legacy),
          buildWikiLinks(model, preferences)
        ].filter(function (group) {
          return group.links.length > 0;
        })
      : [];

    if (preferences.showUnicode) {
      groups.unshift({
        title: "Tools",
        links: [buildUnicodeLink(normalizedInput)]
      });
    }

    const notes = [];
    if (script === "syr" && transliteration !== normalizedInput) {
      notes.push("Syriac web lookups use the Hebrew transliteration because most public search providers do not support Syriac search well.");
    }
    if (script === "phoen" && preferences.translatePhoenicianAsHebrew && transliteration !== normalizedInput) {
      notes.push("Phoenician lookups use the Hebrew transliteration when the Phoenician compatibility option is enabled.");
    }
    if (script === "impar" && transliteration !== normalizedInput) {
      notes.push("Imperial Aramaic lookups use the Hebrew transliteration because public web dictionaries generally do not index the original script.");
    }
    if (script === "geez") {
      notes.push("Ge'ez / Ethiopic queries are sent directly; transliteration is still shown for comparison.");
    }
    if (!preferences.translate) {
      notes.push("Online lookup services are disabled in the Other options tab.");
    }
    return Object.assign(model, {
      parts: parts,
      groups: groups,
      notes: notes
    });
  }

  function legacyUtils() {
    return global.com && global.com.zeevbelkin && global.com.zeevbelkin.utils
      ? global.com.zeevbelkin.utils
      : null;
  }

  function responseMatchesLegacyRule(response, rule, query) {
    if (!rule) {
      return true;
    }

    if (rule.queryMatch) {
      return providerUtils.responseMatchesQuery(response, rule.queryMatch, query);
    }

    const utils = legacyUtils();
    const responseText = typeof response === "string" ? response : JSON.stringify(response);
    const normalizedText = utils && utils.reduceSpaces
      ? utils.reduceSpaces(responseText)
      : String(responseText || "").replace(/\s+/g, " ").trim();

    let found = rule.notFoundString || !rule.foundString;

    if (rule.notFoundString) {
      if (typeof rule.notFoundString === "string") {
        found = normalizedText.indexOf(rule.notFoundString) < 0;
      } else {
        for (let index = 0; index < rule.notFoundString.length; index += 1) {
          found = normalizedText.indexOf(rule.notFoundString[index]) < 0;
          if (!found) {
            break;
          }
        }
      }
    }

    if (!found && rule.foundString) {
      const textForFound = rule.dontHtml2text || !utils || !utils.html2text
        ? normalizedText
        : utils.html2text(normalizedText);

      found = textForFound.indexOf(rule.foundString) >= 0;
    }

    return found;
  }

  async function fetchWithTimeout(url, responseType) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(function () {
          controller.abort();
        }, PROBE_TIMEOUT_MS)
      : 0;

    try {
      const response = await fetch(url, {
        credentials: "omit",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error("Unexpected response status " + String(response.status));
      }

      if (responseType === "json") {
        return response.json();
      }

      return response.text();
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  function fetchTextRequestWithLegacyCharset(request, headers, charset, timeoutMs) {
    return new Promise(function (resolve, reject) {
      const xhr = new XMLHttpRequest();
      let settled = false;

      function finish(callback, value) {
        if (settled) {
          return;
        }
        settled = true;
        callback(value);
      }

      xhr.open(request.method || "GET", request.url, true);
      xhr.timeout = timeoutMs;
      for (const headerName of Object.keys(headers)) {
        xhr.setRequestHeader(headerName, headers[headerName]);
      }
      xhr.overrideMimeType("text/html; charset=" + charset);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          finish(resolve, xhr.responseText);
        } else {
          finish(reject, new Error("Unexpected response status " + String(xhr.status)));
        }
      };
      xhr.onerror = function () {
        finish(reject, new Error("Legacy charset request failed"));
      };
      xhr.ontimeout = function () {
        finish(reject, new Error("Legacy charset request timed out"));
      };
      xhr.onabort = function () {
        finish(reject, new Error("Legacy charset request aborted"));
      };
      xhr.send(request.body);
    });
  }

  async function fetchRequestWithTimeout(request, responseType, charset) {
    const normalizedRequest = Object.assign(
      {
        method: "GET"
      },
      request || {}
    );
    const effectiveTimeoutMs = Number.isFinite(normalizedRequest.timeoutMs) && normalizedRequest.timeoutMs > 0
      ? normalizedRequest.timeoutMs
      : PROBE_TIMEOUT_MS;
    const headers = Object.assign({}, normalizedRequest.headers || {});

    if (normalizedRequest.contentType && !headers["Content-Type"]) {
      headers["Content-Type"] = normalizedRequest.contentType;
    }

    if (responseType === "text" && charset) {
      return fetchTextRequestWithLegacyCharset(normalizedRequest, headers, charset, effectiveTimeoutMs);
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(function () {
          controller.abort();
        }, effectiveTimeoutMs)
      : 0;

    try {
      const response = await fetch(normalizedRequest.url, {
        body: normalizedRequest.body,
        credentials: "omit",
        headers: headers,
        method: normalizedRequest.method || "GET",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error("Unexpected response status " + String(response.status));
      }

      if (responseType === "json") {
        return response.json();
      }

      return response.text();
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  function createEmbeddedHtmlUrl(html, baseUrl, scrollRule) {
    const baseTag = "<base href=\"" + AynAyn.escapeHtml(baseUrl) + "\">";
    const scrollScript = global.AynAynScrollRules.buildScrollRuleScript(scrollRule);
    const htmlText = String(html || "");
    const safeHtmlText = providerUtils.stripEmbeddedScripts(htmlText);
    const withBase = /<head[^>]*>/i.test(safeHtmlText)
      ? safeHtmlText.replace(/<head([^>]*)>/i, "<head$1>" + baseTag + scrollScript)
      : "<html><head>" + baseTag + scrollScript + "</head><body>" + safeHtmlText + "</body></html>";

    return "data:text/html;charset=utf-8," + encodeURIComponent(withBase);
  }

  function buildProbeSuccess(service, url, query, status, sourceUrl) {
    return {
      status: status || "found",
      sourceUrl: sourceUrl || service.sourceUrl || service.url,
      url: url || service.url,
      query: query || "",
      title: service.title
    };
  }

  function buildProbeFailure(status) {
    return {
      status: status
    };
  }

  async function probeGoogleLike(service, buildUrl, notFoundTexts) {
    const queries = service.probe && service.probe.queries ? service.probe.queries : [service.note];
    const presenceRule = service.probe && service.probe.presenceRule ? service.probe.presenceRule : notFoundTexts;
    let hadResponse = false;

    for (const query of queries) {
      const url = buildUrl(query);

      try {
        const text = await fetchWithTimeout(url, "text");
        hadResponse = true;

        if (responseMatchesLegacyRule(text, presenceRule)) {
          return buildProbeSuccess(service, url, query);
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (hadResponse) {
      return buildProbeFailure("not_found");
    }

    return buildProbeFailure("probe_failed");
  }

  async function probeMediaWiki(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const languageCode = probe.languageCode;
    const domain = probe.domain;
    const apiBaseUrl = probe.apiBaseUrl || buildMediaWikiBaseUrl(domain, languageCode, "/w");
    let hadResponse = false;

    for (const query of queries) {
      try {
        const titlesData = await fetchWithTimeout(
          apiBaseUrl + "/api.php?format=json&action=query&redirects=1&prop=info&inprop=url&titles=" + encodeURIComponent(query),
          "json"
        );
        hadResponse = true;
        const pages = titlesData && titlesData.query ? titlesData.query.pages : null;
        const redirects = titlesData && titlesData.query && titlesData.query.redirects
          ? titlesData.query.redirects
          : [];
        const displayUrl = probe.searchUrlFactory
          ? probe.searchUrlFactory(query)
          : buildMediaWikiSearchUrl(domain, languageCode, query);

        if (pages) {
          for (const pageId in pages) {
            if (Object.prototype.hasOwnProperty.call(pages, pageId) && Number(pageId) >= 0) {
              const page = pages[pageId];
              const resolvedUrl = redirects.length && page && page.fullurl ? page.fullurl : displayUrl;
              return buildProbeSuccess(service, resolvedUrl, query);
            }
          }
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    for (const query of queries) {
      try {
        const searchData = await fetchWithTimeout(
          apiBaseUrl + "/api.php?format=json&action=query&list=search&srsearch=" + encodeURIComponent(query),
          "json"
        );
        hadResponse = true;
        const matches = searchData && searchData.query && searchData.query.search ? searchData.query.search : [];
        const displayUrl = probe.searchUrlFactory
          ? probe.searchUrlFactory(query)
          : buildMediaWikiSearchUrl(domain, languageCode, query);

        if (matches.length > 0) {
          return buildProbeSuccess(service, displayUrl, query);
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (!hadResponse) {
      return buildProbeFailure("probe_failed");
    }

    return buildProbeFailure("not_found");
  }

  async function probeWikipediaLanglink(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const sourceLanguageCode = probe.sourceLanguageCode;
    const targetLanguageCode = probe.targetLanguageCode;
    const apiBaseUrl = buildMediaWikiBaseUrl("wikipedia.org", sourceLanguageCode, "/w");
    let hadResponse = false;

    for (const query of queries) {
      try {
        const data = await fetchWithTimeout(
          apiBaseUrl + "/api.php?format=json&action=query&redirects=1&prop=langlinks&lllimit=max&llprop=url&titles=" + encodeURIComponent(query),
          "json"
        );
        hadResponse = true;
        const pages = data && data.query ? data.query.pages : null;

        if (!pages) {
          continue;
        }

        for (const pageId in pages) {
          if (!Object.prototype.hasOwnProperty.call(pages, pageId)) {
            continue;
          }
          const langlinks = pages[pageId] && pages[pageId].langlinks ? pages[pageId].langlinks : [];
          for (const langlink of langlinks) {
            if (langlink && langlink.lang === targetLanguageCode && langlink.url) {
              return buildProbeSuccess(service, langlink.url, query);
            }
          }
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    return buildProbeFailure(hadResponse ? "not_found" : "probe_failed");
  }

  async function probeLegacyRequest(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const responseType = probe.responseType || "text";
    const charset = probe.charset || "";
    const responseCache = new Map();
    let hadResponse = false;

    for (const query of queries) {
      const request = probe.requestFactory(query);
      const cacheKey = JSON.stringify([
        responseType,
        charset,
        request.method || "GET",
        request.url || "",
        request.body || "",
        request.contentType || "",
        request.headers || {}
      ]);

      try {
        let responsePromise = probe.reuseResponse ? responseCache.get(cacheKey) : null;
        if (!responsePromise) {
          responsePromise = fetchRequestWithTimeout(request, responseType, charset);
          if (probe.reuseResponse) {
            responseCache.set(cacheKey, responsePromise);
          }
        }

        const response = await responsePromise;
        const text = responseType === "text" ? response : "";
        hadResponse = true;
        const presenceRule = probe.presenceRuleFactory
          ? probe.presenceRuleFactory(query, request, response)
          : probe.presenceRule;
        const queryMatch = presenceRule && presenceRule.queryMatch
          ? providerUtils.findResponseQueryMatch(response, presenceRule.queryMatch, query)
          : null;
        const found = presenceRule && presenceRule.queryMatch
          ? Boolean(queryMatch)
          : responseMatchesLegacyRule(response, presenceRule, query);

        if (found) {
          const resolvedQuery = queryMatch && presenceRule.queryMatch.resultPath
            ? providerUtils.valueAtPath(queryMatch, presenceRule.queryMatch.resultPath) || query
            : query;
          const displayUrl = probe.displayUrlFactory
            ? probe.displayUrlFactory(resolvedQuery, request, response)
            : responseType === "text"
              ? createEmbeddedHtmlUrl(text, request.url, service.scrollRule)
              : request.url;
          return buildProbeSuccess(service, displayUrl, resolvedQuery, undefined, request.url);
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (hadResponse) {
      return buildProbeFailure("not_found");
    }

    return buildProbeFailure("probe_failed");
  }

  async function probeGoogleTranslate(service) {
    const probe = service.probe || {};
    const query = (probe.queries && probe.queries[0]) || service.note || "";
    const url = buildTranslateUrl(query, probe.sourceCode || "auto", probe.targetCode || "en");

    try {
      const text = await fetchWithTimeout(url, "text");
      if (!responseMatchesLegacyRule(text, probe.presenceRule)) {
        return buildProbeFailure("not_found");
      }
      return buildProbeSuccess(service, url, query);
    } catch (error) {
      return buildProbeFailure("probe_failed");
    }
  }

  async function resolveService(service) {
    const probe = service && service.probe ? service.probe : null;

    if (!probe || probe.type === "always") {
      return buildProbeSuccess(service, service.url, service.note || "");
    }

    if (probe.type === "google-search") {
      return probeGoogleLike(service, buildGoogleSearchUrl, {
        notFoundString: "did not match any documents."
      });
    }

    if (probe.type === "google-books") {
      return probeGoogleLike(service, buildGoogleBooksUrl, {
        notFoundString: [
          "No standard web pages containing all your search terms were found.",
          "did not match any documents.",
          "No results found for",
          "did not match any book results."
        ]
      });
    }

    if (probe.type === "google-translate") {
      return probeGoogleTranslate(service);
    }

    if (probe.type === "wikipedia-langlink") {
      return probeWikipediaLanglink(service);
    }

    if (probe.type === "mediawiki") {
      return probeMediaWiki(service);
    }

    if (probe.type === "legacy-request") {
      return probeLegacyRequest(service);
    }

    return buildProbeSuccess(service, service.url, service.note || "", "unknown");
  }

  global.AynAynProviders = {
    buildModel: buildModel,
    resolveService: resolveService,
    specialIframeSupportRules: specialIframeSupportRules
  };
})(typeof window !== "undefined" ? window : self);
