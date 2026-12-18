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
import { AynAyn } from "../../common-module.js";

  const RUSSIAN_SOURCE_LANGUAGE_GENITIVES = {
    am: "амхарского",
    ar: "арабского",
    el: "греческого",
    en: "английского",
    es: "испанского",
    fa: "персидского",
    fr: "французского",
    he: "иврита",
    hy: "армянского",
    ja: "японского",
    ka: "грузинского",
    la: "латинского",
    mt: "мальтийского",
    pl: "польского",
    pt: "португальского",
    ru: "русского",
    syr: "сирийского",
    th: "тайского",
    tr: "турецкого",
    uk: "украинского",
    yi: "идиша"
  };
  const LOCALIZED_SOURCE_LANGUAGE_LABELS = {
    he: {
      Arabic: "ערבית", English: "אנגלית", Japanese: "יפנית",
      Ladino: "לדינו", Latin: "לטינית", Maltese: "מלטית",
      Persian: "פרסית", Polish: "פולנית", Portuguese: "פורטוגזית",
      Spanish: "ספרדית", Turkish: "טורקית", Yiddish: "יידיש"
    },
    ar: {
      Arabic: "العربية", English: "الإنجليزية", Japanese: "اليابانية",
      Ladino: "اللادينو", Latin: "اللاتينية", Maltese: "المالطية",
      Persian: "الفارسية", Polish: "البولندية", Portuguese: "البرتغالية",
      Spanish: "الإسبانية", Turkish: "التركية", Yiddish: "اليديشية"
    }
  };
  function normalizedTranslationWordCount(query) {
    const normalized = AynAyn.normalizeText(query);
    if (!normalized) {
      return 0;
    }

    const segments = AynAyn.segmentText(normalized);
    if (segments === null) {
      return normalized.split(" ").length;
    }

    return segments.filter(function (segment) {
      return segment.isword;
    }).length;
  }

  function containsJapaneseOrChineseCharacter(query) {
    return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(AynAyn.normalizeText(query));
  }

  function isEtymologyLookupText(query) {
    const normalized = AynAyn.normalizeText(query);
    if (!normalized || /\s/u.test(normalized)) {
      return false;
    }

    const parts = normalized.split("-");
    return parts.length <= 3 && parts.every(function (part) {
      return part && normalizedTranslationWordCount(part) === 1;
    });
  }

  function russianSourceLanguageGenitive(source) {
    const knownGenitive = RUSSIAN_SOURCE_LANGUAGE_GENITIVES[source.code];
    if (knownGenitive) {
      return knownGenitive;
    }

    let russianLabel = source.label;
    try {
      if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
        russianLabel = new Intl.DisplayNames(["ru"], {
          type: "language"
        }).of(source.code) || russianLabel;
      }
    } catch (error) {
      // Keep the known English label inside a grammatically neutral fallback.
    }
    return "языка «" + russianLabel + "»";
  }

  function localizedSourceLanguageLabel(source, locale) {
    const knownLabel = LOCALIZED_SOURCE_LANGUAGE_LABELS[locale][source.label];
    if (knownLabel) {
      return knownLabel;
    }
    try {
      if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
        return new Intl.DisplayNames([locale], { type: "language" }).of(source.code) || source.label;
      }
    } catch (error) {
      // Retain the descriptor label if a language code is not supported.
    }
    return source.label;
  }

  function buildTranslationPrompt(query, source, target, includeEtymology, promptMode = "standard") {
    if (promptMode === "standard") {
      return buildStandardTranslationPrompt(query, source, target, includeEtymology);
    }
    if (promptMode !== "extended") throw new RangeError("Unknown AI prompt mode: " + promptMode);
    const normalizedQuery = AynAyn.normalizeText(query);
    const omitQuotes = source.quoteQuery === false ||
      (target.code === "he" &&
        containsJapaneseOrChineseCharacter(normalizedQuery));
    const formattedQuery = omitQuotes
      ? normalizedQuery
      : JSON.stringify(normalizedQuery);
    const usesEtymology = includeEtymology && isEtymologyLookupText(normalizedQuery);
    if (target.code === "ru") {
      let russianQuery = formattedQuery;
      if (usesEtymology) {
        russianQuery = /\p{Script=Cyrillic}/u.test(normalizedQuery) ||
          containsJapaneseOrChineseCharacter(normalizedQuery)
          ? JSON.stringify(normalizedQuery)
          : normalizedQuery;
      }
      const russianSourceClause = source.code === "auto" ? "" : " с " + russianSourceLanguageGenitive(source);
      return "Перевод" + russianSourceClause + " " + russianQuery +
        (usesEtymology ? " на русский или объяснение значения по-русски, со словарём и этимологией" :
          " на русский или объяснение значения по-русски, с расширенным словарём, ответь по-русски");
    }
    if (target.code === "he") {
      const hebrewSourceClause = source.code === "auto"
        ? "" : " (מ" + localizedSourceLanguageLabel(source, "he") + ")";
      return "תרגם " + formattedQuery + hebrewSourceClause +
        " לעברית או הסבר את המשמעות בעברית, עם מילון מורחב" + (usesEtymology ? " ואטימולוגיה" : "") +
        ", והשב בעברית";
    }
    if (target.code === "ar") {
      const arabicSourceClause = source.code === "auto"
        ? "" : " (من " + localizedSourceLanguageLabel(source, "ar") + ")";
      return "اكتب المقدمة والترجمة والشرح المعجمي بالكامل باللغة العربية. ترجم " + formattedQuery + arabicSourceClause +
        " إلى العربية أو اشرح المعنى بالعربية، مع قاموس موسع" + (usesEtymology ? " وشرح أصل الكلمة" : "") +
        "، واكتب الإجابة والشرح بالكامل باللغة العربية";
    }
    const sourceClause = source.code === "auto"
      ? ""
      : " (from " + source.label + ")";
    if (usesEtymology) {
      return "translate " + formattedQuery + sourceClause +
        " to " + target.label + " or explain its meaning in " + target.label + "," +
        " with extended dictionary and etymology, reply in " + target.label;
    }
    return "translate " + formattedQuery + sourceClause +
      " to " + target.label + " or explain its meaning in " + target.label + "," +
      " with extended dictionary, reply in " + target.label;
  }

  function buildStandardTranslationPrompt(query, source, target, includeEtymology) {
    const normalizedQuery = AynAyn.normalizeText(query);
    const omitQuotes = source.quoteQuery === false ||
      (target.code === "he" &&
        containsJapaneseOrChineseCharacter(normalizedQuery));
    const formattedQuery = omitQuotes
      ? normalizedQuery
      : JSON.stringify(normalizedQuery);
    const usesEtymology = includeEtymology && isEtymologyLookupText(normalizedQuery);
    if (target.code === "ru") {
      const russianSourceClause = source.code === "auto"
        ? ""
        : " с " + russianSourceLanguageGenitive(source);
      let russianQuery = formattedQuery;
      if (usesEtymology) {
        russianQuery = /\p{Script=Cyrillic}/u.test(normalizedQuery) ||
          containsJapaneseOrChineseCharacter(normalizedQuery)
          ? JSON.stringify(normalizedQuery)
          : normalizedQuery;
      }
      return "Перевод" + russianSourceClause + " " + russianQuery +
        (usesEtymology ? " со словарём и этимологией" :
          " на русский с расширенным словарём, ответь по-русски");
    }
    if (target.code === "he") {
      const hebrewSourceClause = source.code === "auto"
        ? "" : " מ" + localizedSourceLanguageLabel(source, "he");
      return "תרגם " + formattedQuery + hebrewSourceClause +
        " לעברית עם מילון מורחב" + (usesEtymology ? " ואטימולוגיה" : "") +
        ", והשב בעברית";
    }
    if (target.code === "ar") {
      const arabicSourceClause = source.code === "auto"
        ? "" : " من " + localizedSourceLanguageLabel(source, "ar");
      return "اكتب المقدمة والترجمة والشرح المعجمي بالكامل باللغة العربية. ترجم " + formattedQuery + arabicSourceClause +
        " إلى العربية مع قاموس موسع" + (usesEtymology ? " وشرح أصل الكلمة" : "") +
        "، واكتب الإجابة والشرح بالكامل باللغة العربية";
    }
    const sourceClause = source.code === "auto"
      ? ""
      : " from " + source.label;
    if (usesEtymology) {
      return "translate " + formattedQuery + sourceClause +
        " to " + target.label +
        " with extended dictionary and etymology, reply in " + target.label;
    }
    return "translate " + formattedQuery + sourceClause +
      " to " + target.label +
      " with extended dictionary, reply in " + target.label;
  }

export { buildTranslationPrompt, containsJapaneseOrChineseCharacter, isEtymologyLookupText, normalizedTranslationWordCount };
