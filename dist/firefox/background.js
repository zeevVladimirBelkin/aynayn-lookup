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
import { AynAyn } from "./common-module.js";
import { HOST, hostedResultPreference, hostedResultTab, navigateResult, reconcileResultMode } from "./hosted-result.js";
import * as AynAynProviders from "./providers/providers.js";
import { guestLookupUrl, isHomeUrl, isLoginUrl } from "./providers/chatgpt.js";
import { legacyCore as legacyCoreApi } from "./legacy/index.js";
import { transliteratePartsForTarget, joinTransliteratedParts } from "./lex/lat/latin.js";

import { handleResource } from "./resource-background.js";
import { handleHistory, initializeLookupHistory, latestHistoryEntry } from "./lookup-history.js";

const MENU_ID = "aynayn-lookup-selection";
const USES_BROWSER_PROMISES = typeof browser !== "undefined";
const BASE_MENU_TITLE = "Ayn Ayn ...";
const SELECTION_TITLE_PREFIX = "Ayn Ayn: ";
const NATIVE_SELECTION_MENU_TITLE = SELECTION_TITLE_PREFIX + "%s";
const RESULT_PAGE = "result.html";
const SEARCH_TERMS_PAGE = "searchTerm.html";
const RESULT_WINDOW_FEATURES = {
  width: 800,
  height: 724
};
const SEARCH_WINDOW_FEATURES = {
  width: 400,
  height: 200
};
const selectionCache = new Map();
const frameSelectionCache = new Map();
let currentPreferences = AynAyn.cloneDefaults();
let menuOperation = Promise.resolve();
let currentMenuTitle = BASE_MENU_TITLE;
let menuTitleRevision = 0;
let menuWindowId = null;
let menuTabId = null;
let selectionSequence = 0;
const FRAME_BLOCKING_RESPONSE_HEADERS = [
  "x-frame-options",
  "content-security-policy"
];

function matchesSpecialIframeSupportRule(details, rule) {
  try {
    const url = String(details && details.url ? details.url : "");
    return Boolean(rule && rule.regexFilter && new RegExp(rule.regexFilter).test(url));
  } catch (error) {
    return false;
  }
}

function specialIframeSupportRules() {
  return AynAynProviders.specialIframeSupportRules();
}

function findSpecialIframeSupportRule(details) {
  for (const rule of specialIframeSupportRules()) {
    if (matchesSpecialIframeSupportRule(details, rule)) {
      return rule;
    }
  }

  return null;
}

function specialIframeSupportRequestFilters() {
  return specialIframeSupportRules().map(function (rule) {
    return rule.requestFilter;
  }).filter(Boolean);
}

function stripSpecialIframeResponseHeaders(details) {
  const rule = findSpecialIframeSupportRule(details);
  if (!rule) {
    return {};
  }

  const headersToRemove = new Set(FRAME_BLOCKING_RESPONSE_HEADERS.map(function (headerName) {
    return String(headerName || "").toLowerCase();
  }));
  const responseHeaders = [];

  for (const header of details.responseHeaders || []) {
    const headerName = String(header.name || "").toLowerCase();
    if (!headersToRemove.has(headerName)) {
      responseHeaders.push(header);
    }
  }

  return { responseHeaders: responseHeaders };
}

function registerSpecialIframeHeaderFallback() {
  if (!USES_BROWSER_PROMISES || !AynAyn.rawApi.webRequest || !AynAyn.rawApi.webRequest.onHeadersReceived) {
    return;
  }

  try {
    AynAyn.rawApi.webRequest.onHeadersReceived.addListener(
      stripSpecialIframeResponseHeaders,
      {
        urls: specialIframeSupportRequestFilters(),
        types: ["sub_frame"]
      },
      ["blocking", "responseHeaders"]
    );
  } catch (error) {
    return;
  }
}

function contextMenusApi() {
  return AynAyn.rawApi.contextMenus;
}

