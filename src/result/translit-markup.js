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
import { transliteratePartsForTarget } from "../lex/lat/latin.js";
import { isGeezNumeralText } from "../lex/geez-numerals.js";

const HANGUL_WORD = /^(?=\p{Script=Hangul})[\p{Script=Hangul}\p{M}]+$/u;
const HAN_WORD = /^(?=\p{Script=Han})[\p{Script=Han}\p{M}]+$/u;
const BOPOMOFO_WORD = /^(?=.*\p{Script=Bopomofo})[\p{Script=Bopomofo}\p{M}\p{Zs}\u02c9\u02ca\u02c7\u02cb\u02d9]+$/u;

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

function recoveredPointOverlay(pointed, source, className, content = '') {
  return '<span class="' + className + '" aria-hidden="true" data-pointed="' +
    AynAyn.escapeHtml(pointed) + '"' + (source === null ? '' : ' data-source="' + AynAyn.escapeHtml(source) + '"') +
    '>' + content + '</span>';
}

function renderWordText(text, liftShadda, highlightedPositions) {
  const escapeText = value => {
    const escaped = AynAyn.escapeHtml(value);
    // The lifted shadda is specific to the Hebrew transliteration.
    return liftShadda ? escaped.replace(/\u0651/g, '<span class="lift-shadda">\u0651</span>') : escaped;
  };
  if (!highlightedPositions?.length) return escapeText(text);

  const points = new Set(highlightedPositions);
  const accentText = value => '<span class="translit-recovered-vowel">' + escapeText(value) + '</span>';
  return Array.from(text.matchAll(/\P{M}\p{M}*|\p{M}+/gu), ({ 0: cluster, index }) => {
    if (!liftShadda) {
      return points.has(index) ? accentText(cluster) : escapeText(cluster);
    }

    const withoutShadda = cluster.replace(/\u0651/g, '');
    const source = cluster.replace(/./gus, (character, offset) =>
      character === '\u0651' || points.has(index + offset) ? '' : character);
    const renderShadda = offset => points.has(index + offset)
      ? '<span class="lift-shadda translit-recovered-vowel">\u0651</span>'
      : '<span class="lift-shadda">\u0651</span>';
    if (source === withoutShadda) {
      return Array.from(cluster.matchAll(/[^ّ]+|ّ/gu), ({ 0: part, index: offset }) =>
        part === '\u0651' ? renderShadda(offset) : escapeText(part)).join('');
    }

    const shaddas = Array.from(cluster.matchAll(/\u0651/g), match => renderShadda(match.index)).join('');
    const base = points.has(index) ? /^\P{M}/u.exec(withoutShadda)?.[0] : null;
    if (base && !source) return accentText(withoutShadda) + shaddas;

    // Compare glyphs with their base letter so the marks keep their anchors.
    // For a highlighted consonant, mask only the unhighlighted marks.
    const accent = base
      ? recoveredPointOverlay(withoutShadda, null, 'translit-recovered-vowel--point',
        recoveredPointOverlay(base + source, base, 'translit-unchanged-points'))
      : recoveredPointOverlay(withoutShadda, source, 'translit-recovered-vowel--point');
    return '<span class="translit-pointed-letter" dir="rtl">' + escapeText(withoutShadda) +
      accent + '</span>' + shaddas;
  }).join("");
}

function wrapWordMarkup(tag, clickablePart, content, modifierClass, direction, language) {
  const classes = [clickablePart && "translit-word", modifierClass].filter(Boolean).join(" ");
  return "<" + tag + (classes ? " class=\"" + classes + "\"" : "") +
    (clickablePart ? " data-part-id=\"" + String(clickablePart.id) + "\"" : "") +
    (direction ? " dir=\"" + direction + "\"" : "") + (language ? " lang=\"" + language + "\"" : "") + ">" +
    content + "</" + tag + ">";
}

export function buildTranslitWordMarkup(clickablePart, text, modifierClass, liftShadda = false, direction = "", language = "", recoveredModifiers) {
  const tag = HAN_WORD.test(text) || HANGUL_WORD.test(text) || BOPOMOFO_WORD.test(text) ||
    recoveredModifiers?.length || liftShadda && /\u0651/u.test(text) ? "nobr" : "span";
  return wrapWordMarkup(tag, clickablePart, renderWordText(text, liftShadda, recoveredModifiers), modifierClass, direction, language);
}

