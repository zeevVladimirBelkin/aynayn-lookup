(function (global) {
  const providerUtils = global.AynAynProviderUtils;
  if (!providerUtils) {
    throw new Error("The provider utilities module is not available.");
  }
  const providerNetwork = global.AynAynProviderNetwork;
  if (!providerNetwork) {
    throw new Error("The provider network module is not available.");
  }
  const wikiProviders = global.AynAynWikiProviders;
  if (!wikiProviders) {
    throw new Error("The wiki provider module is not available.");
  }
  const academicProviders = global.AynAynAcademicProviders;
  if (!academicProviders) {
    throw new Error("The Academic provider module is not available.");
  }
  const googleProviders = global.AynAynGoogleProviders;
  if (!googleProviders) {
    throw new Error("The Google provider module is not available.");
  }
  const geezProviders = global.AynAynGeezProviders;
  if (!geezProviders) {
    throw new Error("The Ge'ez provider module is not available.");
  }
  const glosbeProviders = global.AynAynGlosbeProviders;
  if (!glosbeProviders) {
    throw new Error("The Glosbe provider module is not available.");
  }
  const qamoosProviders = global.AynAynQamoosProviders;
  if (!qamoosProviders) {
    throw new Error("The Qamoos provider module is not available.");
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

  // Live provider pages keep their own origin for cookies and scripts, but cannot navigate the add-on window.
  const DIRECT_WEB_FRAME_SANDBOX = "allow-forms allow-scripts allow-same-origin";
  const YANDEX_SEARCH_FRAME_HEADER_SUPPORT = {
    id: "yandex_search_frame_headers",
    regexFilter: "^https://yandex\\.com/search\\?.*",
    requestFilter: "https://yandex.com/*"
  };
  const ANSWERS_FRAME_HEADER_SUPPORT = {
    id: "answers_frame_headers",
    regexFilter: "^https://www\\.answers\\.com/search\\?.*",
    requestFilter: "https://www.answers.com/*"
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
    return googleProviders.frameHeaderSupportRules().concat(
      glosbeProviders.frameHeaderSupportRules(),
      [
        YANDEX_SEARCH_FRAME_HEADER_SUPPORT,
        ANSWERS_FRAME_HEADER_SUPPORT,
        MARBLE_DICTIONARY_FRAME_HEADER_SUPPORT,
        MORFIX_FRAME_HEADER_SUPPORT,
        IRIS_FRAME_HEADER_SUPPORT,
        BRITANNICA_FRAME_HEADER_SUPPORT
      ].map(cloneFrameHeaderSupportRule)
    );
  }

  function buildWolframUrl(query) {
    return "https://www.wolframalpha.com/input?i=" + encodeURIComponent(query);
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
    return "https://www.answers.com/search?q=" + encodeURIComponent(query);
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
        escape(global.com.zeevbelkin.utils.unicodeConverter("windows-1251").ConvertFromUnicode(query));
  }

  function buildTwitterUrl(query) {
    return "https://twitter.com/search?q=" + encodeURIComponent(query);
  }

  function buildDaatUrl(query) {
    return "http://www.daat.ac.il/encyclopedia/value_menu.asp?text1=" + escape(query);
  }

  function buildEheUrl(query) {
    return "https://www.eleven.co.il/?mode=search&query=" + encodeURIComponent(query);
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

  function buildIrisLink(primaryQuery, queries, lang) {
    return providerNetwork.buildLegacyRequestLink({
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

  function buildLegacyUnicodeHtml(s) {
    const html = global.com.zeevbelkin.utils.html;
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

  function primaryQueryFor(model) {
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
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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

      links.push.apply(links, wikiProviders.buildClassicSourceLinks(hebrewQueries));

      if (preferences.kitzur) {
        links.push(
          providerNetwork.buildLegacyRequestLink({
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
      );

      if (preferences.translateSyriacAsHebrew && hebrewQueries.length) {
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
    }

    if (model.script === "phoen" && phoenicianQueries.length) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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

    links.push.apply(
      links,
      geezProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    if (model.script === "arab" && preferences.russianDicts && arabicQueries.length) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.answers_com) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Answers",
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildAnswersUrl(candidate)
            };
          },
          embedDirect: true,
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          probeInFrame: true,
          requiresFrameHeaderSupport: true,
          presenceRule: {
            foundSelector: ".between-results a[href]",
            notFoundString: "Hmm... looks like we couldn’t find an answer.",
            waitMs: 10000
          },
          scrollRule: { toSelector: ".between-results" }
        })
      );
    }

    links.push.apply(
      links,
      googleProviders.buildSearchLinks(
        model,
        preferences,
        query,
        queryCandidates,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    if (preferences.ask) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.thesaurus) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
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

    links.push.apply(
      links,
      glosbeProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      qamoosProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      academicProviders.buildLinks(
        model,
        preferences,
        legacy,
        queryCandidates
      )
    );

    return {
      title: "Language",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildBioLinks(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.eolife) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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

    links.push.apply(links, wikiProviders.buildBioLinks(query, queryCandidates, preferences));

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
        providerNetwork.buildLegacyRequestLink({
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
        providerNetwork.buildLegacyRequestLink({
          title: "דעת",
          primaryQuery: query,
          charset:'windows-1255',
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildDaatUrl(candidate)
            };
          },
          presenceRule: {
            notFoundString: [
                "אין ערכים המתאימים למילה",
                "עדיין אינו מופיע באנציקלופדיה"
            ]
          }
        })
      );
    }

    if (preferences.ehe) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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
    const query = primaryQueryFor(model);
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
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    links.push.apply(links, wikiProviders.buildLyricsLinks(query, queryCandidates, preferences));

    return {
      title: "Lyrics",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildFunnyLinks(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    links.push.apply(links, wikiProviders.buildFunnyLinks(query, queryCandidates, preferences));

    return {
      title: "Funny",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildEncyclopediaLinks(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    if (preferences.britannica && model.script === "west") {
      links.push(
        providerNetwork.buildLegacyRequestLink({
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

    links.push.apply(links, wikiProviders.buildEncyclopediaLinks(query, queryCandidates, preferences));

    return {
      title: "Enc-as",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildTranslationLinks(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    links.push.apply(
      links,
      googleProviders.buildTranslationLinks(
        model,
        preferences,
        query
      )
    );

    if (
      preferences.translateToAramaic ||
      model.script === "syr" ||
      model.script === "arab" ||
      (model.script === "heb" && preferences.translateHebrewAsSyriac) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew) ||
      (model.script === "west" && (preferences.translateToArabic || preferences.translateToAramaic))
    ) {
      links.push(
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
      );
    }

    return {
      title: "Translation",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildWikipediaDictionaryGroup(model, preferences, legacy) {
    return {
      title: "Translation",
      links: wikiProviders.buildWikipediaDictionaryLinks(model, preferences, legacy)
    };
  }

  function buildWikiGroup(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);

    return {
      title: "Wikimedia",
      links: providerUtils.dedupeLinks(
        wikiProviders.buildWikiLinks(query, queryCandidates, preferences)
      )
    };
  }

  function buildModel(input, preferences, languageDetection) {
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

    const combinedLanguageDetection =
      providerUtils.combineLanguageDetection(normalizedInput, languageDetection);
    const sourceLanguageCodes =
      providerUtils.sourceLanguageCodesFor(combinedLanguageDetection);
    const model = {
      input: normalizedInput,
      transliteration: transliteration,
      script: script,
      scriptLabel: SCRIPT_LABELS[script],
      sourceLanguageCode:
        providerUtils.sourceLanguageCodeFor(combinedLanguageDetection),
      sourceLanguageCodes: sourceLanguageCodes,
      sourceLanguageCandidates: combinedLanguageDetection.languages,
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
          buildWikipediaDictionaryGroup(model, preferences, legacy),
          buildWikiGroup(model, preferences)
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

  async function buildModelWithLanguageDetection(input, preferences) {
    const normalizedInput = AynAyn.normalizeText(input);
    let languageDetection = null;
    try {
      languageDetection = await AynAyn.detectLanguage(normalizedInput);
    } catch (error) {
      languageDetection = null;
    }
    return buildModel(normalizedInput, preferences, languageDetection);
  }

  async function resolveService(service) {
    const probe = service && service.probe ? service.probe : null;

    if (!probe || probe.type === "always") {
      return providerNetwork.buildProbeSuccess(service, service.url, service.note || "");
    }

    if (googleProviders.handlesProbeType(probe.type)) {
      return googleProviders.resolveService(service);
    }

    if (wikiProviders.handlesProbeType(probe.type)) {
      return wikiProviders.resolveService(service);
    }

    if (qamoosProviders.handlesProbeType(probe.type)) {
      return qamoosProviders.resolveService(service);
    }

    if (probe.type === "legacy-request") {
      return providerNetwork.probeLegacyRequest(service);
    }

    return providerNetwork.buildProbeSuccess(service, service.url, service.note || "", "unknown");
  }

  global.AynAynProviders = {
    buildModel: buildModel,
    buildModelWithLanguageDetection: buildModelWithLanguageDetection,
    resolveService: resolveService,
    specialIframeSupportRules: specialIframeSupportRules
  };
})(typeof window !== "undefined" ? window : self);
