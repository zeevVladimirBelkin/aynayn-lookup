/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "../common-module.js";
import { transliteratePartsForTarget } from "../lex/lat/latin.js";
import { isGeezNumeralText } from "../lex/geez-numerals.js";

export function normalizeTranslitDisplayMode(value) {
    return value === "original" || value === "combined" ? value : "translit";
  }

export function verseNumberBoundaries(parts, displayMode) {
    let text = "";
    const punctuation = new Set(), boundaries = new Map();
    for (const part of parts) {
      if (displayMode !== "original" && part.spaceBefore) text += " ";
      const fragment = String((displayMode === "original" ? part.src : part.trans) ?? "");
      if (!part.isword) {
        for (const match of fragment.matchAll(/[﴿﴾]/gu)) punctuation.add(text.length + match.index);
      }
      text += fragment;
    }
    for (const match of text.matchAll(/﴿\p{Decimal_Number}+﴾/gu)) {
      const closing = match.index + match[0].length - 1;
      // Wrap only complete verse markers whose brackets are punctuation.
      // The number can be a separate clickable word; its ID stays intact.
      if (punctuation.has(match.index) && punctuation.has(closing)) {
        boundaries.set(match.index, "open");
        boundaries.set(closing, "close");
      }
    }
    return boundaries;
  }

export function buildTranslitPunctuationMarkup(text, offset, boundaries) {
    let markup = "", start = 0;
    for (const match of text.matchAll(/[﴿﴾]/gu)) {
      markup += AynAyn.escapeHtml(text.slice(start, match.index));
      const boundary = boundaries.get(offset + match.index);
      if (boundary === "open") markup += '<bdi class="translit-verse-number" dir="rtl">';
      markup += match[0];
      if (boundary === "close") markup += "</bdi>";
      start = match.index + 1;
    }
    return markup + AynAyn.escapeHtml(text.slice(start));
  }

export function buildTranslitWordMarkup(clickablePart, text, modifierClass, liftShadda = false, direction = "", language = "") {
  const classes = [clickablePart && "translit-word", modifierClass].filter(Boolean).join(" ");
  // Wrap Arabic shadda (U+0651) in a span to lift it above the base character
  // Only apply to transliterated Hebrew text, not original Arabic
  const escapedText = AynAyn.escapeHtml(text);
  const processedText = liftShadda ? escapedText.replace(/\u0651/g, '<span class="lift-shadda">\u0651</span>') : escapedText;
  return "<span" + (classes ? " class=\"" + classes + "\"" : "") +
    (clickablePart ? " data-part-id=\"" + String(clickablePart.id) + "\"" : "") +
    (direction ? " dir=\"" + direction + "\"" : "") + (language ? " lang=\"" + language + "\"" : "") + ">" +
    processedText +
    "</span>";
}

export function prepareTransliteratedContent(model, includePaneId = true, displayPreferences = {}) {
    const displayMode = normalizeTranslitDisplayMode(
      displayPreferences?.translitDisplayMode
    );
    const latinTarget = displayPreferences?.translitTarget === "latin" && displayMode !== "original";

    let markup = "<div" + (includePaneId ? ' id="directedResult"' : "") + ' class="translit-result"';
    if (latinTarget && displayMode === "translit") {
      markup += " dir=\"ltr\" align=\"left\" lang=\"und-Latn\"";
    } else if (model.direction === "rtl" || model.script === "impar") {
      markup += " dir=\"rtl\" align=\"right\" lang=\"he\"";
    }
    markup += ">";

    // Keep provider/word-click forms intact; script switches affect display only.
    const hasMultipleWords = model.parts.filter(part => part.isword).length > 1;
    const displayParts = displayMode === "original" ? model.parts :
      transliteratePartsForTarget(model.parts, displayPreferences?.translitTarget, displayPreferences, model.wordContext);
    const verseBoundaries = verseNumberBoundaries(displayParts, displayMode);
    let displayOffset = 0;
    for (const part of displayParts) {
      if (displayMode !== "original" && part.spaceBefore) {
        markup += " ";
        displayOffset += 1;
      }
      const displayedText = String((displayMode === "original" ? part.src : part.trans) ?? "");
      const partOffset = displayOffset;
      displayOffset += displayedText.length;
      const trans = part.trans;
      const latin = latinTarget || (trans !== part.src && /\p{Script=Latin}/u.test(trans) &&
        !/\p{Script=Hebrew}/u.test(trans));
      if (!part.isword) {
        if (displayMode === "combined" && isGeezNumeralText(part.src) && trans !== part.src) {
          markup += "<span class=\"translit-pair translit-numeral-pair\" dir=\"ltr\">" +
            "<span class=\"translit-numeral--original\">" + AynAyn.escapeHtml(part.src) + "</span>" +
            "<span class=\"translit-pair-separator\" aria-hidden=\"true\">&nbsp;(</span>" +
            "<span class=\"translit-numeral--transliterated\">" + AynAyn.escapeHtml(trans) + "</span>)</span>";
        } else {
          markup += buildTranslitPunctuationMarkup(displayedText, partOffset, verseBoundaries);
        }
        continue;
      }

      const clickablePart = hasMultipleWords ? part : null;
      if (displayMode === "original") {
        markup += buildTranslitWordMarkup(clickablePart, part.src);
        continue;
      }

      if (displayMode === "combined") {
        if (trans === part.src) {
          markup += buildTranslitWordMarkup(clickablePart, part.src, "translit-word--original", false, latin ? "auto" : "");
          continue;
        }

        markup += "<span class=\"translit-pair\">" +
          buildTranslitWordMarkup(clickablePart, part.src, "translit-word--original", false, latin ? "auto" : "") +
          "<span class=\"translit-pair-separator\" aria-hidden=\"true\">&nbsp;(</span>" +
          (part.kana ? buildTranslitWordMarkup(clickablePart, part.kana, "translit-word--kana", false, "ltr", "ja") +
            "<span class=\"translit-pair-separator\">, </span>" : "") +
          buildTranslitWordMarkup(clickablePart, trans, "translit-word--transliterated", !latin, latin ? "ltr" : "") +
          ")</span>";
        continue;
      }

      markup += buildTranslitWordMarkup(clickablePart, trans, "", !latin, latin ? "ltr" : "");
    }

    markup += "</div>";
    return markup;
  }
