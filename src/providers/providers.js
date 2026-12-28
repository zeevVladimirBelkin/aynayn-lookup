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
import * as providerUtils from "./provider-utils.js";
import * as providerNetwork from "./provider-network.js";
import * as wikiProviders from "./wiki.js";
import * as academicProviders from "./academic.js";
import * as googleProviders from "./google.js";
import * as chatGptProvider from "./chatgpt.js";
import * as geezProviders from "./geez.js";
import * as glosbeProviders from "./glosbe.js";
import * as forvoProviders from "./forvo.js";
import * as qamoosProviders from "./qamoos.js";
import * as aratoolsProviders from "./aratools.js";
import * as hawramaniProviders from "./hawramani.js";
import * as livingArabicProviders from "./livingarabic.js";
import * as yidictProviders from "./yidict.js";
import * as phoeProviders from "./phoe.js";
import * as syrProviders from "./syr.js";
import * as romajiDesuProviders from "./romajidesu.js";
import * as bdbProviders from "./bdb.js";
import * as ancientLexiconsProviders from "./ancient-lexicons.js";
import * as cdslProviders from "./cdsl.js";
import { legacyCore } from "../legacy/index.js";
import { unicodeConverter } from "../legacy-shim.js";
import { legacyUtils } from "../legacy/utils-module.js";
import { brahmiToDevanagari } from "../lex/lat/devanagari-input.js";
import { devanagariDictionaryQueries, prepareDevanagariLookup } from "../lex/devanagari/devanagari-lookup.js";
import { prepareCjkSegmentation, getCjkLanguageEvidence } from "../lex/cjk.js";
import {
  hebrewLookupVariants, prepareSemiticLookup, squareScriptDictionaryVariants, syriacDictionaryVariants
} from "../lex/semitic/lookup-variants.js";

  const translateToRussian = "russianDicts";
  const PURE_DICTIONARY_MAX_WORDS = 3;
  const SCRIPT_LABELS = {
    arab: "Arabic",
    syr: "Syriac",
    heb: "Hebrew",
    phoen: "Phoenician",
    impar: "Imperial Aramaic",
    geez: "Ge'ez / Ethiopic",
    rus: "Russian / Cyrillic",
    west: "Latin",
    han: "Han",
    kana: "Japanese",
    other: "Mixed"
  };

  // Live provider pages keep their own origin and can open links in tabs, but cannot navigate the add-on window.
  const DIRECT_WEB_FRAME_SANDBOX = "allow-forms allow-scripts allow-same-origin allow-popups";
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
  const WOLFRAM_ALPHA_FRAME_HEADER_SUPPORT = {
    id: "wolfram_alpha_frame_headers",
    regexFilter: "^https://www\\.wolframalpha\\.com/input(?:\\?.*)?$",
    requestFilter: "https://www.wolframalpha.com/*"
  };
  function ensureLegacyCore() {
    return legacyCore;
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
      forvoProviders.frameHeaderSupportRules(),
      livingArabicProviders.frameHeaderSupportRules(),
      [
        YANDEX_SEARCH_FRAME_HEADER_SUPPORT,
        ANSWERS_FRAME_HEADER_SUPPORT,
        MARBLE_DICTIONARY_FRAME_HEADER_SUPPORT,
        MORFIX_FRAME_HEADER_SUPPORT,
        IRIS_FRAME_HEADER_SUPPORT,
        BRITANNICA_FRAME_HEADER_SUPPORT,
        WOLFRAM_ALPHA_FRAME_HEADER_SUPPORT
      ].map(cloneFrameHeaderSupportRule)
    );
  }

  function buildWolframUrl(query) {
    return "https://www.wolframalpha.com/input?i=" + encodeURIComponent(query);
  }

  function buildYandexSearchUrl(query) {
    return "https://yandex.com/search?text=" + encodeURIComponent(query);
  }

  function buildAnswersUrl(query) {
    return "https://www.answers.com/search?q=" + encodeURIComponent(query);
  }

  function buildBritannicaUrl(query) {
    return "https://www.britannica.com/search?query=" + encodeURIComponent(query);
  }

  function buildUrbanDictionaryUrl(query) {
    return "http://www.urbandictionary.com/define.php?term=" + encodeURIComponent(query);
  }

  function buildEtymonlineUrl(query) {
    return "https://www.etymonline.com/search?q=" + encodeURIComponent(query);
  }

  function buildThesaurusUrl(query) {
    return "https://freethesaurus.net/s.php?q=" + encodeURIComponent(query);
  }

  function buildEtymologUrl(query) {
    return "http://etymolog.ruslang.ru/index.php?wholeword=checked&act=search" +
      "&vasmer=checked&chernykh=checked&vinogradov=checked&wordhist=checked" +
      "&novoe=checked&etymology=checked&word=" +
        escape(unicodeConverter("windows-1251").ConvertFromUnicode(query));
  }

  function buildDaatUrl(query) {
    return "http://www.daat.ac.il/encyclopedia/value_menu.asp?text1=" + escape(query);
  }

  function buildEheUrl(query) {
    return "https://eleven.co.il/search/?q=" + encodeURIComponent(query);
  }

  function buildArRuUrl(query) {
    return "http://www.ar-ru.ru/slovar/index.php?SStr=" + encodeURIComponent(query);
  }

  function buildFasmerUrl(query) {
    return "https://starlingdb.org/cgi-bin/response.cgi" +
      "?root=morpho" +
      "&basename=morpho%2fvasmer%2fvasmer" +
      "&first=1" +
      "&encoding=utf-rus" +
      "&morpho=0" +
      "&method_word=substring&ic_word=on" +
      "&text_word=" + encodeURIComponent(query);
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

  function buildMarbleDictionaryUrl(query) {
    return "https://marble.bible/dictionary?s=" + encodeURIComponent(query) + "&db=Hebrew";
  }

  function buildMimaRequest(query) {
    return {
      body: "search=" + encodeURIComponent(query),
      contentType: "application/x-www-form-urlencoded",
      method: "POST",
      url: "https://www.mima.co.il/search_result.php"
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
      scrollRule: { toSelector: "#translation .word", scrollNested: true, scrollCenter: true, targetWaitMs: 10000, zoom: 0.4 }
    });
  }

  function buildLegacyUnicodeHtml(s) {
    const html = legacyUtils.html;
    var r = '<html><head><title>Unicode</title></head><body>';
    for (const c of s) {
      const cc = c.codePointAt(0);
      if (cc == 0x20) {
        r += ' ';
        continue;
      }
      const h = cc.toString(16);
      const hh = h.toUpperCase().padStart(4, '0');
      r += "<a href='https://www.fileformat.info/info/unicode/char/" + hh + "/index.htm'> " +
        "&#" + cc + "; " + html.encode("&#x" + h + ";") + "</a>";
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

  function legacyHebrewStems(legacy, word, hasSpaces, tillShinDalethOnly = false) {
    return legacy.hebStemming({
      word, hasSpaces, filteredOnly: true, tillShinDalethOnly, aramaicAlef: true
    });
  }

  function squareScriptStems(legacy, word, hasSpaces, includeHebrew) {
    const guesses = legacyHebrewStems(legacy, word, hasSpaces);
    const lemmas = squareScriptDictionaryVariants(word, includeHebrew);
    if (!lemmas.length) return guesses;
    // Retain a pointed spelling when the lexicon confirms the same consonants.
    const pointed = guesses.filter(form => {
      const unpointed = legacy.filterOutOpts(form);
      return form !== unpointed && lemmas.includes(unpointed);
    });
    return AynAyn.uniqueStrings([...lemmas, ...pointed]);
  }

  function buildVariants(legacy, input, transliteration, script, preferences) {
    const hasSpaces = /\s/.test(input);
    const arabicForms = script === "arab" ? legacy.arStemming(input, false, hasSpaces) : null;
    const variants = arabicForms ? arabicForms.slice(0, 2) : [input, legacy.filterOutOpts(input)];

    if (transliteration && transliteration !== input) {
      variants.push(transliteration, legacy.filterOutOpts(transliteration));
    }

    if (arabicForms) {
      variants.push(...arabicForms.slice(2));
    } else if (script === "heb") {
      const hebrewStems = squareScriptStems(legacy, input, hasSpaces, true);
      variants.push.apply(variants, hebrewStems);

      if (preferences.translateHebrewAsSyriac) {
        variants.push.apply(variants, legacy.heb2syr_dup(hebrewStems));
      }
    } else if (script === "syr") {
      variants.push(...syriacDictionaryVariants(input).slice(0, 4));
      if (preferences.translateSyriacAsHebrew) {
        const hebrewBase = legacy.filterOutOpts(transliteration);
        const hebrewStems = squareScriptStems(legacy, hebrewBase, hasSpaces, false);
        variants.push(hebrewBase);
        variants.push.apply(variants, hebrewStems);
        variants.push.apply(variants, legacy.heb2syr_dup(hebrewStems));
      }
    } else if (script === "phoen") {
      if (preferences.translatePhoenicianAsHebrew) {
        const hebrewBase = legacy.filterOutOpts(transliteration);
        const hebrewStems = legacyHebrewStems(legacy, hebrewBase, hasSpaces);
        variants.push(hebrewBase);
        variants.push.apply(variants, hebrewStems);
      }
    } else if (script === "impar") {
      const hebrewBase = legacy.filterOutOpts(transliteration);
      const hebrewStems = squareScriptStems(legacy, hebrewBase, hasSpaces, false);
      variants.push(hebrewBase);
      variants.push.apply(variants, hebrewStems);
    } else if (script === "geez" && preferences.translateToAmharic) {
      variants.push(legacy.filterOutOpts(transliteration));
    }

    return AynAyn.uniqueStrings(variants).slice(0, 12);
  }

  function removeLongTextDictionaryLinks(groups, wordCount) {
    if (wordCount <= PURE_DICTIONARY_MAX_WORDS) {
      return groups;
    }

    return groups.map(function (group) {
      return Object.assign({}, group, {
        links: group.links.filter(function (link) {
          return !link.dictionaryOnly || link.allowLongText;
        })
      });
    }).filter(function (group) {
      return group.links.length > 0;
    });
  }

  function buildClassicSourceLinks(model, preferences, legacy) {
    const allQueries = AynAyn.uniqueStrings([model.input].concat(model.variants || []));
    const hebrewCandidates = providerUtils.filterQueries(allQueries, candidate => legacy.anyHeb(candidate));
    const hebrewPrimary = hebrewCandidates[0] || model.transliteration;
    const hebrewQueries = model.hebrewLookupVariants?.length
      ? providerUtils.wordLookupQueries(model, hebrewPrimary, "heb")
      : providerUtils.ensureQueries(hebrewCandidates, hebrewPrimary);
    const arabicQueries = providerUtils.ensureQueries(
      providerUtils.filterQueries(allQueries, function (candidate) {
        return legacy.anyHejazi(candidate);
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
      ((model.script === "syr" || model.script === "impar") &&
        preferences.translateSyriacAsHebrew) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew);

    if (wantsHebrewDictionaries && hebrewQueries.length) {
      const hebrewWordQueries = providerUtils.wordLookupQueries({
        variants: hebrewQueries,
        hebrewLookupVariants: model.hebrewLookupVariants
      }, hebrewQueries[0], "heb");
      if (preferences[translateToRussian]) {
        links.push(
          buildIrisLink(hebrewQueries[0], hebrewQueries, 1)
        );
      }

      links.push(
        ancientLexiconsProviders.buildLink(
          hebrewWordQueries,
          DIRECT_WEB_FRAME_SANDBOX
        )
      );

      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "MARBLE(he>en)",
          dictionaryOnly: true,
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
        bdbProviders.buildLink(
          hebrewQueries[0],
          hebrewWordQueries,
          DIRECT_WEB_FRAME_SANDBOX
        )
      );

      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Morfix",
          dictionaryOnly: true,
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
            dictionaryOnly: true,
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

    links.push.apply(
      links,
      yidictProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      syrProviders.buildClassicSourceLinks(
        model,
        preferences,
        legacy,
        hebrewQueries
      )
    );

    links.push.apply(
      links,
      phoeProviders.buildLinks(
        model,
        preferences,
        legacy,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      geezProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    if (model.script === "arab" && preferences[translateToRussian] && arabicQueries.length) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "ar-ru",
          dictionaryOnly: true,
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
          title: "Vasmer",
          dictionaryOnly: true,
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
              "Не найдено ни одной записи.",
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

    if (
      preferences.wolframalpha &&
      (model.script === "west" || model.script === "heb")
    ) {
      links.push(buildDirectSearchLink({
        title: "WolframAlpha",
        note: query,
        url: buildWolframUrl(query),
        frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
        requiresFrameHeaderSupport: true,
        scrollRule: {
          toSelector: 'main:has(textarea[aria-label="WolframAlpha input field"]) > div:last-child',
          targetRetryIntervalMs: 100,
          targetTextRequired: true,
          targetWaitMs: 30000
        },
        probe: {
          type: "always"
        }
      }));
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
    const queryCandidates = model.devanagariDictionaryQueries?.general || buildQueryCandidates(model, query);
    const links = [];

    if (preferences.thesaurus) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Thesaurus",
          dictionaryOnly: true,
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
          dictionaryOnly: true,
          primaryQuery: query,
          queries: queryCandidates,
          requestFactory: function (candidate) {
            return {
              method: "GET",
              url: buildEtymonlineUrl(candidate)
            };
          },
          displayUrlFactory: function (_candidate, request) {
            return request.url;
          },
          embedDirect: true,
          frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
          presenceRuleFactory: function (_candidate, _request, response) {
            const renderedNoResult = String(response || "").match(
              /No results were found for\s*<i>[\s\S]*?<\/i>/i
            );
            return {
              notFoundString: renderedNoResult
                ? renderedNoResult[0].replace(/\s+/g, " ")
                : "No matching terms found"
            };
          },
          scrollRule: { toElementId: "dictionary" }
        })
      );
    }

    if (preferences.etymolog) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "Etymolog",
          dictionaryOnly: true,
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
          dictionaryOnly: true,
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
      forvoProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      glosbeProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push(...cdslProviders.buildLinks(model, preferences));

    links.push.apply(
      links,
      qamoosProviders.buildLinks(
        model,
        preferences,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push(...aratoolsProviders.buildLinks(model, preferences));
    links.push(...hawramaniProviders.buildLinks(model, preferences));

    links.push.apply(
      links,
      livingArabicProviders.buildLinks(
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
    links.push(...chatGptProvider.buildLinks(model, preferences, DIRECT_WEB_FRAME_SANDBOX));

    return {
      title: "Language",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildBioLinks(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);
    const links = [];

    links.push.apply(links, wikiProviders.buildBioLinks(query, queryCandidates, preferences));

    return {
      title: "Bio",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildHebrewLinks(model, preferences) {
    const query = model.input;
    const queryCandidates = model.script === "heb" && model.hebrewLookupVariants?.length
      ? providerUtils.wordLookupQueries(model, query, "heb")
      : buildQueryCandidates(model, query);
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

    const daatSourceEnabled =
      model.script === "heb" ||
      ((model.script === "syr" || model.script === "impar") &&
        preferences.translateSyriacAsHebrew) ||
      (model.script === "phoen" && preferences.translatePhoenicianAsHebrew);
    const daatQuery = model.script === "heb" ? query : model.transliteration;
    const daatQueries = daatSourceEnabled
      ? providerUtils.wordLookupQueries(model, daatQuery, "heb")
      : [];

    if (preferences.daat && daatQueries.length) {
      links.push(
        providerNetwork.buildLegacyRequestLink({
          title: "דעת",
          primaryQuery: daatQuery,
          charset:'windows-1255',
          queries: daatQueries,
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
      embedDirect: true,
      frameSandbox: DIRECT_WEB_FRAME_SANDBOX,
      probeInFrame: true,
      presenceRule: {
        foundSelector: ".gsc-webResult.gsc-result .gs-title a[href]",
        notFoundSelector: ".gs-no-results-result",
        waitMs: 10000
      },
      scrollRule: { toSelector: ".gsc-results" }
    })
  );
}

    return {
      title: "Heb/Isr",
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

    if (preferences.romajidesu) {
      links.push.apply(
        links,
        romajiDesuProviders.buildLinks(model, DIRECT_WEB_FRAME_SANDBOX)
      );
    }

    links.push.apply(
      links,
      googleProviders.buildTranslationLinks(
        model,
        preferences,
        query,
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    links.push.apply(
      links,
      syrProviders.buildTranslationLinks(
        model,
        preferences,
        query,
        queryCandidates,
        ensureLegacyCore(),
        DIRECT_WEB_FRAME_SANDBOX
      )
    );

    return {
      title: "Translation",
      links: providerUtils.dedupeLinks(links)
    };
  }

  function buildWikipediaDictionaryGroup(model, preferences, legacy) {
    let dictionaryModel = model;
    if (preferences.wiki_as_adictionary && model.script === "heb" && model.wordCount === 1 &&
        !squareScriptDictionaryVariants(model.input).length) {
      // Give the legacy short forms priority within Wikipedia's eight-query limit.
      const shortForms = legacyHebrewStems(legacy, model.input, /\s/.test(model.input), true);
      dictionaryModel = { ...model, variants: [...shortForms, ...model.variants] };
    }
    return {
      title: "Translation",
      links: wikiProviders.buildWikipediaDictionaryLinks(dictionaryModel, preferences)
    };
  }

  function buildWikiGroup(model, preferences) {
    const query = primaryQueryFor(model);
    const queryCandidates = buildQueryCandidates(model, query);

    return {
      title: "Wikimedia",
      links: providerUtils.dedupeLinks(
        wikiProviders.buildWikiLinks(
          query,
          queryCandidates,
          preferences,
          model.sourceLanguageCodes,
          model
        )
      )
    };
  }

  function buildTextParts(transliterated) {
    return transliterated
      .textParts.map(function (part, index) {
        return {
          id: index,
          isword: part.isword,
          src: part.src,
          trans: part.trans || part.src,
          ...(part.recoveredModifiers?.length ? { recoveredModifiers: part.recoveredModifiers } : {}),
          ...(part.sourceVocalization ? { sourceVocalization: part.sourceVocalization } : {})
        };
      });
  }

  function lookupInputFor(input, preferences) {
    return preferences.translateBrahmiAsDevanagari === false ? input : brahmiToDevanagari(input);
  }

  function buildModel(input, preferences, languageDetection, contextLanguageInfo, wordContext) {
    const legacy = ensureLegacyCore();
    const normalizedInput = AynAyn.normalizeText(input);
    const lookupInput = lookupInputFor(normalizedInput, preferences);
    const wordCount = providerUtils.wordCount(normalizedInput, preferences);
    const metrics = legacy.calcTextMetrics(normalizedInput);
    const script = providerUtils.detectScript(metrics);
    const languageInfo = script === "arab"
      ? providerUtils.classifyArabicScriptLanguage(normalizedInput, script)
      : providerUtils.classifyCyrillicLanguage(normalizedInput, script);
    const queryContext = typeof wordContext?.word === 'string' && AynAyn.normalizeText(wordContext.word) !== normalizedInput
      ? null : wordContext;
    // Read Arabic from its saved source context with the current Tashkeel setting.
    const arabic = legacy.anyHejazi(normalizedInput);
    const restoreTashkeel = preferences.restoreArabicSourceHarakat === true && arabic;
    const savedWord = !restoreTashkeel && queryContext && typeof queryContext.text === 'string' && queryContext.text.trim() &&
      Number.isInteger(queryContext.partIndex) && queryContext.partIndex >= 0 &&
      typeof queryContext.word === 'string' && AynAyn.normalizeText(queryContext.word) === normalizedInput &&
      typeof queryContext.transliteration === 'string'
      ? { text: queryContext.text, partIndex: queryContext.partIndex,
          word: normalizedInput, transliteration: queryContext.transliteration,
          ...(queryContext.recoveredModifiers?.length ? { recoveredModifiers: queryContext.recoveredModifiers } : {}) } : null;
    const sourcePart = arabic && savedWord ? legacy.recoverSourceParts(normalizedInput, {
      ...preferences, useSyntaxEndings: preferences.useSyntaxEndings !== false
    }, savedWord)[0] : null;
    const refreshSavedWord = sourcePart?.hasSyntaxRecovery === true;
    const displayedWord = refreshSavedWord ? null : savedWord;
    const displayContext = refreshSavedWord ? { ...queryContext, standaloneWord: false } : queryContext;
    const transliterated = displayedWord
      ? { textParts: [{ isword: true, src: normalizedInput, trans: displayedWord.transliteration,
          recoveredModifiers: displayedWord.recoveredModifiers,
          sourceVocalization: sourcePart?.src === normalizedInput ? sourcePart.sourceVocalization : undefined }],
          wordContext: displayedWord }
      : legacy.transliterate2(normalizedInput, preferences, displayContext);
    const parts = buildTextParts(transliterated);
    const transliteration = displayedWord ? displayedWord.transliteration : legacy.anyTransliterable(normalizedInput)
      ? transliterated.textParts.map(part => part.trans).join('') : normalizedInput;
    const useSourceReading = restoreTashkeel || (arabic && savedWord) ||
      transliterated.textParts.some(part => part.hasSyntaxRecovery);
    const lookupPreferences = useSourceReading
      ? { ...preferences, restoreArabicSourceHarakat: false, useSyntaxEndings: false }
      : preferences;
    const lookupTransliteration = useSourceReading
      ? legacy.transliterate(normalizedInput, lookupPreferences, queryContext)
      : transliteration;

    const combinedLanguageDetection =
      providerUtils.combineLanguageDetection(lookupInput, languageDetection);
    const sourceLanguageCodes =
      providerUtils.sourceLanguageCodesFor(combinedLanguageDetection);
    if (sourceLanguageCodes.length) {
      // The result pane passes this context to clicked words, whose standalone
      // language detection may be inconclusive.
      languageInfo.sourceLanguageCodes = sourceLanguageCodes.slice();
    }
    const model = {
      input: normalizedInput,
      wordCount: wordCount,
      transliteration: transliteration,
      script: script,
      scriptLabel: SCRIPT_LABELS[script],
      letterCounts: metrics.letterCounts,
      hanEvidence: metrics.hanEvidence,
      cjkLanguageDetection: getCjkLanguageEvidence(normalizedInput),
      languageInfo: languageInfo,
      contextLanguageInfo: contextLanguageInfo || null,
      wordContext: transliterated.wordContext || null,
      sourceLanguageCode:
        providerUtils.sourceLanguageCodeFor(combinedLanguageDetection),
      sourceLanguageCodes: sourceLanguageCodes,
      sourceLanguageCandidates: combinedLanguageDetection.languages,
      browserLanguageDetection: languageDetection || null,
      direction: metrics.rtl ? "rtl" : "ltr"
    };

    const variants = buildVariants(legacy, normalizedInput, lookupTransliteration, script, lookupPreferences);
    model.variants = variants;
    // Provider builders use the source-based reading for their variants and queries.
    const convertLookupScript = lookupInput !== normalizedInput;
    const lookupModel = !convertLookupScript && !useSourceReading ? model : {
      ...model,
      input: lookupInput,
      transliteration: convertLookupScript ? brahmiToDevanagari(lookupTransliteration) : lookupTransliteration,
      variants: convertLookupScript ? AynAyn.uniqueStrings(variants.map(brahmiToDevanagari)) : variants,
      wordContext: useSourceReading ? null : model.wordContext
    };
    lookupModel.devanagariDictionaryQueries = devanagariDictionaryQueries(
      lookupInput,
      preferences.devanagariDictionaryOrder
    );
    const nativeSquareScript = script === "heb";
    const useHebrewLemmaForAramaic = nativeSquareScript ||
      ((script === "syr" || script === "impar") && preferences.translateSyriacAsHebrew);
    if (useHebrewLemmaForAramaic && wordCount <= PURE_DICTIONARY_MAX_WORDS) {
      lookupModel.hebrewLookupVariants = hebrewLookupVariants(
        nativeSquareScript ? lookupInput : lookupTransliteration,
        {
          useHebrewLemmaForAramaic,
          phraseWordLimit: PURE_DICTIONARY_MAX_WORDS,
          includeHebrew: nativeSquareScript
        }
      );
    }
    let groups = lookupPreferences.translate
      ? [
          buildQuickLinks(lookupModel, lookupPreferences),
          buildLanguageLinks(lookupModel, lookupPreferences, legacy),
          buildBioLinks(lookupModel, lookupPreferences),
          buildHebrewLinks(lookupModel, lookupPreferences),
          buildClassicSourceLinks(lookupModel, lookupPreferences, legacy),
          buildLyricsLinks(lookupModel, lookupPreferences),
          buildFunnyLinks(lookupModel, lookupPreferences),
          buildEncyclopediaLinks(lookupModel, lookupPreferences),
          buildTranslationLinks(lookupModel, lookupPreferences),
          buildWikipediaDictionaryGroup(lookupModel, lookupPreferences, legacy),
          buildWikiGroup(lookupModel, lookupPreferences)
        ].filter(function (group) {
          return group.links.length > 0;
        })
      : [];

    groups = removeLongTextDictionaryLinks(groups, wordCount);

    if (preferences.showUnicode) {
      groups.unshift({
        title: "Tools",
        links: [buildUnicodeLink(normalizedInput)]
      });
    }

    const notes = [];
    if (lookupInput !== normalizedInput) {
      notes.push("Brahmi / Gupta lookups use Devanagari: " + lookupInput);
    }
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
      variants: lookupModel.devanagariDictionaryQueries
        ? AynAyn.uniqueStrings([normalizedInput, ...lookupModel.devanagariDictionaryQueries.general])
        : variants,
      sanskritSandhiInput: preferences.translate && lookupModel.devanagariDictionaryQueries ? lookupInput : "",
      groups: groups,
      notes: notes
    });
  }

  async function buildModelWithLanguageDetection(input, preferences, contextLanguageInfo, wordContext) {
    const normalizedInput = AynAyn.normalizeText(input);
    const lookupInput = lookupInputFor(normalizedInput, preferences);
    const dictionaryPreparation = Promise.all([
      prepareDevanagariLookup(lookupInput),
      prepareCjkSegmentation(typeof wordContext?.text === "string" ? wordContext.text : lookupInput, preferences),
      prepareSemiticLookup(lookupInput, preferences.translateSyriacAsHebrew, PURE_DICTIONARY_MAX_WORDS)
    ]);
    let languageDetection = null;
    try {
      languageDetection = await AynAyn.detectLanguage(lookupInput);
    } catch (error) {
      languageDetection = null;
    }
    await dictionaryPreparation;
    return buildModel(
      normalizedInput,
      preferences,
      languageDetection,
      contextLanguageInfo,
      wordContext
    );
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

    if (probe.type === "aratools") {
      return aratoolsProviders.resolveService(service);
    }

    if (yidictProviders.handlesProbeType(probe.type)) {
      return yidictProviders.resolveService(service);
    }

    if (bdbProviders.handlesProbeType(probe.type)) {
      return bdbProviders.resolveService(service);
    }

    if (ancientLexiconsProviders.handlesProbeType(probe.type)) {
      return ancientLexiconsProviders.resolveService(service);
    }

    if (probe.type === "cdsl") {
      return cdslProviders.resolveService(service);
    }

    if (probe.type === "legacy-request") {
      return providerNetwork.probeLegacyRequest(service);
    }

    return providerNetwork.buildProbeSuccess(service, service.url, service.note || "", "unknown");
  }

export {
  buildModel, buildModelWithLanguageDetection, resolveService,
  specialIframeSupportRules
};