function requestRequiredHostAccess() {
  const api = AynAyn.rawApi.permissions;

  if (!USES_BROWSER_PROMISES || !api || typeof api.request !== "function") {
    return Promise.resolve(true);
  }

  try {
    return Promise.resolve(api.request({ origins: ["<all_urls>"] })).catch(function () {
      return false;
    });
  } catch (error) {
    return Promise.resolve(false);
  }
}

function refreshContextMenu() {
  const api = contextMenusApi();

  if (!api || typeof api.refresh !== "function") {
    return Promise.resolve();
  }

  try {
    return Promise.resolve(api.refresh());
  } catch (error) {
    return Promise.resolve();
  }
}

function registerShownMenuTitleUpdates() {
  const api = contextMenusApi();

  if (!USES_BROWSER_PROMISES || !api || !api.onShown || typeof api.onShown.addListener !== "function") {
    return;
  }

  api.onShown.addListener(function (info, tab) {
    if (info && Array.isArray(info.menuIds) && info.menuIds.indexOf(MENU_ID) < 0) {
      return;
    }

    const hasSelection = Boolean(info && Array.isArray(info.contexts) && info.contexts.indexOf("selection") >= 0);
    const useNativeSelection = hasSelection && !info.selectionText;
    const selectedText = hasSelection && !useNativeSelection
      ? rememberSelectionForFrame(tab && tab.id, info.frameId, info.selectionText)
      : "";
    // Firefox needs the currently shown selection synchronously.
    const title = useNativeSelection ? NATIVE_SELECTION_MENU_TITLE : buildMenuTitle(selectedText);
    menuTitleRevision += 1;
    currentMenuTitle = title;
    try {
      const updateResult = api.update(MENU_ID, { title });
      if (updateResult && typeof updateResult.catch === "function") {
        updateResult.catch(function () { return null; });
      }
      refreshContextMenu();
    } catch {
      return;
    }
  });
}

function legacyCore() {
  return legacyCoreApi;
}

function queueMenuOperation(operation) {
  const nextOperation = menuOperation.catch(function () {
    return null;
  }).then(operation);

  menuOperation = nextOperation;
  return nextOperation;
}