function buildKoreanReadingMarkup(clickablePart, text, combined) {
  const colon = text.indexOf(":");
  const first = colon < 0 ? text : text.slice(0, colon + 1);
  const classes = combined ? "translit-word--transliterated" : "";
  const open = combined ? '<span class="translit-pair-separator" aria-hidden="true">(</span>' : "";
  const close = combined ? '<span aria-hidden="true">)</span>' : "";
  const firstMarkup = wrapWordMarkup("span", clickablePart, AynAyn.escapeHtml(first), classes);
  // Attach each parenthesis to its reading. Only a complete reading can move to the next line.
  const content = colon < 0 ? "<nobr>" + open + firstMarkup + close + "</nobr>" :
    "<nobr>" + open + firstMarkup + "</nobr><wbr><nobr>" +
    wrapWordMarkup("span", clickablePart, AynAyn.escapeHtml(text.slice(colon + 1)), classes) + close + "</nobr>";
  return '<span class="translit-reading" dir="ltr">' + content + "</span>";
}

function buildOriginalWordMarkup(clickablePart, part, modifierClass, direction) {
  const vocalized = part.sourceVocalization;
  if (!vocalized?.recoveredModifiers.length) {
    return buildTranslitWordMarkup(clickablePart, part.src, modifierClass, false, direction);
  }

  const text = AynAyn.escapeHtml(vocalized.text);
  const accent = recoveredPointOverlay(vocalized.text, part.src, 'translit-source-recovered-point');
  const classes = [modifierClass, "translit-vocalized-word"].filter(Boolean).join(" ");
  return wrapWordMarkup("nobr", clickablePart, text + accent, classes, "auto", "ar");
}

export function prepareTransliteratedContent(model, includePaneId = true, displayPreferences = {}) {
    if (model.cjkLanguage) displayPreferences = { ...displayPreferences, cjkLanguage: model.cjkLanguage };
    if (model.tashkeelReadings) displayPreferences = {
      ...displayPreferences, tashkeelReadings: model.tashkeelReadings
    };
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
    const canSelectWord = model.allowSingleWordLookup || model.parts.filter(part => part.isword).length > 1;
    const parts = displayMode === "original" ? model.parts :
      transliteratePartsForTarget(model.parts, displayPreferences?.translitTarget, displayPreferences, model.wordContext);
    const displayParts = displayMode === "translit" || displayPreferences?.restoreArabicSourceHarakat === true ? parts :
      parts.map(part => part.sourceVocalization ? { ...part, sourceVocalization: undefined } : part);
    const verseBoundaries = verseNumberBoundaries(displayParts, displayMode);
    let displayOffset = 0;
    for (const [index, part] of displayParts.entries()) {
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

      const clickablePart = canSelectWord ? part : null;
      const koreanReading = trans !== part.src && HANGUL_WORD.test(part.src);
      if (displayMode === "original") {
        markup += buildOriginalWordMarkup(clickablePart, part);
        continue;
      }

      if (displayMode === "combined") {
        if (trans === part.src) {
          markup += buildOriginalWordMarkup(clickablePart, part, "translit-word--original", latin ? "auto" : "");
          continue;
        }

        if (koreanReading) {
          markup += '<span class="translit-pair">' +
            buildOriginalWordMarkup(clickablePart, part, "translit-word--original", "auto") + " <wbr>" +
            buildKoreanReadingMarkup(clickablePart, trans, true) + "<wbr></span>";
          continue;
        }

        markup += "<span class=\"translit-pair\">" +
          buildOriginalWordMarkup(clickablePart, part, "translit-word--original", latin ? "auto" : "") +
          (HAN_WORD.test(part.src) || BOPOMOFO_WORD.test(part.src)
            ? "<wbr><span class=\"translit-pair-separator translit-pair-opening\" aria-hidden=\"true\">(</span>"
            : "<span class=\"translit-pair-separator\" aria-hidden=\"true\">&nbsp;(</span>") +
          (part.kana ? buildTranslitWordMarkup(clickablePart, part.kana, "translit-word--kana", false, "ltr", "ja") +
            "<span class=\"translit-pair-separator\">, </span>" : "") +
          (part.bopomofo ? buildTranslitWordMarkup(clickablePart, part.bopomofo, "translit-word--bopomofo", false, "ltr", "zh-TW") +
            "<span class=\"translit-pair-separator\">, </span>" : "") +
          buildTranslitWordMarkup(clickablePart, trans, "translit-word--transliterated", !latin, latin ? "ltr" : "", "", part.recoveredModifiers) +
          ")</span>";
        const nextPart = displayParts[index + 1];
        if (nextPart?.isword && !nextPart.spaceBefore && /^[\p{L}\p{N}]/u.test(nextPart.src) &&
            /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(part.src)) {
          markup += " ";
        }
        continue;
      }

      markup += koreanReading ? buildKoreanReadingMarkup(clickablePart, trans, false) :
        buildTranslitWordMarkup(clickablePart, trans, "", !latin, latin ? "ltr" : "", "", part.recoveredModifiers);
    }

    markup += "</div>";
    return markup;
  }
