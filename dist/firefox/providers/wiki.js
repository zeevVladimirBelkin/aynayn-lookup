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
import * as providerNetwork from "./provider-network.js";

  const translateToRussian = "russianDicts";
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
    { enabled: function (_prefs, sourceCodes) { return sourceCodes.includes("el"); }, code: "el", label: "Wiktionary (Greek)" },
    { enabled: function (prefs) { return prefs.translateToHebrew; }, code: "he", label: "Wiktionary (Hebrew)" },
    { enabled: function (prefs) { return prefs[translateToRussian]; }, code: "ru", label: "Wiktionary (Russian)" },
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
    { pref: translateToRussian, code: "ru" }
  ];

  const WIKIPEDIA_WESTERN_SOURCES = [
    { pref: "translateFromEnglish", code: "en", label: "En" },
    { pref: "translateFromLatin", code: "la", label: "La" },
    { pref: "translateFromLadino", code: "lad", label: "Lad" },
    { pref: "translateFromPolish", code: "pl", label: "Pl" },
    { pref: "translateFromPortuguese", code: "pt", label: "Pt" },
    { pref: "translateFromSpanish", code: "es", label: "Es" },
    { pref: "translateFromMaltese", code: "mt", label: "Mt" }
  ];

  const MEDIAWIKI_SCROLL_RULE = { toElementId: "firstHeading" };

  function buildMediaWikiSearchUrl(domain, languageCode, query) {
    return "https://" + languageCode + "." + domain + "/wiki/Special:Search?search=" + encodeURIComponent(query);
  }

  function buildPshitaUrl(query) {
    return "http://wikimedia.cet.ac.il/mediawiki/index.php?title=" + encodeURIComponent(query);
  }

  function buildMediaWikiBaseUrl(domain, languageCode, apiBasePath) {
    const host = languageCode ? languageCode + "." + domain : domain;
    return "https://" + host + (apiBasePath || "");
  }

  function createLegacyMediaWikiSearchUrlFactory(baseUrl) {
    return function (candidate) {
      return baseUrl + "/index.php?title=Special%3ASearch&search=" + encodeURIComponent(candidate);
    };
  }

  class LegacyMediaWikiProvider {
    constructor(title, apiBaseUrl) {
      this.title = title;
      this.apiBaseUrl = apiBaseUrl;
      this.searchUrlFactory = createLegacyMediaWikiSearchUrlFactory(apiBaseUrl);
    }

    buildLink(primaryQuery, queries) {
      return {
        note: primaryQuery,
        probe: {
          apiBaseUrl: this.apiBaseUrl,
          queries: queries,
          searchUrlFactory: this.searchUrlFactory,
          type: "mediawiki"
        },
        scrollRule: MEDIAWIKI_SCROLL_RULE,
        title: this.title,
        url: this.searchUrlFactory(primaryQuery)
      };
    }
  }

  const WIKI_SPECIES_PROVIDER = new LegacyMediaWikiProvider(
    "WiSp",
    "https://species.wikimedia.org/w"
  );
  const LYRICS_WIKIA_PROVIDER = new LegacyMediaWikiProvider(
    "LyricsWikia",
    "https://lyrics.wikia.com"
  );
  const LURKMORE_PROVIDER = new LegacyMediaWikiProvider(
    "Lurkmore",
    "https://lurkmore.media"
  );
  const URBAN_CULTURE_PROVIDER = new LegacyMediaWikiProvider(
    "Urbanculture",
    "https://urbanculture.wiki"
  );
  const WIKI_ZNANIE_PROVIDER = new LegacyMediaWikiProvider(
    "ВикиЗнание",
    "https://www.wikiznanie.ru/wikipedia"
  );

  function buildClassicSourceLinks(queries) {
    if (!queries.length) {
      return [];
    }

    return [
      providerNetwork.buildLegacyRequestLink({
        title: "Pshita",
        primaryQuery: queries[0],
        queries: queries,
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPshitaUrl(candidate)
          };
        },
        presenceRule: {
          unavailableUrlPrefixes: [
            "//inactivesite.cet.ac.il/"
          ],
          notFoundString: "אין עדיין טקסט בדף זה"
        }
      })
    ];
  }

  function buildBioLinks(query, queryCandidates, preferences) {
    if (!preferences.wikiSpecies) {
      return [];
    }

    return [WIKI_SPECIES_PROVIDER.buildLink(query, queryCandidates)];
  }

  function buildLyricsLinks(query, queryCandidates, preferences) {
    if (!preferences.lyricsWikia) {
      return [];
    }

    return [LYRICS_WIKIA_PROVIDER.buildLink(query, queryCandidates)];
  }

  function buildFunnyLinks(query, queryCandidates, preferences) {
    const links = [];

    if (preferences.lurkmore) {
      links.push(LURKMORE_PROVIDER.buildLink(query, queryCandidates));
    }

    if (preferences.urbanculture) {
      links.push(URBAN_CULTURE_PROVIDER.buildLink(query, queryCandidates));
    }

    return links;
  }

  function buildEncyclopediaLinks(query, queryCandidates, preferences) {
    if (!preferences.wikiznanie) {
      return [];
    }

    return [WIKI_ZNANIE_PROVIDER.buildLink(query, queryCandidates)];
  }

  function wikipediaDictionarySources(model, preferences) {
    const sources = [];

    if (model.script === "west") {
      const enabledEditions = new Set(WIKIPEDIA_LANGS
        .filter((wiki) => preferences[wiki.pref])
        .map((wiki) => wiki.code));
      // The language-link probe verifies the title in each enabled edition.
      const configuredCodes = WIKIPEDIA_WESTERN_SOURCES
        .filter(function (source) {
          return preferences[source.pref] || enabledEditions.has(source.code);
        })
        .map(function (source) {
          return source.code;
        });
      const sourceCodes = providerUtils.providerSourceLanguageCodesFor(
        model,
        WIKIPEDIA_WESTERN_SOURCES.map(function (source) {
          return source.code;
        }),
        configuredCodes
      );
      for (const sourceCode of sourceCodes) {
        const source = WIKIPEDIA_WESTERN_SOURCES.find(function (candidate) {
          return candidate.code === sourceCode;
        });
        if (source) {
          sources.push({
            code: source.code,
            label: source.label,
            queries: providerUtils.wordLookupQueries(model, model.input, "west")
          });
        }
      }
    } else if (model.script === "rus") {
      const russianQueries = providerUtils.wordLookupQueries(model, model.input, "rus");
      const sourceCodes =
        providerUtils.unreliableNonRussianCyrillicSourceLanguageCodesFor(
          model,
          WIKIPEDIA_WESTERN_SOURCES.map(function (source) {
            return source.code;
          })
        );
      for (const sourceCode of sourceCodes) {
        const source = WIKIPEDIA_WESTERN_SOURCES.find(function (candidate) {
          return candidate.code === sourceCode;
        });
        if (source) {
          sources.push({
            code: source.code,
            label: source.label,
            queries: russianQueries
          });
        }
      }
      if (!providerUtils.isNotRussianCyrillicModel(model)) {
        sources.push({
          code: "ru",
          label: "Ru",
          queries: russianQueries
        });
      }
    } else if (model.script === "heb") {
      const queries = providerUtils.wordLookupQueries(model, model.input, "heb");
      if (queries.length) {
        sources.push({
          code: "he",
          label: "He",
          queries: queries
        });
      }
    } else if (model.script === "arab" && preferences.translateFromArabic) {
      const queries = providerUtils.wordLookupQueries(model, model.input, "arab");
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

  function buildWikipediaDictionaryLinks(model, preferences) {
    const links = [];

    if (!preferences.wiki_as_adictionary) {
      return links;
    }

    const sources = wikipediaDictionarySources(model, preferences);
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

    // These share a provisional target search URL, but each source language
    // has a distinct legacy langlink probe and must stay visible.
    return links;
  }

  function originalArabicSearchTerms(query, queryCandidates, sourceModel) {
    if (
      sourceModel &&
      sourceModel.script === "arab" &&
      sourceModel.input
    ) {
      return {
        query: sourceModel.input,
        queries: providerUtils.wordLookupQueries(
          sourceModel,
          sourceModel.input,
          "arab"
        )
      };
    }

    return {
      query: query,
      queries: queryCandidates
    };
  }

  function wiktionarySearchTerms(wiki, query, queryCandidates, preferences, sourceModel) {
    if (
      wiki.code === "he" &&
      sourceModel &&
      (sourceModel.script === "syr" || sourceModel.script === "impar") &&
      !preferences.translateSyriacAsHebrew
    ) {
      return null;
    }

    if (sourceModel?.devanagariDictionaryQueries) {
      return { query, queries: sourceModel.devanagariDictionaryQueries.general };
    }
    if (sourceModel?.hebrewLookupVariants?.length && (sourceModel.script === "heb" || wiki.code === "he")) {
      const hebrewQuery = sourceModel.script === "heb" ? sourceModel.input : sourceModel.transliteration;
      return { query: hebrewQuery, queries: providerUtils.wordLookupQueries(sourceModel, hebrewQuery, "heb") };
    }
    return originalArabicSearchTerms(query, queryCandidates, sourceModel);
  }

  function buildWikiLinks(query, queryCandidates, preferences, sourceLanguageCodes, sourceModel) {
    const links = [];
    const detectedSourceLanguageCodes = Array.isArray(sourceLanguageCodes)
      ? sourceLanguageCodes
      : [];

    const wikipediaSearchTerms = originalArabicSearchTerms(
      query,
      queryCandidates,
      sourceModel
    );
    for (const wiki of WIKIPEDIA_LANGS) {
      if (preferences[wiki.pref]) {
        links.push({
          title: wiki.label,
          note: wikipediaSearchTerms.query,
          url: buildMediaWikiSearchUrl(
            "wikipedia.org",
            wiki.code,
            wikipediaSearchTerms.query
          ),
          scrollRule: MEDIAWIKI_SCROLL_RULE,
          probe: {
            type: "mediawiki",
            domain: "wikipedia.org",
            languageCode: wiki.code,
            exactMatchOnly: preferences.wikiExactMatchOnly !== false,
            queries: wikipediaSearchTerms.queries
          }
        });
      }
    }

    if (preferences.wiktionary) {
      for (const wiki of WIKTIONARY_LANGS) {
        if (wiki.enabled(preferences, detectedSourceLanguageCodes)) {
          const searchTerms = wiktionarySearchTerms(
            wiki,
            query,
            queryCandidates,
            preferences,
            sourceModel
          );
          if (!searchTerms) {
            continue;
          }
          links.push({
            dictionaryOnly: true,
            title: wiki.label,
            note: searchTerms.query,
            url: buildMediaWikiSearchUrl("wiktionary.org", wiki.code, searchTerms.query),
            scrollRule: MEDIAWIKI_SCROLL_RULE,
            probe: {
              type: "mediawiki",
              domain: "wiktionary.org",
              languageCode: wiki.code,
              exactMatchOnly: preferences.wiktionaryExactMatchOnly !== false,
              queries: searchTerms.queries
            }
          });
        }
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
            exactMatchOnly: preferences.wikiExactMatchOnly !== false,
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
            exactMatchOnly: preferences.wikiExactMatchOnly !== false,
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
            exactMatchOnly: preferences.wikiExactMatchOnly !== false,
            queries: queryCandidates
          }
        });
      }
    }

    return links;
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
        const titlesData = await providerNetwork.fetchWithTimeout(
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
              return providerNetwork.buildProbeSuccess(service, resolvedUrl, query);
            }
          }
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (probe.exactMatchOnly) {
      return providerNetwork.buildProbeFailure(hadResponse ? "not_found" : "probe_failed");
    }

    for (const query of queries) {
      try {
        const searchData = await providerNetwork.fetchWithTimeout(
          apiBaseUrl + "/api.php?format=json&action=query&list=search&srsearch=" + encodeURIComponent(query),
          "json"
        );
        hadResponse = true;
        const matches = searchData && searchData.query && searchData.query.search ? searchData.query.search : [];
        const displayUrl = probe.searchUrlFactory
          ? probe.searchUrlFactory(query)
          : buildMediaWikiSearchUrl(domain, languageCode, query);

        if (matches.length > 0) {
          return providerNetwork.buildProbeSuccess(service, displayUrl, query);
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (!hadResponse) {
      return providerNetwork.buildProbeFailure("probe_failed");
    }

    return providerNetwork.buildProbeFailure("not_found");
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
        const data = await providerNetwork.fetchWithTimeout(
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
              return providerNetwork.buildProbeSuccess(service, langlink.url, query);
            }
          }
        }
      } catch (error) {
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    return providerNetwork.buildProbeFailure(hadResponse ? "not_found" : "probe_failed");
  }

  function handlesProbeType(type) {
    return type === "mediawiki" || type === "wikipedia-langlink";
  }

  async function resolveService(service) {
    const type = service && service.probe ? service.probe.type : "";

    if (type === "wikipedia-langlink") {
      return probeWikipediaLanglink(service);
    }

    if (type === "mediawiki") {
      return probeMediaWiki(service);
    }

    throw new Error("Unsupported wiki probe type: " + type);
  }

export {
  buildBioLinks, buildClassicSourceLinks, buildEncyclopediaLinks,
  buildFunnyLinks, buildLyricsLinks, buildWikipediaDictionaryLinks,
  buildWikiLinks, handlesProbeType, resolveService
};
