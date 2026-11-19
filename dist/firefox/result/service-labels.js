/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { LANGUAGE_ABBREVIATIONS } from "./constants.js";

export function codeFromTitle(title) {
    const match = title && title.match(/\(([^)]+)\)/);
    if (!match) {
      return "";
    }
    return LANGUAGE_ABBREVIATIONS[match[1]] || match[1].slice(0, 2);
  }

export function googleTranslationCaption(
    service,
    titlePrefix,
    captionPrefix
  ) {
    const title = service.title;
    const pieces = title.slice(titlePrefix.length).split(">");
    if (pieces.length !== 2) {
      return "";
    }
    const explicitSourceCode = String(
      service.translationSourceCode || ""
    ).trim().toLowerCase();
    const explicitTargetCode = String(
      service.translationTargetCode || ""
    ).trim().toLowerCase();
    const automaticSource = explicitSourceCode
      ? explicitSourceCode === "auto"
      : pieces[0].trim().toLowerCase() === "auto";
    const source = explicitSourceCode || (
      LANGUAGE_ABBREVIATIONS[pieces[0]] || pieces[0].slice(0, 2)
    ).toLowerCase();
    const target = explicitTargetCode || (
      LANGUAGE_ABBREVIATIONS[pieces[1]] || pieces[1].slice(0, 2)
    ).toLowerCase();
    if (automaticSource) {
      return captionPrefix + "(" + target + ")";
    }
    return captionPrefix + "(" + source + ">" + target + ")";
  }

export function shortLabelForService(service) {
    const title = service.title;

    if (title === "Google Search") {
      return "Google";
    }
    if (title === "Google Search (transliteration)") {
      return "Google (trl)";
    }
    if (title === "Google Books") {
      return "Google Books";
    }
    if (title === "WolframAlpha") {
      return "Wolfram";
    }
    if (title === "Answers.com") {
      return "Answers";
    }
    if (title.indexOf("Yandex Search") === 0) {
      return "Yandex";
    }

    if (
      title.indexOf("Google AI trans ") === 0 &&
      title.indexOf(">") > 0
    ) {
      return googleTranslationCaption(
        service,
        "Google AI trans ",
        "GAiTr"
      );
    }

    if (title.indexOf("Google ") === 0 && title.indexOf(">") > 0) {
      return googleTranslationCaption(service, "Google ", "GTr");
    }

    if (title.indexOf("Google Translate -> ") === 0) {
      try {
        const parsed = new URL(service.url);
        const source = (parsed.searchParams.get("sl") || "auto").toLowerCase();
        const target = (parsed.searchParams.get("tl") || title.slice(-2)).toLowerCase();
        return "GTr(" + source + ">" + target + ")";
      } catch (error) {
        return "GTranslate";
      }
    }

    if (title.indexOf("Wiktionary (") === 0) {
      return "W..y(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikipedia (") === 0) {
      return "Wiki(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikisource (") === 0) {
      return "WikiSrc(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikiquote (") === 0) {
      return "WiQt(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikivoyage (") === 0) {
      return "WT(" + codeFromTitle(title) + ")";
    }

    return title;
  }

export function flattenServiceLink(group, link) {
    return Object.assign({}, link, {
      groupTitle: group.title,
      chipLabel: shortLabelForService(link)
    });
  }

export function notFoundFallbackServiceFor(service) {
    if (!service || !service.notFoundFallbackService) {
      return null;
    }

    return flattenServiceLink(
      { title: service.groupTitle || "" },
      service.notFoundFallbackService
    );
  }

export function flattenServices(model) {
    const flattened = [];

    for (const group of model.groups) {
      for (const link of group.links) {
        flattened.push(flattenServiceLink(group, link));
      }
    }

    return flattened;
  }