function updateContextMenu(properties) {
  const api = contextMenusApi();

  if (USES_BROWSER_PROMISES) {
    return api.update(MENU_ID, properties);
  }

  return new Promise(function (resolve, reject) {
    api.update(MENU_ID, properties, function () {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

function createContextMenu(properties) {
  const api = contextMenusApi();

  if (USES_BROWSER_PROMISES) {
    return Promise.resolve().then(function () {
      api.create(properties);
    });
  }

  return new Promise(function (resolve, reject) {
    api.create(properties, function () {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

function isDuplicateMenuError(error) {
  return /duplicate id/i.test(error && error.message ? error.message : "");
}

async function ensureMenu(title) {
  const menuProperties = {
    title: title,
    contexts: ["all"]
  };

  try {
    await updateContextMenu(menuProperties);
    return;
  } catch (updateError) {
    try {
      await createContextMenu(
        Object.assign(
          {
            id: MENU_ID
          },
          menuProperties
        )
      );
      return;
    } catch (createError) {
      if (isDuplicateMenuError(createError)) {
        await updateContextMenu(menuProperties);
        return;
      }
      throw createError;
    }
  }
}

function shortenForMenu(text) {
  if (text.length > 20) {
    return text.substring(0, 16) + " ...";
  }
  return text;
}

function buildMenuPreview(selectionText) {
  const normalizedSelection = AynAyn.normalizeText(selectionText);
  if (!normalizedSelection) {
    return "";
  }

  const previewSource = shortenForMenu(normalizedSelection.replace(/\s+/g, " "));
  const core = legacyCore();
  const parts = core.transliterate2(previewSource, currentPreferences).textParts;
  const chineseMode = currentPreferences.chineseMenuTransliteration;
  // Reserve Japanese dictionaries for result pages; menu previews convert kana only.
  return joinTransliteratedParts(transliteratePartsForTarget(
    parts,
    currentPreferences.translitTarget,
    {
      ...currentPreferences,
      translitChinese: currentPreferences.translitChinese !== false &&
        ["pinyin", "bopomofo", "auto"].includes(chineseMode),
      chineseAdditionalTransliteration: chineseMode === "auto" ? currentPreferences.chineseAdditionalTransliteration : "none",
      chineseSingleReading: chineseMode === "auto",
      chineseBopomofoOnly: chineseMode === "bopomofo"
    }
  ));
}

function buildMenuTitle(selectionText) {
  const preview = buildMenuPreview(selectionText);
  return preview ? SELECTION_TITLE_PREFIX + preview : BASE_MENU_TITLE;
}

function updateMenuTitle(title) {
  menuTitleRevision += 1;
  currentMenuTitle = title;
  return createMenus();
}

async function createMenus() {
  return queueMenuOperation(function () {
    return ensureMenu(currentMenuTitle);
  });
}

async function getActiveTab(windowQuery = { currentWindow: true }) {
  const tabs = await AynAyn.queryTabs({ active: true, ...windowQuery });
  return tabs && tabs.length ? tabs[0] : null;
}

function isActiveMenuTab(tab) {
  return tab?.active &&
    (menuWindowId === null || tab.windowId === menuWindowId) &&
    (menuTabId === null || tab.id === menuTabId);
}

function frameCacheForTab(tabId) {
  let frameCache = frameSelectionCache.get(tabId);
  if (!frameCache) {
    frameCache = new Map();
    frameSelectionCache.set(tabId, frameCache);
  }
  return frameCache;
}

function newestSelectionForTab(tabId) {
  const frameCache = frameSelectionCache.get(tabId);
  let newest = null;

  if (frameCache) {
    for (const entry of frameCache.values()) {
      if (entry.text && (!newest || entry.updatedAt > newest.updatedAt)) {
        newest = entry;
      }
    }
  }

  return newest ? newest.text : "";
}

function rememberSelectionForFrame(tabId, frameId, selectionText) {
  const normalizedSelection = AynAyn.normalizeText(selectionText);
  const normalizedFrameId = typeof frameId === "number" ? frameId : 0;
  const frameCache = frameCacheForTab(tabId);

  selectionSequence += 1;
  frameCache.set(normalizedFrameId, {
    text: normalizedSelection,
    updatedAt: selectionSequence
  });

  const newestSelection = newestSelectionForTab(tabId);
  if (newestSelection) {
    selectionCache.set(tabId, newestSelection);
  } else {
    selectionCache.delete(tabId);
  }

  return newestSelection;
}

function forgetSelectionsForTab(tabId) {
  selectionCache.delete(tabId);
  frameSelectionCache.delete(tabId);
}

async function extractSelectionFromTab(tabId) {
  if (!tabId) {
    return null;
  }
  try {
    const results = await AynAyn.executeScript({
      target: { tabId: tabId },
      func: function () {
        function selectedTextFromActiveElement(element) {
          if (!element) {
            return "";
          }

          const isTextInput =
            element instanceof HTMLTextAreaElement ||
            (element instanceof HTMLInputElement &&
              /^(search|text|url|tel|password)$/i.test(element.type || ""));

          if (isTextInput && element.selectionStart !== element.selectionEnd) {
            return element.value.substring(element.selectionStart, element.selectionEnd);
          }
          return "";
        }

        const activeElementSelection = selectedTextFromActiveElement(document.activeElement);
        if (activeElementSelection) {
          return activeElementSelection;
        }

        const selection = window.getSelection?.()?.toString() || "";
        // A built-in PDF viewer can leave an empty host document that accepts scripts.
        if (document.contentType === "application/pdf" && !selection.trim() && !document.body?.innerText?.trim()) {
          return null;
        }
        return selection;
      }
    });

    const selection = results?.[0]?.result;
    return typeof selection === "string" ? AynAyn.normalizeText(selection) : null;
  } catch (error) {
    return null;
  }
}

async function openLookup(text, sourceTab, sourceWindowId, sourceUrl = sourceTab?.url) {
  const normalizedText = AynAyn.normalizeText(text);
  if (!normalizedText) {
    await requestSearchTerms(sourceTab);
    return;
  }

  const parentWindowId = Number.isInteger(sourceWindowId)
    ? sourceWindowId
    : sourceTab && sourceTab.windowId;
  await openResultWindow({
    text: normalizedText,
    source: sourceTab || sourceUrl
      ? {
          title: sourceTab?.title || "",
          url: AynAyn.normalizeLookupSourceUrl(sourceUrl)
        }
      : null
  }, parentWindowId);
}

let resultOpening;
async function openResultWindow(lookup, sourceWindowId) {
  await AynAyn.saveLookup(lookup);
  await AynAyn.allowResultWindowForSession();
  if (!resultOpening) {
    resultOpening = openPopupPage(RESULT_PAGE, RESULT_WINDOW_FEATURES, sourceWindowId)
      .finally(() => { resultOpening = null; });
  }
  await resultOpening;
}

// Reconcile a changed device-local setting without opening or focusing a
// window. Wait for any pending lookup/navigation before inspecting the popup.
async function refreshOpenResultMode() {
  for (;;) {
    if (resultOpening) {
      await resultOpening.catch(() => {});
      continue;
    }
    const tab = await findPopupTab(RESULT_PAGE);
    if (!tab || !await AynAyn.isResultWindowAllowedForSession()) return;
    if (resultOpening) continue;
    resultOpening = hostedResultPreference().then(preference => reconcileResultMode(tab, preference))
      .finally(() => { resultOpening = null; });
    await resultOpening;
    return;
  }
}

async function reopenLastLookup(sourceWindowId) {
  const latest = await latestHistoryEntry();
  if (!latest) {
    return false;
  }

  await openResultWindow({
    text: latest.text,
    source: latest.sourceUrl ? { url: latest.sourceUrl, title: latest.sourceTitle } : null,
    sourceDescription: latest.sourceDescription,
    wordContext: latest.wordContext
  }, sourceWindowId);
  return true;
}

function pageUrl(pageName) {
  return AynAyn.rawApi.runtime.getURL(pageName);
}

async function findPopupTab(pageName) {
  if (pageName === RESULT_PAGE) {
    const hosted = await hostedResultTab();
    if (hosted) return hosted;
  }
  const tabs = await AynAyn.queryTabs({
    url: pageUrl(pageName)
  });
  return tabs && tabs.length ? tabs[0] : null;
}

async function popupPositionForSourceWindow(sourceWindowId, size) {
  if (!Number.isInteger(sourceWindowId)) {
    return {};
  }

  try {
    const sourceWindow = await AynAyn.getWindow(sourceWindowId);
    if (
      !sourceWindow ||
      sourceWindow.state !== "maximized" ||
      !Number.isFinite(sourceWindow.left) ||
      !Number.isFinite(sourceWindow.top) ||
      !Number.isFinite(sourceWindow.width) ||
      !Number.isFinite(sourceWindow.height)
    ) {
      return {};
    }

    return {
      left: sourceWindow.left + Math.floor((sourceWindow.width - size.width) / 2),
      top: sourceWindow.top + Math.floor((sourceWindow.height - size.height) / 2)
    };
  } catch (error) {
    return {};
  }
}

async function focusPopupTab(tab, windowBounds, preparePopupTab) {
  if (!tab) {
    return null;
  }

  try {
    if (typeof preparePopupTab === "function") {
      await preparePopupTab(tab);
    }
    if (typeof tab.id !== "undefined") {
      await AynAyn.updateTab(tab.id, { active: true });
    }
    if (typeof tab.windowId !== "undefined") {
      await AynAyn.updateWindow(tab.windowId, { focused: true, ...windowBounds });
    }
  } catch (error) {
    return null;
  }

  return tab;
}

async function waitForPopupTabReady(tab) {
  if (!tab || !Number.isInteger(tab.id)) {
    return tab;
  }

  try {
    const currentTab = await AynAyn.getTab(tab.id);
    if (currentTab && currentTab.status === "complete") {
      return currentTab;
    }
  } catch (error) {
    return tab;
  }

  const tabUpdated = AynAyn.rawApi && AynAyn.rawApi.tabs && AynAyn.rawApi.tabs.onUpdated;
  if (!tabUpdated || typeof tabUpdated.addListener !== "function") {
    return tab;
  }

  return new Promise(function (resolve) {
    let settled = false;
    const finish = function (readyTab) {
      if (settled) {
        return;
      }
      settled = true;
      if (typeof tabUpdated.removeListener === "function") {
        tabUpdated.removeListener(onUpdated);
      }
      resolve(readyTab || tab);
    };
    const onUpdated = function (tabId, changeInfo, updatedTab) {
      if (tabId === tab.id && changeInfo && changeInfo.status === "complete") {
        finish(updatedTab);
      }
    };

    tabUpdated.addListener(onUpdated);
    AynAyn.getTab(tab.id).then(function (latestTab) {
      if (latestTab && latestTab.status === "complete") {
        finish(latestTab);
      }
    }).catch(function () {
      finish(tab);
    });
  });
}

async function openPopupPage(pageName, size, sourceWindowId, preparePopupTab) {
  const position = await popupPositionForSourceWindow(sourceWindowId, size);
  const existingTab = await findPopupTab(pageName);
  const preference = pageName === RESULT_PAGE
    ? await hostedResultPreference().catch(() => ({enabled: false, revision: null}))
    : {enabled: false, revision: null};
  const hosted = preference.enabled;
  if (existingTab) {
    if (pageName === RESULT_PAGE) await reconcileResultMode(existingTab, preference);
    const focusedTab = await focusPopupTab(existingTab, { ...size, ...position }, preparePopupTab);
    if (focusedTab) {
      return focusedTab;
    }
  }

  const popupWindow = await AynAyn.createWindow(Object.assign({
    url: hosted ? HOST : pageUrl(pageName),
    type: "popup",
    focused: typeof preparePopupTab !== "function",
    width: size.width,
    height: size.height
  }, position));

  if (popupWindow && popupWindow.tabs && popupWindow.tabs.length) {
    const popupTab = popupWindow.tabs[0];
    if (hosted) await navigateResult(popupTab.id, true, {revision: preference.revision});
    if (typeof preparePopupTab === "function") {
      await preparePopupTab(await waitForPopupTabReady(popupTab));
      if (typeof popupWindow.id !== "undefined") {
        await AynAyn.updateWindow(popupWindow.id, { focused: true });
      }
    }
    return popupTab;
  }

  return null;
}

async function resetSearchTermTabZoom(tab) {
  if (!tab || !Number.isInteger(tab.id)) {
    return;
  }

  try {
    await AynAyn.setTabZoom(tab.id, 1);
  } catch (error) {
    return;
  }
}

async function requestSearchTerms(sourceTab) {
  const resultTab = await findPopupTab(RESULT_PAGE);
  if (resultTab && await AynAyn.isResultWindowAllowedForSession() && await focusPopupTab(resultTab)) {
    return;
  }

  const sourceWindowId = sourceTab && Number.isInteger(sourceTab.windowId)
    ? sourceTab.windowId
    : null;
  const pageName = sourceWindowId === null
    ? SEARCH_TERMS_PAGE
    : SEARCH_TERMS_PAGE + "?sourceWindowId=" + encodeURIComponent(String(sourceWindowId));
  await openPopupPage(pageName, SEARCH_WINDOW_FEATURES, null, resetSearchTermTabZoom);
}

async function closeRestoredResultTabs(tabs) {
  const resultUrl = pageUrl(RESULT_PAGE);
  const resultTabs = (tabs || []).filter(function (tab) {
    return Number.isInteger(tab?.id) && (tab.pendingUrl || tab.url) === resultUrl;
  });
  if (!resultTabs.length || await AynAyn.isResultWindowAllowedForSession()) {
    return;
  }

  await Promise.all(resultTabs.map(function (tab) {
    return AynAyn.removeTab(tab.id);
  }));
}

async function lookupFromSelection(selectionText, fallbackTab, pageUrl) {
  const normalizedSelection = AynAyn.normalizeText(selectionText);
  if (normalizedSelection) {
    await openLookup(normalizedSelection, fallbackTab, undefined,
      AynAyn.normalizeLookupSourceUrl(pageUrl) || fallbackTab?.url);
    return;
  }
  await requestSearchTerms(fallbackTab);
}

async function lookupFromActiveTab() {
  const tab = await getActiveTab();
  const selection = tab ? await extractSelectionFromTab(tab.id) : "";
  const cachedSelection = tab && selectionCache.has(tab.id) ? selectionCache.get(tab.id) : "";
  await lookupFromSelection(selection || cachedSelection, tab);
}

async function initializePreferences() {
  currentPreferences = await AynAyn.loadPreferences();
}

async function syncTitleForActiveTab(tabId) {
  const revision = ++menuTitleRevision;
  try {
    if (!Number.isInteger(tabId)) {
      const tab = await getActiveTab(menuWindowId === null
        ? { lastFocusedWindow: true }
        : { windowId: menuWindowId });
      if (!tab || revision !== menuTitleRevision) {
        return;
      }
      tabId = tab.id;
      menuWindowId = tab.windowId ?? null;
    }
    if (menuTabId !== null && menuTabId !== tabId) {
      currentMenuTitle = NATIVE_SELECTION_MENU_TITLE;
      createMenus().catch(function () { return null; });
    }
    menuTabId = tabId;
    const selection = await extractSelectionFromTab(tabId);
    // Selection messages and newer tab activations supersede this pending read.
    if (revision !== menuTitleRevision) {
      return;
    }
    if (selection === null) {
      forgetSelectionsForTab(tabId);
      await updateMenuTitle(NATIVE_SELECTION_MENU_TITLE);
      return;
    }

    const menuSelection = selectionCache.get(tabId) || selection;
    if (menuSelection) {
      selectionCache.set(tabId, menuSelection);
    }
    await updateMenuTitle(buildMenuTitle(menuSelection));
  } catch (error) {
    return;
  }
}

function isRedirectableDocumentLink(url) {
  if (typeof url !== "string" || /[<>"']/.test(url)) {
    return false;
  }

  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      /^[a-zA-Z]/.test(parsed.hostname) &&
      parsed.hostname.toLowerCase() !== "localhost"
    );
  } catch (error) {
    return false;
  }
}

AynAyn.rawApi.runtime.onInstalled.addListener(function () {
  initializePreferences();
  createMenus();
});
AynAyn.rawApi.runtime.onStartup.addListener(function () {
  // Query all tabs because the URL filter only checks committed navigations.
  AynAyn.queryTabs({}).then(closeRestoredResultTabs).catch(function () {
    return null;
  });
  initializePreferences();
  createMenus();
});
AynAyn.rawApi.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId !== MENU_ID) {
    return;
  }
  requestRequiredHostAccess().then(function () {
    return lookupFromSelection(
      info.selectionText || (tab && selectionCache.has(tab.id) ? selectionCache.get(tab.id) : ""),
      tab,
      info.pageUrl
    );
  }).catch(function () {
    return null;
  });
});

async function openChatGptLookup(url, guestUrl) {
  // Register the fallback before navigation so a fast redirect cannot race it.
  const opened = await AynAyn.createTabInNormalWindow({ url: "about:blank", active: true });
  const tabId = opened.tabs?.[0]?.id ?? opened.id;
  const key = "chatGptLookup:" + tabId;
  const storage = AynAyn.rawApi.storage.session;
  await storage?.set({ [key]: { url: guestUrl, expires: Date.now() + 90000 } }).catch(() => {});
  await AynAyn.updateTab(tabId, { url });
  return true;
}

async function onChatGptLookupLocation({ tabId, frameId, url }) {
  if (frameId !== 0 || isHomeUrl(url)) return;
  const storage = AynAyn.rawApi.storage.session;
  const key = "chatGptLookup:" + tabId;
  if (!storage) return;
  await navigator.locks.request(key, async () => {
    const lookup = (await storage.get(key))[key];
    if (!lookup) return;
    await storage.remove(key);
    if (isLoginUrl(url) && Date.now() < lookup.expires) {
      const tab = await AynAyn.getTab(tabId);
      if (tab.url === url) await AynAyn.updateTab(tabId, { url: lookup.url });
    }
  });
}

const chatGptNavigations = { url: [{ schemes: ["https"], hostEquals: "chatgpt.com" }] };
const handleChatGptLocation = details => onChatGptLookupLocation(details).catch(() => {});
AynAyn.rawApi.webNavigation?.onCommitted.addListener(handleChatGptLocation, chatGptNavigations);
AynAyn.rawApi.webNavigation?.onHistoryStateUpdated?.addListener(handleChatGptLocation, chatGptNavigations);

AynAyn.rawApi.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message) {
    return false;
  }

  if (message.type === "aynayn-resource") {
    if (sender.id !== AynAyn.rawApi.runtime.id ||
        ![pageUrl("options.html"),pageUrl(RESULT_PAGE)].includes(sender.url)) return false;
    handleResource(message).then(value => sendResponse({ok:true,value}), error => sendResponse({ok:false,error:String(error.message || error)}));
    return true;
  }

  if (message.type === "aynayn-result-navigation-context") {
    if (sender.id === AynAyn.rawApi.runtime.id && sender.url === pageUrl(RESULT_PAGE) && sender.tab) {
      sendResponse({ tabId: sender.tab.id, frameId: sender.frameId });
    }
    return false;
  }

  if (message.type === "aynayn-open-chatgpt-lookup") {
    if (sender.id !== AynAyn.rawApi.runtime.id || sender.url !== pageUrl(RESULT_PAGE) || !sender.tab) return false;
    const guestUrl = guestLookupUrl(message.url);
    if (!guestUrl) return false;
    openChatGptLookup(message.url, guestUrl).then(sendResponse, () => sendResponse(false));
    return true;
  }

  if (message.type === "aynayn-sync-result-mode") {
    // Only the results document itself may request navigation of its popup.
    if (sender.id !== AynAyn.rawApi.runtime.id || sender.url !== pageUrl(RESULT_PAGE) || !sender.tab)
      return false;
    (async () => {
      if (resultOpening) return false;
      const tab = sender.frameId === 0 && sender.tab.url === pageUrl(RESULT_PAGE)
        ? sender.tab : await hostedResultTab();
      if (!tab || tab.id !== sender.tab.id || resultOpening) return false;
      resultOpening = hostedResultPreference().then(preference => reconcileResultMode(tab, preference))
        .finally(() => { resultOpening = null; });
      return resultOpening;
    })().then(sendResponse, () => sendResponse(false));
    return true;
  }

  if (message.type === "aynayn-history") {
    // History is private to the extension. Only its own options, result and search
    // documents (including the hosted result frame) can access it.
    const searchUrl = pageUrl(SEARCH_TERMS_PAGE);
    const isSearchPage = sender.url === searchUrl || sender.url?.startsWith(searchUrl + "?");
    const isOptionsPage = sender.url === pageUrl("options.html");
    const maintenance = ["export", "import", "clear"].includes(message.action);
    if (sender.id !== AynAyn.rawApi.runtime.id ||
        (maintenance ? !isOptionsPage : (sender.url !== pageUrl(RESULT_PAGE) && !isSearchPage)) ||
        (isSearchPage && message.action !== "has-latest")) return false;
    // The search popup needs only a boolean, not the entire saved collection.
    const operation = isSearchPage ? latestHistoryEntry().then(Boolean) : handleHistory(message);
    operation.then(value => sendResponse({ ok: true, value }), error =>
      sendResponse({ ok: false, error: error.name === "QuotaExceededError"
        ? "History storage quota exceeded." : String(error.message || error) }));
    return true;
  }

  if (message.type === "aynayn-open-link") {
    if (!isRedirectableDocumentLink(message.url)) {
      return false;
    }
    AynAyn.createTab({ url: message.url, active: true }).catch(function () {
      return null;
    });
    return false;
  }

  if (message.type === "aynayn-search-terms") {
    openLookup(message.text || "", null, Number(message.sourceWindowId)).catch(function () {
      return null;
    });
    return false;
  }

  if (message.type === "aynayn-reopen-last-lookup") {
    (async function () {
      try {
        sendResponse(await reopenLastLookup(message.sourceWindowId));
      } catch {
        sendResponse(null);
      }
    })();
    return true;
  }

  if (message.type !== "aynayn-selection" || !sender.tab) {
    return false;
  }

  const selectedText = rememberSelectionForFrame(sender.tab.id, sender.frameId, message.selection);
  if (isActiveMenuTab(sender.tab)) {
    updateMenuTitle(buildMenuTitle(selectedText)).catch(function () {
      return null;
    });
  }
  return false;
});

AynAyn.rawApi.action.onClicked.addListener(function () {
  requestRequiredHostAccess().then(function () {
    return lookupFromActiveTab();
  }).catch(function () {
    return null;
  });
});

AynAyn.rawApi.commands.onCommand.addListener(function (command) {
  if (command === "lookup-selection") {
    requestRequiredHostAccess().then(function () {
      return lookupFromActiveTab();
    }).catch(function () {
      return null;
    });
  }
});

AynAyn.rawApi.tabs.onActivated.addListener(function ({ tabId, windowId }) {
  if (menuWindowId === null) {
    syncTitleForActiveTab();
  } else if (windowId === menuWindowId) {
    syncTitleForActiveTab(tabId);
  }
});

AynAyn.rawApi.windows.onFocusChanged?.addListener(function (windowId) {
  if (windowId === AynAyn.rawApi.windows.WINDOW_ID_NONE) {
    return;
  }
  if (windowId !== menuWindowId) {
    menuWindowId = windowId;
    menuTabId = null;
    updateMenuTitle(NATIVE_SELECTION_MENU_TITLE).catch(function () { return null; });
  }
  syncTitleForActiveTab();
});

AynAyn.rawApi.tabs.onRemoved.addListener(function (tabId) {
  AynAyn.rawApi.storage.session?.remove("chatGptLookup:" + tabId).catch(() => {});
  AynAyn.rawApi.declarativeNetRequest?.updateSessionRules?.({ removeRuleIds: [tabId] }).catch(() => {});
  forgetSelectionsForTab(tabId);
  if (tabId === menuTabId) {
    menuTabId = null;
    menuTitleRevision += 1;
  }
});

AynAyn.rawApi.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  // Session restore can reveal a result tab's URL after onStartup.
  if (changeInfo.url || changeInfo.status) {
    closeRestoredResultTabs([tab]).catch(function () {
      return null;
    });
  }
  if (changeInfo.status === "loading") {
    forgetSelectionsForTab(tabId);
    if (isActiveMenuTab(tab)) {
      updateMenuTitle(NATIVE_SELECTION_MENU_TITLE).catch(function () { return null; });
    }
  } else if (changeInfo.status === "complete" && isActiveMenuTab(tab)) {
    syncTitleForActiveTab(tabId);
  }
});

AynAyn.rawApi.storage.onChanged.addListener(function (changes, areaName) {
  if (areaName === "local" && (changes.allowResultExtensions || changes.allowResultExtensionsRevision)) {
    refreshOpenResultMode().catch(() => {});
  }
  if (areaName === "sync" && changes.preferences && changes.preferences.newValue) {
    currentPreferences = AynAyn.normalizePreferences(changes.preferences.newValue);
    syncTitleForActiveTab();
  }
});

registerSpecialIframeHeaderFallback();
registerShownMenuTitleUpdates();

initializeLookupHistory().catch(error => console.warn("Unable to initialize lookup history:", error));

initializePreferences()
  .then(function () {
    return createMenus();
  })
  .then(function () {
    return syncTitleForActiveTab();
  });
