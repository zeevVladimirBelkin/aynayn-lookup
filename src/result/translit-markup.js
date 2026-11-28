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

function displayTextForPart(part, displayMode) {
  return String((displayMode === "original" ? part.sourceVocalization?.text ?? part.src : part.trans) ?? "");
}

export function verseNumberBoundaries(parts, displayMode) {
    let text = "";
    const punctuation = new Set(), boundaries = new Map();
    for (const part of parts) {
      if (displayMode !== "original" && part.spaceBefore) text += " ";
      const fragment = displayTextForPart(part, displayMode);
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

function recoveredPointOverlay(pointed, source, className) {
  return '<span class="' + className + '" aria-hidden="true" data-pointed="' +
    AynAyn.escapeHtml(pointed) + '" data-source="' + AynAyn.escapeHtml(source) + '"></span>';
}

function renderWordText(text, liftShadda, recoveredVowels) {
  const escapeText = value => {
    const escaped = AynAyn.escapeHtml(value);
    // The lifted shadda is specific to the Hebrew transliteration.
    return liftShadda ? escaped.replace(/\u0651/g, '<span class="lift-shadda">\u0651</span>') : escaped;
  };
  if (!recoveredVowels?.length) return escapeText(text);

  const points = new Set(recoveredVowels);
  return Array.from(text.matchAll(/\P{M}\p{M}*|\p{M}+/gu), ({ 0: cluster, index }) => {
    if (!liftShadda) {
      return points.has(index) ? '<span class="translit-recovered-vowel">' + escapeText(cluster) + '</span>'
        : escapeText(cluster);
    }

    const withoutShadda = cluster.replace(/\u0651/g, '');
    const source = cluster.replace(/./gus, (character, offset) =>
      character === '\u0651' || points.has(index + offset) ? '' : character);
    if (source === withoutShadda) return escapeText(cluster);

    // Shape the vowel together with its Hebrew letter. Keep the separately
    // lifted shadda outside that cluster so it cannot change the vowel anchor.
    return '<span class="translit-pointed-letter" dir="rtl">' + escapeText(withoutShadda) +
      recoveredPointOverlay(withoutShadda, source, 'translit-recovered-vowel--point') +
      '</span>' + escapeText(cluster.replace(/[^\u0651]/g, ''));
  }).join("");
}

function wrapWordMarkup(tag, clickablePart, content, modifierClass, direction, language) {
  const classes = [clickablePart && "translit-word", modifierClass].filter(Boolean).join(" ");
  return "<" + tag + (classes ? " class=\"" + classes + "\"" : "") +
    (clickablePart ? " data-part-id=\"" + String(clickablePart.id) + "\"" : "") +
    (direction ? " dir=\"" + direction + "\"" : "") + (language ? " lang=\"" + language + "\"" : "") + ">" +
    content + "</" + tag + ">";
}

export function buildTranslitWordMarkup(clickablePart, text, modifierClass, liftShadda = false, direction = "", language = "", recoveredVowels) {
  const tag = recoveredVowels?.length || liftShadda && /\u0651/u.test(text) ? "nobr" : "span";
  return wrapWordMarkup(tag, clickablePart, renderWordText(text, liftShadda, recoveredVowels), modifierClass, direction, language);
}

function buildOriginalWordMarkup(clickablePart, part, modifierClass, direction) {
  const vocalized = part.sourceVocalization;
  if (!vocalized?.recoveredVowels.length) {
    return buildTranslitWordMarkup(clickablePart, part.src, modifierClass, false, direction);
  }

  const text = AynAyn.escapeHtml(vocalized.text);
  const accent = recoveredPointOverlay(vocalized.text, part.src, 'translit-source-recovered-point');
  const classes = [modifierClass, "translit-vocalized-word"].filter(Boolean).join(" ");
  return wrapWordMarkup("nobr", clickablePart, text + accent, classes, "auto", "ar");
}

export function prepareTransliteratedContent(model, includePaneId = true, displayPreferences = {}) {
    if (model.tashkeelReadings) displayPreferences = { ...displayPreferences, tashkeelReadings: model.tashkeelReadings };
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
    const parts = displayMode === "original" ? model.parts :
      transliteratePartsForTarget(model.parts, displayPreferences?.translitTarget, displayPreferences, model.wordContext);
    const displayParts = displayMode === "translit" || displayPreferences?.restoreArabicSourceHarakat === true ? parts :
      parts.map(part => part.sourceVocalization ? { ...part, sourceVocalization: undefined } : part);
    const verseBoundaries = verseNumberBoundaries(displayParts, displayMode);
    let displayOffset = 0;
    for (const part of displayParts) {
      if (displayMode !== "original" && part.spaceBefore) {
        markup += " ";
        displayOffset += 1;
      }
      const displayedText = displayTextForPart(part, displayMode);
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
        markup += buildOriginalWordMarkup(clickablePart, part);
        continue;
      }

      if (displayMode === "combined") {
        if (trans === part.src) {
          markup += buildOriginalWordMarkup(clickablePart, part, "translit-word--original", latin ? "auto" : "");
          continue;
        }

        markup += "<span class=\"translit-pair\">" +
          buildOriginalWordMarkup(clickablePart, part, "translit-word--original", latin ? "auto" : "") +
          "<span class=\"translit-pair-separator\" aria-hidden=\"true\">&nbsp;(</span>" +
          (part.kana ? buildTranslitWordMarkup(clickablePart, part.kana, "translit-word--kana", false, "ltr", "ja") +
            "<span class=\"translit-pair-separator\">, </span>" : "") +
          buildTranslitWordMarkup(clickablePart, trans, "translit-word--transliterated", !latin, latin ? "ltr" : "", "", part.recoveredVowels) +
          ")</span>";
        continue;
      }

      markup += buildTranslitWordMarkup(clickablePart, trans, "", !latin, latin ? "ltr" : "", "", part.recoveredVowels);
    }

    markup += "</div>";
    return markup;
  }
