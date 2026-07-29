(function (global) {
  const rawApi = typeof global.browser !== "undefined" ? global.browser : global.chrome;
  const usesPromiseApis = typeof global.browser !== "undefined";
  const LOOKUP_HISTORY_LIMIT = 12;
  const RESULT_WINDOW_SESSION_KEY = "resultWindowAllowed";

  const DEFAULT_PREFERENCES = {
    debug: false,
    replaceShadda: true,
    dontUseSofiyot: false,
    translate: true,
    wiki_as_adictionary: true,
    showUnicode: false,
    translateSyriacAsHebrew: true,
    translateHebrewAsSyriac: true,
    translatePhoenicianAsHebrew: false,
    translateFromArabic: true,
    translateFromEnglish: false,
    translateFromGeez: false,
    translateFromYiddish: false,
    translateFromSpanish: false,
    translateFromLadino: false,
    translateFromMaltese: false,
    translateFromPortuguese: false,
    translateFromPolish: false,
    translatePersian: false,
    turkish: false,
    translateToEnglish: true,
    answers_com: true,
    britannica: false,
    daat: false,
    ehe: true,
    academic: true,
    glosbe: true,
    qamoos: true,
    google_translate: true,
    wiktionary: true,
    etymolog: false,
    etymonline: false,
    google: false,
    google_search: true,
    google_search_transliteration: false,
    google_books: true,
    kitzur: true,
    lyricsWikia: false,
    lurkmore: false,
    mima: false,
    thesaurus: true,
    twitter: false,
    urbandictionary: true,
    wikiznanie: false,
    wikiSpecies: false,
    wolframalpha: true,
    yandex_search_cyr: true,
    yandex_search: false,
    russianDicts: true,
    translateToAramaic: false,
    translateToHebrew: true,
    translateToArabic: true,
    translateToAmharic: true,
    translateToJapanese: false,
    translateToSpanish: false,
    translateToPortuguese: false,
    translateToPolish: false,
    translateToMaltese: false,
    wiki_en: true,
    wiki_he: true,
    wiki_ru: true,
    wiki_ar: false,
    wiki_am: false,
    wiki_syr: false,
    wiki_lad: false,
    wiki_es: false,
    wiki_mt: false,
    wiki_pt: false,
    wiki_pl: false,
    wiki_ja: false,
    wiki_src_en: true,
    wiki_src_he: true,
    wiki_src_ru: true,
    wiki_src_ar: false,
    wiki_src_am: false,
    wiki_src_es: false,
    wiki_src_pt: false,
    wiki_src_pl: false,
    wiki_src_ja: false,
    wiki_qt_en: true,
    wiki_qt_he: false,
    wiki_qt_ru: false,
    wiki_qt_ar: false,
    wiki_qt_am: false,
    wiki_qt_es: false,
    wiki_qt_pt: false,
    wiki_qt_pl: false,
    wiki_qt_ja: false,
    wiki_t_en: true,
    wiki_t_he: true,
    wiki_t_ru: true,
    wiki_t_ar: false,
    wiki_t_es: false,
    wiki_t_pt: false,
    wiki_t_pl: false,
    wiki_t_ja: false
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_PREFERENCES));
  }

  const LEGACY_ACADEMIC_PREFERENCE = "eng_phraseology_rus";

  function normalizePreferences(preferences) {
    const supplied = Object.assign({}, preferences || {});
    const hasAcademic = Object.prototype.hasOwnProperty.call(supplied, "academic");
    const hasLegacyAcademic = Object.prototype.hasOwnProperty.call(
      supplied,
      LEGACY_ACADEMIC_PREFERENCE
    );

    if (!hasAcademic && hasLegacyAcademic) {
      supplied.academic = Boolean(supplied[LEGACY_ACADEMIC_PREFERENCE]);
    }

    delete supplied[LEGACY_ACADEMIC_PREFERENCE];
    return Object.assign(cloneDefaults(), supplied);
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
    return String(text || "").replace(/\s+/g, " ").trim();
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
      updatedAt: new Date().toISOString()
    };
    await storageSet("local", { currentLookup: lookup });
    return lookup;
  }

  function sanitizeHistoryEntries(entries) {
    const seen = new Set();
    const result = [];

    for (const entry of entries || []) {
      const text = normalizeText(entry && entry.text);
      if (!text || seen.has(text)) {
        continue;
      }

      seen.add(text);
      result.push({
        text: text,
        label: normalizeText(entry && entry.label) || text,
        scriptLabel: normalizeText(entry && entry.scriptLabel) || "",
        sourceDescription: normalizeText(entry && entry.sourceDescription) || "",
        updatedAt: entry && entry.updatedAt ? entry.updatedAt : new Date().toISOString()
      });

      if (result.length >= LOOKUP_HISTORY_LIMIT) {
        break;
      }
    }

    return result;
  }

  async function loadLookupHistory() {
    const stored = await storageGet("local", "lookupHistory");
    return sanitizeHistoryEntries(stored.lookupHistory || []);
  }

  async function saveLookupHistory(entries) {
    const sanitized = sanitizeHistoryEntries(entries);
    await storageSet("local", { lookupHistory: sanitized });
    return sanitized;
  }

  function createTab(details) {
    if (usesPromiseApis) {
      return rawApi.tabs.create(details);
    }
    return chromeCall(rawApi.tabs, "create", [details]);
  }

  function queryTabs(details) {
    if (usesPromiseApis) {
      return rawApi.tabs.query(details);
    }
    return chromeCall(rawApi.tabs, "query", [details]);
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

  global.AynAyn = {
    rawApi: rawApi,
    DEFAULT_PREFERENCES: DEFAULT_PREFERENCES,
    cloneDefaults: cloneDefaults,
    normalizeText: normalizeText,
    uniqueStrings: uniqueStrings,
    escapeHtml: escapeHtml,
    loadPreferences: loadPreferences,
    savePreferences: savePreferences,
    loadLookup: loadLookup,
    saveLookup: saveLookup,
    loadLookupHistory: loadLookupHistory,
    saveLookupHistory: saveLookupHistory,
    allowResultWindowForSession: allowResultWindowForSession,
    isResultWindowAllowedForSession: isResultWindowAllowedForSession,
    createTab: createTab,
    queryTabs: queryTabs,
    removeTab: removeTab,
    updateTab: updateTab,
    createWindow: createWindow,
    getCurrentWindow: getCurrentWindow,
    updateWindow: updateWindow,
    executeScript: executeScript,
    openOptionsPage: openOptionsPage,
    sendMessage: sendMessage,
    detectLanguage: detectLanguage
  };
})(globalThis);
