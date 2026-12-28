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
    const previousMode = activeTashkeelMode(previousPreferences);
    const nextMode = activeTashkeelMode(nextPreferences);
    return previousMode !== nextMode || Boolean(nextMode) &&
      ["arabicProsodyFilter", "arabicDictionaryAgreement"].some(key =>
        (previousPreferences?.[key] === true) !== (nextPreferences?.[key] === true));
}

export function arabicReadingChanged(previous, next) {
    const profile = AynAyn.resolveArabicReadingProfile(next);
    if (AynAyn.resolveArabicReadingProfile(previous) !== profile) return true;
    return AynAyn.ARABIC_READING_PROFILES.find(item => item.value === profile)?.suboptions?.some(({ id }) =>
      (previous?.[id] ?? AynAyn.DEFAULT_PREFERENCES[id]) !==
      (next?.[id] ?? AynAyn.DEFAULT_PREFERENCES[id])) ?? false;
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
      (nextPreferences?.translitTarget !== "latin" || nextPreferences?.smartLatin !== false) &&
        arabicReadingChanged(previousPreferences, nextPreferences) ||
      (nextPreferences?.translitTarget === "latin" && nextPreferences?.smartLatin !== false &&
        ["omitSilentArticleLetters", "replaceShadda", "ignoreStandaloneMadda"]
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
        key !== "closeHistoryOnOutsideClick" &&
        key !== "translitFontSize" &&
        key !== "translitDisplayMode" &&
        key !== "restoreArabicSourceHarakat" &&
        key !== "arabicTashkeelMode" &&
        key !== "arabicProsodyFilter" &&
        key !== "arabicDictionaryAgreement" &&
        key !== "arabicReadingProfile" &&
        !AynAyn.ARABIC_READING_PROFILES.some(profile => profile.legacyPreference === key ||
          profile.suboptions?.some(option => option.id === key)) &&
        key !== "translitTarget" &&
        key !== "smartLatin" &&
        key !== "keepPrimaryGoogleAiSelected" &&
        key !== "stickyServiceTitle" &&
        key !== "automaticDownloads" &&
        key !== "automaticUpdates" &&
        key !== "respectDataSaving" &&
        key !== "fakeDataSaving" &&
        key !== "showScriptDetectionDiagnostics" &&
        key !== "chineseMenuTransliteration" &&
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
