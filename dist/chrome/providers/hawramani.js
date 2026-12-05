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
import { isNotArabicScriptModel, wordLookupQueries } from "./provider-utils.js";
import { analyzeArabicWord } from "../lex/arabic-morphology.js";
import { standardArabicWord } from "../lex/semitic/arabic-lookup.js";

const SITE_URL = "https://arabiclexicon.hawramani.com/";

// Category IDs are from the site's catalogue and public WordPress categories.
export const HAWRAMANI_DICTIONARIES = [
  { category: 52, title: "Salmone", target: "en" },
  { category: 50, title: "Lane’s Lexicon", target: "en" },
  { category: 34, title: "Dozy", target: "fr" },
  ...[
    [41, "Gharīb al-Qurʾān (Ibn ʿAbbās)"],
    [5, "Kitāb al-ʿAyn"],
    [4, "Ishtiqāq al-Asmāʾ"],
    [28, "Al-Farq (Ibn Abī Thābit)"],
    [6, "Gharīb al-Ḥadīth (Abū ʿUbayd)"],
    [30, "Risālat al-Khaṭṭ wa-l-Qalam"],
    [31, "Al-Mudhakkar wa-l-Muʾannath"],
    [7, "Al-ʿAsharāt fī Gharīb al-Lugha"],
    [38, "Al-Muḥīṭ fī l-Lugha"],
    [8, "Al-Ṣiḥāḥ (al-Jawharī)"],
    [9, "Maqāyīs al-Lugha"],
    [10, "Al-Muḥkam wa-l-Muḥīṭ al-Aʿẓam"],
    [33, "Al-Mufradāt (al-Rāghib)"],
    [11, "Asās al-Balāgha"],
    [12, "Al-Majmūʿ al-Mughīth"],
    [13, "Al-Nihāya (Ibn al-Athīr)"],
    [14, "Al-Mughrib (al-Muṭarrizī)"],
    [53, "Muʿjam al-Buldān"],
    [15, "Al-Shawārid"],
    [39, "Al-ʿUbāb al-Zākhir"],
    [16, "Mukhtār al-Ṣiḥāḥ"],
    [17, "Al-Alfāẓ al-Mukhtalifa"],
    [32, "Al-Iʿtimād fī Naẓāʾir al-Ẓāʾ wa-l-Ḍād"],
    [3, "Lisān al-ʿArab"],
    [18, "Tuḥfat al-Arīb"],
    [19, "Al-Miṣbāḥ al-Munīr"],
    [20, "Kitāb al-Taʿrīfāt (al-Jurjānī)"],
    [21, "Al-Qāmūs al-Muḥīṭ"],
    [22, "Maqālīd al-ʿUlūm"],
    [42, "Al-Muhadhdhib (al-Suyūṭī)"],
    [23, "Majmaʿ Biḥār al-Anwār"],
    [24, "Al-Tawqīf (al-Munāwī)"],
    [51, "Kashf al-Ẓunūn"],
    [25, "Dastūr al-ʿUlamāʾ"],
    [26, "Kashshāf Iṣṭilāḥāt al-Funūn"],
    [27, "Tāj al-ʿArūs"],
    [48, "Abjad al-ʿUlūm"],
    [40, "Mufradāt al-Qurʾān (Farāhī)"],
    [43, "Min Balāghat al-Qurʾān"],
    [29, "Al-Taʿrīfāt al-Fiqhīya"],
    [44, "Al-Muṣṭalaḥāt al-Arbaʿa"],
    [49, "Sultan Qaboos Encyclopedia of Arab Names"],
    [35, "Muʿjam al-Ṣawāb al-Lughawī"],
    [36, "Muʿjam al-Lugha al-ʿArabīya al-Muʿāṣira"],
    [37, "Al-Muʿjam al-Wasīṭ"],
    [45, "Mā Waqaʿa fī l-Qurʾān (al-Hilālī)"],
    [46, "Al-Iʿjāz al-Bayānī (ʿĀʾisha ʿAbd al-Raḥmān)"],
    [47, "Muṣṭalaḥāt al-Qirāʾāt (al-Dawsarī)"],
  ].map(([category, title]) => ({ category, title, target: "ar" }))
];

function buildLink(title, queries, category, entryMatch) {
  const requestFactory = query => ({
    method: "GET",
    url: category
      ? SITE_URL + "search/" + encodeURIComponent(query) + "?cat=" + category
      : SITE_URL + "?s=" + encodeURIComponent(query)
  });
  const scope = category ? "body.category-" + category : "body";
  const results = scope + ".search-results";
  const match = results + (entryMatch
    ? " #content .dictionary-entry-container"
    : " #content .dictionary-entry-content .definition-container .definition .highlight");
  return {
    title: title,
    note: queries[0],
    dictionaryOnly: true,
    allowLongText: true,
    url: requestFactory(queries[0]).url,
    embedDirect: true,
    frameSandbox: "allow-forms allow-scripts allow-same-origin",
    // Long definitions have their own clipped viewport on the live results page.
    scrollRule: {
      toSelector: match,
      scrollNested: true,
      targetTopMargin: 32,
      entryMatch: entryMatch
    },
    probe: {
      type: "direct-frame",
      queries: queries,
      requestFactory: requestFactory,
      presenceRule: {
        foundSelector: match,
        entryMatch: entryMatch,
        notFoundSelector: scope + ".search-no-results #content .no-results",
        // The site renders this form after its entries, including pages with only headwords.
        readySelector: results + " #masthead-searchform-div",
        waitMs: 18000
      }
    }
  };
}

export function buildLinks(model, preferences) {
  if (!preferences.hawramaniEnabled) {
    return [];
  }

  const arabic = model.script === "arab" &&
    (preferences.translateFromArabic || !isNotArabicScriptModel(model));
  const english = model.script === "west";
  const allDictionaries = preferences.hawramani &&
    (arabic && preferences.translateToEnglish || english && preferences.translateToArabic);
  const selected = preferences.hawramaniDictionaries;
  const hasSelectedBooks = arabic && Array.isArray(selected) && selected.length > 0;
  if (!allDictionaries && !hasSelectedBooks) {
    return [];
  }

  const queries = wordLookupQueries(model, model.input);
  if (!queries.length) {
    return [];
  }

  let entryMatch;
  let searchQueries = queries;
  if (arabic && model.wordCount === 1) {
    const word = standardArabicWord(queries[0]) || queries[0];
    const roots = [...new Set(analyzeArabicWord(word).analyses.map(analysis => analysis.root).filter(Boolean))];
    entryMatch = {
      headingSelector: ".dictionary-entry-title",
      definitionSelector: ".dictionary-entry-content .definition-container .definition",
      subheadingSelector: "h2, h3, .title1",
      highlightSelector: ".highlight",
      forms: queries,
      roots: roots
    };
    if (roots.length === 1 && !queries.includes(roots[0])) {
      searchQueries = [...queries, roots[0]];
    }
  }

  const links = [];
  if (hasSelectedBooks) {
    // French is enabled by selecting Dozy in the absence of a global French target.
    const targets = { ar: preferences.translateToArabic, en: preferences.translateToEnglish, fr: true };
    for (const book of HAWRAMANI_DICTIONARIES) {
      if (targets[book.target] && selected.includes(book.category)) {
        links.push(buildLink(book.title + "(ar>" + book.target + ")", searchQueries, book.category, entryMatch));
      }
    }
  }
  if (allDictionaries) {
    links.push(buildLink(arabic ? "Hawramani(ar>en)" : "Hawramani(en>ar)", searchQueries, undefined, entryMatch));
  }
  return links;
}
