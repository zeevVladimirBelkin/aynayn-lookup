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
import { SCRIPT_TRANSLITERATION_PREFERENCE_IDS } from "../lex/lat/script-options.js";
import { activeTashkeelMode } from "../lex/tashkeel/modes.js";
import { DEFAULT_TRANSLIT_FONT_SIZE, MIN_TRANSLIT_FONT_SIZE, MAX_TRANSLIT_FONT_SIZE } from "./constants.js";
import { normalizeTranslitDisplayMode } from "./translit-markup.js";

export function normalizeTranslitFontSize(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return DEFAULT_TRANSLIT_FONT_SIZE;
    }

    return Math.max(
      MIN_TRANSLIT_FONT_SIZE,
      Math.min(MAX_TRANSLIT_FONT_SIZE, Math.round(parsed))
    );
  }

export function tashkeelSettingsChanged(previousPreferences, nextPreferences) {
    return activeTashkeelMode(previousPreferences) !== activeTashkeelMode(nextPreferences);
}

export function translitDisplayModeChanged(previousPreferences, nextPreferences) {
    const displayMode = normalizeTranslitDisplayMode(nextPreferences?.translitDisplayMode);
    return normalizeTranslitDisplayMode(previousPreferences?.translitDisplayMode) !== displayMode ||
      tashkeelSettingsChanged(previousPreferences, nextPreferences) ||
      (previousPreferences?.translitTarget === "latin") !==
      (nextPreferences?.translitTarget === "latin") ||
      (previousPreferences?.smartLatin !== false) !== (nextPreferences?.smartLatin !== false) ||
      (previousPreferences?.suppressComments ?? AynAyn.DEFAULT_PREFERENCES.suppressComments) !==
        (nextPreferences?.suppressComments ?? AynAyn.DEFAULT_PREFERENCES.suppressComments) ||
      (nextPreferences?.translitTarget === "latin" && nextPreferences?.smartLatin !== false &&
        ["omitSilentArticleLetters", "replaceShadda", "ignoreStandaloneMadda", "ancientHejaziReading"]
          .some(key => (previousPreferences?.[key] ?? AynAyn.DEFAULT_PREFERENCES[key]) !==
            (nextPreferences?.[key] ?? AynAyn.DEFAULT_PREFERENCES[key]))) ||
      SCRIPT_TRANSLITERATION_PREFERENCE_IDS.some(key =>
        (previousPreferences?.[key] ?? AynAyn.DEFAULT_PREFERENCES[key]) !==
        (nextPreferences?.[key] ?? AynAyn.DEFAULT_PREFERENCES[key]));
  }

export function preferencesRequireLookupRefresh(previousPreferences, nextPreferences) {
    // Add ordinary Google Search on the next lookup if Google AI was already available.
    const pinEnabledWithGoogleAi = !previousPreferences.keepPrimaryGoogleAiSelected &&
      nextPreferences.keepPrimaryGoogleAiSelected && previousPreferences.google_translate;
    const keys = new Set(
      Object.keys(previousPreferences).concat(Object.keys(nextPreferences))
    );

    for (const key of keys) {
      if (
        key !== "translate" &&
        key !== "translitFontSize" &&
        key !== "translitDisplayMode" &&
        key !== "restoreArabicSourceHarakat" &&
        key !== "arabicTashkeelMode" &&
        key !== "translitTarget" &&
        key !== "smartLatin" &&
        key !== "keepPrimaryGoogleAiSelected" &&
        !(pinEnabledWithGoogleAi && key === "google_search" && nextPreferences.google_search === true) &&
        !SCRIPT_TRANSLITERATION_PREFERENCE_IDS.includes(key)
      ) {
        const previous = previousPreferences[key];
        const next = nextPreferences[key];
        if (previous === next) continue;
        if (Array.isArray(previous) && Array.isArray(next) &&
            previous.length === next.length && previous.every((value, index) => value === next[index])) continue;
        return true;
      }
    }

    return false;
  }
