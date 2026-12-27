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
import { transliterate2 } from "../lex/alifAlef.js";
import { transliteratePartsForTarget, joinTransliteratedParts } from "../lex/lat/latin.js";
import { prepareCjkTransliteration, resolveCjkLanguage } from "../lex/cjk.js";
import { getChineseDictionaryRevision } from "../lex/zh/chinese.js";
import { prepareHindiTransliteration } from "../lex/hi/hindi.js";

const contextText = entry => entry.wordContext?.text || entry.text;
const fold = text => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/gu, " ").trim();

export class HistoryTransliterationSearch {
  constructor(onPrepared) {
    this.onPrepared = onPrepared;
    this.cache = new Map();
    this.prepared = new Set();
    this.preferences = {};
    this.preferencesKey = "";
    this.generation = 0;
    this.chineseRevision = getChineseDictionaryRevision();
  }

  setPreferences(preferences) {
    const key = JSON.stringify(preferences);
    if (key === this.preferencesKey) return false;
    this.preferences = preferences;
    this.preferencesKey = key;
    this.cache.clear();
    this.prepared.clear();
    this.chineseRevision = getChineseDictionaryRevision();
    this.generation++;
    return true;
  }

  retain(entries) {
    const texts = new Set(entries.map(contextText));
    for (const text of this.cache.keys()) {
      if (!texts.has(text)) this.cache.delete(text);
    }
  }

  query(text) {
    const needle = fold(text);
    const letters = (needle.match(/\p{L}/gu) || []).filter(letter =>
      !/\p{Script=Common}|\p{Script=Inherited}/u.test(letter));
    // Modifier letters such as the transliterated ayn and hamza can have
    // Script=Common. They must not disqualify an otherwise Latin query.
    if (!letters.length) return /[\u02bf\u02be]/u.test(needle) ? { target: "latin", needle } : null;
    if (letters.every(letter => /\p{Script=Latin}/u.test(letter))) return { target: "latin", needle };
    if (letters.every(letter => /\p{Script=Hebrew}/u.test(letter))) return { target: "hebrew", needle };
    return null;
  }

  prepare(text, target) {
    if (target !== "latin") return;
    const jobs = [];
    const cjkLanguage = resolveCjkLanguage(text, this.preferences);
    if (this.preferences.translitJapanese !== false && cjkLanguage === "ja")
      jobs.push(["japanese", prepareCjkTransliteration]);
    if (this.preferences.translitChinese !== false && cjkLanguage === "zh" && /\p{Script=Han}/u.test(text))
      jobs.push(["chinese", prepareCjkTransliteration]);
    if (this.preferences.translitDevanagari !== false && this.preferences.devanagariReading === true &&
        /[\p{Script=Devanagari}\p{Script=Brahmi}]/u.test(text))
      jobs.push(["hindi", prepareHindiTransliteration]);
    for (const [key, prepare] of jobs) {
      if (this.prepared.has(key)) continue;
      this.prepared.add(key);
      const generation = this.generation;
      // The dictionaries are local and lazy-loaded. Base readings are
      // available immediately; refresh the search when the dictionary arrives.
      prepare(text, this.preferences).then(ok => {
        if (generation !== this.generation) return;
        if (key === "chinese") {
          // Recheck on later searches: the manually installed version may
          // have changed since the previous search, including deletion.
          this.prepared.delete(key);
          const revision = getChineseDictionaryRevision();
          if (revision === this.chineseRevision) return;
          this.chineseRevision = revision;
        }
        if (!ok) return;
        for (const values of this.cache.values()) values.delete("latin");
        this.onPrepared();
      }).catch(() => {
        if (key === "chinese" && generation === this.generation) this.prepared.delete(key);
      });
    }
  }

  matches(entry, { target, needle }) {
    const text = contextText(entry);
    if (!text) return false;
    if (fold(text).includes(needle)) return true;
    if (target === "hebrew" && !/[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Imperial_Aramaic}\p{Script=Phoenician}]/u.test(text))
      return false;
    if (target === "latin" && !(text.match(/\p{L}/gu) || []).some(letter => !/\p{Script=Latin}/u.test(letter)))
      return false;
    this.prepare(text, target);
    let values = this.cache.get(text);
    if (!values) this.cache.set(text, values = new Map());
    if (!values.has(target)) {
      const preferences = { ...this.preferences, translitTarget: target };
      try {
        const parts = transliterate2(text, preferences).textParts.map(part => ({
          ...part, trans: part.trans || part.src
        }));
        values.set(target, fold(joinTransliteratedParts(transliteratePartsForTarget(parts, target, preferences))));
      } catch (error) {
        console.warn("Unable to transliterate saved history context:", error);
        values.set(target, "");
      }
    }
    return values.get(target).includes(needle);
  }
}
