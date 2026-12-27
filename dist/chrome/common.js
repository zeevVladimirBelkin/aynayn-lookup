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
(function (global) {
  const AynAyn = global.AynAyn || {};
  const DEFAULT_PREFERENCES = AynAyn.DEFAULT_PREFERENCES;
  const rawApi = typeof global.browser !== "undefined" ? global.browser : global.chrome;
  const usesPromiseApis = typeof global.browser !== "undefined";
  const RESULT_WINDOW_SESSION_KEY = "resultWindowAllowed";
  let inputPreprocessor = function (text) { return String(text || ""); };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_PREFERENCES));
  }

  const LEGACY_ACADEMIC_PREFERENCE = "eng_phraseology_rus";

  const LOOKUP_TARGET_LANGUAGES = [
    { id: "translateToAmharic", code: "am", label: "Amharic" },
    { id: "translateToAramaic", code: "arc", label: "Aramaic" },
    { id: "translateToArabic", code: "ar", label: "Arabic" },
    { id: "translateToEnglish", code: "en", label: "English" },
    { id: "translateToHebrew", code: "he", label: "Hebrew" },
    { id: "translateToJapanese", code: "ja", label: "Japanese" },
    { id: "translateToMaltese", code: "mt", label: "Maltese" },
    { id: "translateToSpanish", code: "es", label: "Spanish" },
    { id: "translateToPortuguese", code: "pt", label: "Portuguese" },
    { id: "translateToPolish", code: "pl", label: "Polish" },
    { id: "russianDicts", code: "ru", label: "Russian" },
    { id: "translateToYiddish", code: "yi", label: "Yiddish" }
  ];

  function resolvePrimaryLookupLanguage(requestedLanguage, checkedLanguages) {
    if (checkedLanguages.some(language => language.code === requestedLanguage)) {
      return requestedLanguage;
    }
    return checkedLanguages[0]?.code ?? "en";
  }

  function normalizePreferences(preferences) {
    const { googleAiEtymologyTarget: legacyTarget, ...supplied } = preferences || {};
    const hasAcademic = Object.prototype.hasOwnProperty.call(supplied, "academic");
    const hasLegacyAcademic = Object.prototype.hasOwnProperty.call(
      supplied,
      LEGACY_ACADEMIC_PREFERENCE
    );

    if (!hasAcademic && hasLegacyAcademic) {
      supplied.academic = Boolean(supplied[LEGACY_ACADEMIC_PREFERENCE]);
    }

    delete supplied[LEGACY_ACADEMIC_PREFERENCE];

    // Existing releases offered a separate Zhuyin switch. Preserve that
    // choice when upgrading, unless the unified Chinese switch is explicit.
    if (!Object.hasOwn(supplied, "translitChinese") && Object.hasOwn(supplied, "translitBopomofo")) {
      supplied.translitChinese = supplied.translitBopomofo !== false;
    }
    delete supplied.translitBopomofo;

    supplied.arabicReadingProfile = AynAyn.resolveArabicReadingProfile(supplied);
    for (const profile of AynAyn.ARABIC_READING_PROFILES) {
      if (profile.legacyPreference) delete supplied[profile.legacyPreference];
    }
    // Discard the unpublished experimental flag, rather than migrating it.
    delete supplied.urbanPalestinianReading;
    const merged = Object.assign(cloneDefaults(), supplied);
    if (!['holamHaser', 'qamatsQatan', 'hatafQamats'].includes(merged.urbanPalestinianShortO)) {
      merged.urbanPalestinianShortO = AynAyn.DEFAULT_PREFERENCES.urbanPalestinianShortO;
    }
    merged.urbanPalestinianSuffixHolamMale = merged.urbanPalestinianSuffixHolamMale !== false;
    const checkedLanguages = LOOKUP_TARGET_LANGUAGES.filter(language => merged[language.id]);
    const requestedLanguage = supplied.primaryLookupLanguage ?? (legacyTarget || merged.primaryLookupLanguage);
    merged.primaryLookupLanguage = resolvePrimaryLookupLanguage(requestedLanguage, checkedLanguages);
    merged.googleAiEtymology = supplied.googleAiEtymology === undefined
      ? legacyTarget === requestedLanguage && legacyTarget === merged.primaryLookupLanguage
      : supplied.googleAiEtymology === true;
    return merged;
  }

  function chromeLastError() {
    return global.chrome && global.chrome.runtime ? global.chrome.runtime.lastError : null;
  }

  function chromeCall(target, methodName, args) {
    return new Promise(function (resolve, reject) {
      const argsWithCallback = args.slice();
      argsWithCallback.push(function (result) {
        const error = chromeLastError();
        if (error) {
          reject(new Error(error.message));
          return;
        }
        resolve(result);
      });
      target[methodName].apply(target, argsWithCallback);
    });
  }

  function storageArea(areaName) {
    return rawApi.storage[areaName];
  }

  function storageGet(areaName, keys) {
    if (usesPromiseApis) {
      return storageArea(areaName).get(keys);
    }
    return chromeCall(storageArea(areaName), "get", [keys]);
  }

  function storageSet(areaName, value) {
    if (usesPromiseApis) {
      return storageArea(areaName).set(value);
    }
    return chromeCall(storageArea(areaName), "set", [value]);
  }

  async function allowResultWindowForSession() {
    await storageSet("session", {
      [RESULT_WINDOW_SESSION_KEY]: true
    });
  }

  async function isResultWindowAllowedForSession() {
    const stored = await storageGet("session", RESULT_WINDOW_SESSION_KEY);
    return stored[RESULT_WINDOW_SESSION_KEY] === true;
  }

  function normalizeText(text) {
    return inputPreprocessor(text).replace(/\s+/g, " ").trim();
  }

  function setInputPreprocessor(preprocessor) {
    inputPreprocessor = typeof preprocessor === "function"
      ? preprocessor
      : function (text) { return String(text || ""); };
  }

  let wordSegmenter;
  let cjkWordSegmenter;

  function setJapaneseWordSegmenter(segmenter) {
    cjkWordSegmenter = segmenter;
  }

  function segmentText(text, fallbackSegmenter = undefined, preferences = {}, cjkContext = undefined) {
    const input = String(text || "");
    if (!input) {
      return [];
    }

    if (typeof wordSegmenter === "undefined") {
      wordSegmenter = null;
      if (global.Intl && typeof global.Intl.Segmenter === "function") {
        try {
          wordSegmenter = new global.Intl.Segmenter("und", {
            granularity: "word"
          });
        } catch (error) {
          wordSegmenter = null;
        }
      }
    }

    if (!wordSegmenter && typeof fallbackSegmenter !== "function") {
      return null;
    }

    // ICU can separate Zhuyin tone marks from their syllables. Keep contiguous
    // phonetic runs intact for both provider word counts and clickable results.
    // No lexical word boundaries can be inferred from unspaced Zhuyin alone.
    if (/\p{Script=Bopomofo}/u.test(input)) {
      const runs = Array.from(input.matchAll(/[\p{Script=Bopomofo}ˉˊˇˋ˙]+/gu))
        .filter(match => /\p{Script=Bopomofo}/u.test(match[0]));
      const result = [];
      let offset = 0;
      for (const match of runs) {
        if (match.index > offset) result.push(...segmentText(input.slice(offset, match.index), fallbackSegmenter, preferences, cjkContext || input));
        result.push({ text: match[0], isword: true });
        offset = match.index + match[0].length;
      }
      if (offset < input.length) result.push(...segmentText(input.slice(offset), fallbackSegmenter, preferences, cjkContext || input));
      return result;
    }

    const originalSegments = wordSegmenter ? Array.from(wordSegmenter.segment(input), function (segment) {
      return {
        text: segment.segment,
        isword: Boolean(segment.isWordLike)
      };
    }) : fallbackSegmenter(input);
    const segments = cjkWordSegmenter ? cjkWordSegmenter(input, originalSegments, preferences, cjkContext) : originalSegments;
    const joined = [];
    const numeral = /^[\u1369-\u137c]+$/u;
    // A fallback tokenizer can group spaces/punctuation with a numeral.
    const isolated = segments.flatMap(segment => segment.isword ? [segment] :
      (segment.text.match(/[\u1369-\u137c]+|[^\u1369-\u137c]+/gu) || [])
        .map(text => ({ text, isword: false })));
    for (const segment of isolated) {
      const previous = joined[joined.length - 1];
      const isNumeral = numeral.test(segment.text);
      // ICU can split every numeral symbol. Keep the entire number together,
      // and attach adjoining letter fragments to the same mixed word.
      if (previous && ((isNumeral && (previous.isword || numeral.test(previous.text))) ||
        (segment.isword && /[\u1369-\u137c]$/u.test(previous.text)))) {
        previous.text += segment.text;
        previous.isword = previous.isword || !isNumeral && segment.isword;
      } else {
        joined.push({ text: segment.text, isword: isNumeral ? false : segment.isword });
      }
    }
    return joined;
  }

  function uniqueStrings(values) {
    const seen = new Set();
    const result = [];
    for (const value of values || []) {
      const nextValue = normalizeText(value);
      if (!nextValue || seen.has(nextValue)) {
        continue;
      }
      seen.add(nextValue);
      result.push(nextValue);
    }
    return result;
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function loadPreferences() {
    const stored = await storageGet("sync", "preferences");
    return normalizePreferences(stored.preferences);
  }

  async function savePreferences(preferences) {
    const merged = normalizePreferences(preferences);
    await storageSet("sync", { preferences: merged });
    return merged;
  }

  async function loadLookup() {
    const stored = await storageGet("local", "currentLookup");
    return stored.currentLookup || null;
  }

  async function saveLookup(payload) {
    const lookup = {
      text: normalizeText(payload && payload.text),
      source: payload && payload.source ? payload.source : null,
      updatedAt: payload && payload.updatedAt ? payload.updatedAt : new Date().toISOString()
    };
    if (payload?.sourceDescription) {
      lookup.sourceDescription = payload.sourceDescription;
    }
    const wordContext = sanitizeWordContext(payload && payload.wordContext);
    if (wordContext) lookup.wordContext = wordContext;
    await storageSet("local", { currentLookup: lookup });
    return lookup;
  }

  function sanitizeWordContext(context) {
    if (!context || typeof context.text !== "string" || !context.text.trim() ||
      !Number.isInteger(context.partIndex) || context.partIndex < 0) return null;
    const sanitized = { text: context.text, partIndex: context.partIndex };
    // A sandhi component is not itself an occurrence in the original passage.
    if (typeof context.sandhiInput === "string" && normalizeText(context.sandhiInput) &&
        typeof context.sourceWord === "string" && normalizeText(context.sourceWord)) {
      sanitized.sandhiInput = normalizeText(context.sandhiInput);
      sanitized.sourceWord = normalizeText(context.sourceWord);
      const selection = context.sandhiSelection;
      if (selection && ["sanskrit-sandhi", "sanskrit-morphology"].includes(selection.panelId) &&
          typeof selection.comparisonKey === "string" && selection.comparisonKey &&
          Number.isInteger(selection.position) && selection.position >= 0 &&
          typeof selection.form === "string" && normalizeText(selection.form)) {
        sanitized.sandhiSelection = {
          panelId: selection.panelId, comparisonKey: selection.comparisonKey,
          position: selection.position, form: normalizeText(selection.form)
        };
      }
    }
    if (typeof context.word === "string" && normalizeText(context.word) && typeof context.transliteration === "string") {
      sanitized.word = normalizeText(context.word);
      sanitized.transliteration = context.transliteration;
      const recoveredModifiers = context.recoveredModifiers ?? context.recoveredVowels;
      if (Array.isArray(recoveredModifiers)) {
        const positions = recoveredModifiers.filter(index => Number.isInteger(index) &&
          index >= 0 && index < sanitized.transliteration.length);
        if (positions.length) sanitized.recoveredModifiers = positions;
      }
    }
    return sanitized;
  }

  function normalizeLookupSourceUrl(value) {
    if (typeof value !== "string" || !value) return "";
    try {
      const url = new URL(value);
      return ["http:", "https:", "file:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function lookupHistoryKey({ text, wordContext, sourceUrl }) {
    const key = [text, wordContext?.text, wordContext?.partIndex, sourceUrl || ""];
    const selection = wordContext?.sandhiSelection;
    if (selection) key.push([selection.panelId, selection.comparisonKey, selection.position, selection.form]);
    return JSON.stringify(key);
  }

  function sanitizeHistoryEntries(entries) {
    const seen = new Set();
    const result = [];

    for (const entry of Array.isArray(entries) ? entries : []) {
      const text = normalizeText(typeof entry === "string" ? entry : entry?.text);
      if (!text) continue;

      const record = {
        text: text,
        label: normalizeText(entry && entry.label) || text,
        scriptLabel: normalizeText(entry && entry.scriptLabel) || "",
        sourceDescription: normalizeText(entry && entry.sourceDescription) || "",
        updatedAt: entry && entry.updatedAt ? entry.updatedAt : new Date().toISOString(),
        starred: entry?.starred === true,
        note: typeof entry?.note === "string" ? entry.note : ""
      };
      const wordContext = sanitizeWordContext(entry && entry.wordContext);
      if (wordContext) record.wordContext = wordContext;
      const sourceUrl = normalizeLookupSourceUrl(entry?.sourceUrl);
      if (sourceUrl) {
        record.sourceUrl = sourceUrl;
        const sourceTitle = typeof entry.sourceTitle === "string" ? entry.sourceTitle.replace(/\s+/g, " ").trim() : "";
        if (sourceTitle) record.sourceTitle = sourceTitle;
      }

      const key = lookupHistoryKey(record);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(record);
    }

    return result;
  }

  async function historyCommand(action, details = {}) {
    const result = await sendMessage({ type: "aynayn-history", action, ...details });
    if (!result?.ok) throw new Error(result?.error || "History storage unavailable");
    return result.value;
  }

  function loadLookupHistory() {
    return historyCommand("list");
  }

  function hasLookupHistory() {
    return historyCommand("has-latest");
  }

  function rememberLookupHistoryEntry(entry) {
    return historyCommand("remember", { entry });
  }

  function updateLookupHistoryEntry(id, changes) {
    return historyCommand("update", { id, changes });
  }

  function deleteLookupHistoryEntry(id) {
    return historyCommand("delete", { id });
  }

  function historyMatches(entry, query) {
    const normalized = value => String(value).normalize("NFC").toLowerCase();
    const needle = normalized(query || "").trim();
    function contains(value) {
      if (value == null) return false;
      if (typeof value === "object") return Object.values(value).some(contains);
      return normalized(value).includes(needle);
    }
    return !needle || contains(entry);
  }

  function createTab(details) {
    if (usesPromiseApis) {
      return rawApi.tabs.create(details);
    }
    return chromeCall(rawApi.tabs, "create", [details]);
  }

  async function createTabInNormalWindow(details) {
    const query = { windowTypes: ["normal"] };
    try {
      const windows = usesPromiseApis
        ? await rawApi.windows.getAll(query)
        : await chromeCall(rawApi.windows, "getAll", [query]);
      const normal = windows.filter(window => window.type === "normal");
      const target = normal.find(window => window.focused) || normal[0];
      if (target) {
        const tab = await createTab({ ...details, windowId: target.id });
        await updateWindow(target.id, { focused: true }).catch(() => null);
        return tab;
      }
    } catch {
      // The target window may close before the tab can be opened.
    }
    return createWindow({ url: details.url, type: "normal" });
  }

  function queryTabs(details) {
    if (usesPromiseApis) {
      return rawApi.tabs.query(details);
    }
    return chromeCall(rawApi.tabs, "query", [details]);
  }

  function getTab(tabId) {
    if (usesPromiseApis) {
      return rawApi.tabs.get(tabId);
    }
    return chromeCall(rawApi.tabs, "get", [tabId]);
  }

  function removeTab(tabId) {
    if (usesPromiseApis) {
      return rawApi.tabs.remove(tabId);
    }
    return chromeCall(rawApi.tabs, "remove", [tabId]);
  }

  function updateTab(tabId, details) {
    if (usesPromiseApis) {
      return rawApi.tabs.update(tabId, details);
    }
    return chromeCall(rawApi.tabs, "update", [tabId, details]);
  }

  async function openLookupSource(value) {
    const url = normalizeLookupSourceUrl(value);
    if (!url) return;

    const tabs = await queryTabs({});
    const existing = tabs.find(tab => Number.isInteger(tab.id) && (tab.pendingUrl || tab.url) === url);
    if (existing) {
      const activated = await updateTab(existing.id, { active: true }).catch(() => null);
      if (activated) {
        await updateWindow(activated.windowId, { focused: true });
        return;
      }
    }
    await createTabInNormalWindow({ url, active: true });
  }

  function setTabZoom(tabId, zoomFactor) {
    if (usesPromiseApis) {
      return rawApi.tabs.setZoom(tabId, zoomFactor);
    }
    return chromeCall(rawApi.tabs, "setZoom", [tabId, zoomFactor]);
  }

  function createWindow(details) {
    if (usesPromiseApis) {
      return rawApi.windows.create(details);
    }
    return chromeCall(rawApi.windows, "create", [details]);
  }

  function updateWindow(windowId, details) {
    if (usesPromiseApis) {
      return rawApi.windows.update(windowId, details);
    }
    return chromeCall(rawApi.windows, "update", [windowId, details]);
  }

  function getWindow(windowId, details) {
    if (usesPromiseApis) {
      return rawApi.windows.get(windowId, details);
    }
    return chromeCall(rawApi.windows, "get", [windowId, details || {}]);
  }

  function getCurrentWindow(details) {
    if (usesPromiseApis) {
      return rawApi.windows.getCurrent(details);
    }
    return chromeCall(rawApi.windows, "getCurrent", [details || {}]);
  }

  function executeScript(details) {
    if (usesPromiseApis) {
      return rawApi.scripting.executeScript(details);
    }
    return chromeCall(rawApi.scripting, "executeScript", [details]);
  }

  function openOptionsPage() {
    if (usesPromiseApis) {
      return rawApi.runtime.openOptionsPage();
    }
    return chromeCall(rawApi.runtime, "openOptionsPage", []);
  }

  function sendMessage(message) {
    if (usesPromiseApis) {
      return rawApi.runtime.sendMessage(message);
    }
    return chromeCall(rawApi.runtime, "sendMessage", [message]);
  }

  function detectLanguage(text) {
    if (!rawApi || !rawApi.i18n || typeof rawApi.i18n.detectLanguage !== "function") {
      return Promise.resolve(null);
    }
    if (usesPromiseApis) {
      return rawApi.i18n.detectLanguage(text);
    }
    return chromeCall(rawApi.i18n, "detectLanguage", [text]);
  }

  Object.assign(AynAyn, {
    rawApi: rawApi,
    DEFAULT_PREFERENCES: DEFAULT_PREFERENCES,
    LOOKUP_TARGET_LANGUAGES: LOOKUP_TARGET_LANGUAGES,
    resolvePrimaryLookupLanguage: resolvePrimaryLookupLanguage,
    normalizePreferences: normalizePreferences,
    cloneDefaults: cloneDefaults,
    normalizeText: normalizeText,
    setInputPreprocessor: setInputPreprocessor,
    setJapaneseWordSegmenter: setJapaneseWordSegmenter,
    segmentText: segmentText,
    uniqueStrings: uniqueStrings,
    escapeHtml: escapeHtml,
    loadPreferences: loadPreferences,
    savePreferences: savePreferences,
    loadLookup: loadLookup,
    saveLookup: saveLookup,
    normalizeLookupSourceUrl: normalizeLookupSourceUrl,
    lookupHistoryKey: lookupHistoryKey,
    sanitizeHistoryEntries: sanitizeHistoryEntries,
    loadLookupHistory: loadLookupHistory,
    exportLookupHistory: () => historyCommand("export"),
    importLookupHistory: (backup, mode) => historyCommand("import", { backup, mode }),
    clearLookupHistory: () => historyCommand("clear"),
    hasLookupHistory: hasLookupHistory,
    updateLookupHistoryEntry: updateLookupHistoryEntry,
    setLookupHistoryNote: (entry, note) => historyCommand("note", { entry, note }),
    setLookupHistoryStarred: (entry, starred) => historyCommand("star", { entry, starred }),
    deleteLookupHistoryEntry: deleteLookupHistoryEntry,
    historyMatches: historyMatches,
    rememberLookupHistoryEntry: rememberLookupHistoryEntry,
    allowResultWindowForSession: allowResultWindowForSession,
    isResultWindowAllowedForSession: isResultWindowAllowedForSession,
    createTab: createTab,
    createTabInNormalWindow: createTabInNormalWindow,
    openLookupSource: openLookupSource,
    queryTabs: queryTabs,
    getTab: getTab,
    removeTab: removeTab,
    updateTab: updateTab,
    setTabZoom: setTabZoom,
    createWindow: createWindow,
    getWindow: getWindow,
    getCurrentWindow: getCurrentWindow,
    updateWindow: updateWindow,
    executeScript: executeScript,
    openOptionsPage: openOptionsPage,
    sendMessage: sendMessage,
    detectLanguage: detectLanguage
  });
  global.AynAyn = AynAyn;
})(globalThis);
