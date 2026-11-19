/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "./common-module.js";
import * as AynAynProviders from "./providers/providers.js";
import { mountCdslArticle } from "./providers/cdsl-article.js";
import { openServiceInBrowserTab, normalizeServiceNavigationUrl } from "./service-tab-open.js";
import { verificationOrigins, isAccessStatus, createProviderRequestQueue } from "./provider-verification.js";
import { bindManualLookup } from "./manual-lookup-dialog.js";
import { transliteratePartsForTarget, joinTransliteratedParts } from "./lex/lat/latin.js";
import { prepareJapaneseTransliteration } from "./lex/ja/japanese.js";
import { prepareHindiTransliteration } from "./lex/hi/hindi.js";
import { sanskritSandhiSuggestions } from "./lex/devanagari/devanagari-lookup.js";
import { SCRIPT_TRANSLITERATION_PREFERENCE_IDS } from "./lex/lat/script-options.js";
import { isGeezNumeralText } from "./lex/geez-numerals.js";

(function () {
  const LANGUAGE_ABBREVIATIONS = {
    English: "En",
    Hebrew: "He",
    Russian: "Ru",
    Arabic: "Ar",
    Amharic: "Am",
    Spanish: "Es",
    Portuguese: "Pt",
    Polish: "Pl",
    Japanese: "Ja",
    Maltese: "Mt"
  };
  const DEFAULT_BROWSER_ZOOM = 1;
  const MIN_BROWSER_ZOOM = 0.5;
  const MAX_BROWSER_ZOOM = 1.5;
  const BROWSER_ZOOM_STEP = 0.12;
  const DEFAULT_TRANSLIT_FONT_SIZE = 26;
  const MIN_TRANSLIT_FONT_SIZE = 12;
  const MAX_TRANSLIT_FONT_SIZE = 72;
  const TRANSLIT_FONT_SIZE_STEP = 2;
  const SERVICE_PROBE_CONCURRENCY = 4;
  const EMBED_FETCH_TIMEOUT_MS = 7000;
  const DIRECT_FRAME_PROBE_GRACE_MS = 1500;
  const DIRECT_FRAME_QUERY_CONCURRENCY = 3;
  const DIRECT_FRAME_SERVICE_TIMEOUT_MS = 20000;
  const GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS = 3;
  const GOOGLE_AI_UNAVAILABLE_RETRY_DELAY_MS = 5000;
  const DEFAULT_SERVICE_FRAME_SANDBOX = "allow-forms allow-scripts allow-same-origin";
  const LOCAL_DOCUMENT_FRAME_SANDBOX = "allow-forms allow-scripts";
  const MIN_TRANSLIT_PANE_HEIGHT = 96;
  const MIN_BROWSER_PANE_HEIGHT = 310;
  const SPLITTER_KEYBOARD_STEP = 16;

  const resultFrame = document.getElementById("result-frame");
  const lookupPanel = document.getElementById("lookup-panel");
  const lookupProgress = document.getElementById("lookup-progress");
  const browserLoading = document.getElementById("browser-loading");
  const resultWindowShell = document.querySelector(".result-window-shell");
  const resultFooter = document.querySelector(".result-footer");
  const closeWindowButton = document.getElementById("close-window");
  const lookupStatus = document.getElementById("lookup-status");
  const historySelect = document.getElementById("history-select");
  const notes = document.getElementById("notes");
  const serviceStrip = document.getElementById("service-strip");
  const tabCaptionsBox = document.getElementById("tabCaptionsBox");
  const dictVBox = document.getElementById("dict-vbox");
  const dictHBox = document.getElementById("dictHBox");
  const translitPane = document.querySelector(".translit-pane");
  const paneSplitter = document.getElementById("pane-splitter");
  const resultLayoutRoot = lookupPanel ? lookupPanel.querySelector(".result-layout") : null;
  const previewEmpty = document.getElementById("preview-empty");
  const dictPaneStack = document.getElementById("dict-pane-stack");
  const dictBrowserShell = document.querySelector(".dict-browser-shell");
  const openSelectedServiceButton = document.getElementById("open-selected-service");
  const reloadSelectedPreviewButton = document.getElementById("reload-selected-preview");
  const browserBackButton = document.getElementById("browser-back");
  const zoomInButton = document.getElementById("zoom-in");
  const zoomOutButton = document.getElementById("zoom-out");
  const translitZoomInButton = document.getElementById("translit-zoom-in");
  const translitZoomOutButton = document.getElementById("translit-zoom-out");
  const variantsPanel = document.getElementById("variants-panel");
  const variantList = document.getElementById("variant-list");
  const sandhiPanel = document.getElementById("sanskrit-sandhi");
  const sandhiSplits = document.getElementById("sanskrit-sandhi-splits");

  let preferences = null;
  let historyEntries = [];
  let services = [];
  let selectedService = null;
  let browserTabActionButtons = [];
  let activeLookup = null;
  let translitPaneLookup = null;
  let activeTranslitPartId = null;
  let sandhiModels = [];
  let activeSandhiPart = null;
  let activeSourceDescription = "";
  let activeLookupPreservesTranslitPane = false;
  let contextLanguageInfo = null;
  let currentLookupStamp = "";
  let pendingResultMarkup = "";
  let browserStatusTimer = 0;
  let serviceProbeRunId = 0;
  let lookupProgressRunId = 0;
  let directFrameProbeSequence = 0;
  const activeDirectFrameProbeControllers = new Set();
  let providerRequestQueue = null;
  let serviceStripLayoutFrame = 0;
  let serviceStripLayoutTimers = [];
  let lastServiceStripLayout = null;

  function setStatus(message) {
    if (!lookupStatus) {
      return;
    }
    lookupStatus.textContent = message || "";
  }

  function syncBrowserLoadingOverlay() {
    if (!browserLoading) {
      return;
    }
    const loading = selectedService
      ? Boolean(selectedService.loading || !selectedService.loaded || (
          selectedService.frameOptions &&
          Array.isArray(selectedService.frameOptions.loadingReadySelectors) &&
          selectedService.frameOptions.loadingReadySelectors.length &&
          !selectedService.renderedReady
        ))
      : Boolean(lookupProgress && !lookupProgress.hidden);
    browserLoading.hidden = !loading;
    if (dictPaneStack) {
      dictPaneStack.setAttribute("aria-busy", loading ? "true" : "false");
    }
  }

  function beginLookupProgress() {
    const runId = lookupProgressRunId + 1;
    lookupProgressRunId = runId;
    if (lookupProgress) {
      lookupProgress.hidden = false;
    }
    syncBrowserLoadingOverlay();
    return runId;
  }

  function finishLookupProgress(runId) {
    if (!lookupProgress || runId !== lookupProgressRunId) {
      return;
    }
    lookupProgress.hidden = true;
    syncBrowserLoadingOverlay();
  }

  function toggleHidden(element, hidden) {
    if (!element) {
      return;
    }
    element.classList.toggle("hidden", Boolean(hidden));
  }

  function isLookupPanelActive() {
    return !lookupPanel || lookupPanel.classList.contains("is-active");
  }

  function activateTab(groupName, targetId) {
    const buttons = document.querySelectorAll("[data-tab-group=\"" + groupName + "\"]");
    const panels = document.querySelectorAll("[data-panel-group=\"" + groupName + "\"]");

    for (const button of buttons) {
      const active = button.getAttribute("data-tab-target") === targetId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    }

    for (const panel of panels) {
      panel.classList.toggle("is-active", panel.id === targetId);
    }
  }

  function bindTabs() {
    for (const button of document.querySelectorAll("[data-tab-target]")) {
      button.addEventListener("click", function () {
        activateTab(button.getAttribute("data-tab-group"), button.getAttribute("data-tab-target"));
      });
    }
  }

  function measuredHeight(element, fallback) {
    if (!element) {
      return fallback;
    }

    const bounds = typeof element.getBoundingClientRect === "function"
      ? element.getBoundingClientRect()
      : null;
    const height = bounds && Number.isFinite(bounds.height) && bounds.height > 0
      ? bounds.height
      : Number(element.clientHeight);
    return Number.isFinite(height) && height > 0 ? height : fallback;
  }

  function paneSplitterMaximumHeight() {
    const upperHeight = measuredHeight(translitPane, MIN_TRANSLIT_PANE_HEIGHT);
    const lowerHeight = measuredHeight(dictVBox, MIN_BROWSER_PANE_HEIGHT);
    return Math.max(
      MIN_TRANSLIT_PANE_HEIGHT,
      upperHeight + lowerHeight - MIN_BROWSER_PANE_HEIGHT
    );
  }

  function setTranslitPaneHeight(height, maximumHeight) {
    const maximum = Math.max(MIN_TRANSLIT_PANE_HEIGHT, Math.round(maximumHeight));
    const boundedHeight = Math.min(
      maximum,
      Math.max(MIN_TRANSLIT_PANE_HEIGHT, Math.round(height))
    );

    translitPane.style.height = String(boundedHeight) + "px";
    paneSplitter.setAttribute("aria-valuemax", String(maximum));
    paneSplitter.setAttribute("aria-valuenow", String(boundedHeight));
    scheduleServiceStripLayout();
    return boundedHeight;
  }

  function bindPaneSplitter() {
    if (!paneSplitter || !translitPane || !dictVBox) {
      return;
    }

    let activePointerId = null;
    let dragStartY = 0;
    let dragStartHeight = 0;
    let dragMaximumHeight = MIN_TRANSLIT_PANE_HEIGHT;

    paneSplitter.setAttribute("aria-valuemin", String(MIN_TRANSLIT_PANE_HEIGHT));
    paneSplitter.setAttribute(
      "aria-valuenow",
      String(Math.round(measuredHeight(translitPane, MIN_TRANSLIT_PANE_HEIGHT)))
    );

    paneSplitter.addEventListener("pointerdown", function (event) {
      if ((typeof event.button === "number" && event.button !== 0) || event.isPrimary === false) {
        return;
      }

      activePointerId = event.pointerId;
      dragStartY = event.clientY;
      dragStartHeight = measuredHeight(translitPane, MIN_TRANSLIT_PANE_HEIGHT);
      dragMaximumHeight = paneSplitterMaximumHeight();
      paneSplitter.classList.add("is-dragging");
      document.body.classList.add("is-resizing-panes");
      if (typeof paneSplitter.setPointerCapture === "function") {
        paneSplitter.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
    });

    window.addEventListener("pointermove", function (event) {
      if (activePointerId === null || event.pointerId !== activePointerId) {
        return;
      }

      setTranslitPaneHeight(
        dragStartHeight + event.clientY - dragStartY,
        dragMaximumHeight
      );
      event.preventDefault();
    });

    function finishPaneDrag(event) {
      if (activePointerId === null || event.pointerId !== activePointerId) {
        return;
      }

      if (typeof paneSplitter.releasePointerCapture === "function") {
        paneSplitter.releasePointerCapture(activePointerId);
      }
      activePointerId = null;
      paneSplitter.classList.remove("is-dragging");
      document.body.classList.remove("is-resizing-panes");
    }

    window.addEventListener("pointerup", finishPaneDrag);
    window.addEventListener("pointercancel", finishPaneDrag);

    paneSplitter.addEventListener("keydown", function (event) {
      const currentHeight = measuredHeight(translitPane, MIN_TRANSLIT_PANE_HEIGHT);
      const maximumHeight = paneSplitterMaximumHeight();
      let nextHeight = null;

      if (event.key === "ArrowUp") {
        nextHeight = currentHeight - SPLITTER_KEYBOARD_STEP;
      } else if (event.key === "ArrowDown") {
        nextHeight = currentHeight + SPLITTER_KEYBOARD_STEP;
      } else if (event.key === "Home") {
        nextHeight = MIN_TRANSLIT_PANE_HEIGHT;
      } else if (event.key === "End") {
        nextHeight = maximumHeight;
      }

      if (nextHeight === null) {
        return;
      }

      setTranslitPaneHeight(nextHeight, maximumHeight);
      event.preventDefault();
    });
  }

  function serviceForFrameSource(source) {
    for (const service of services) {
      if (service.frame && service.frame.contentWindow === source) {
        return service;
      }
    }
    return null;
  }

  function isEmbeddedServiceFrameSource(source) {
    return Boolean(serviceForFrameSource(source));
  }

  function serviceFrameOrigin(service) {
    try {
      return new URL(String(service && service.url || "")).origin;
    } catch (error) {
      return "";
    }
  }

  function removeUnavailableGoogleAiService(service) {
    clearGoogleAiUnavailableRetry(service);
    const serviceIndex = services.indexOf(service);
    if (serviceIndex < 0) {
      return;
    }

    const wasSelected = selectedService === service;
    if (service.button) {
      service.button.remove();
    }
    if (service.pane) {
      service.pane.remove();
    } else if (service.frame) {
      service.frame.remove();
    }
    services.splice(serviceIndex, 1);

    if (wasSelected) {
      selectedService = null;
      if (services.length) {
        openService(services[0]);
      }
    }

    if (!selectedService) {
      toggleHidden(previewEmpty, false);
      toggleHidden(dictPaneStack, true);
      previewEmpty.textContent = "No enabled online sources reported results for this lookup.";
      setStatus(lookupReadyStatus() + " No enabled online sources reported results for this lookup.");
    }
    setActiveServiceChrome();
    syncBrowserButtons();
    scheduleServiceStripLayout();
  }

  async function replaceUnavailableGoogleAiService(service) {
    if (!service || service.notFoundFallbackPending) {
      return;
    }

    clearGoogleAiUnavailableRetry(service);
    let fallbackService = notFoundFallbackServiceFor(service);
    if (!fallbackService) {
      removeUnavailableGoogleAiService(service);
      return;
    }

    if (fallbackService.googleAiMode && service._aiModeInputs) {
      service._aiModeInputs.add(service.note);
    }
    service.notFoundFallbackPending = true;
    const runId = serviceProbeRunId;
    let resolution;
    try {
      if (fallbackService.verification) {
        fallbackService = Object.assign({}, fallbackService, {
          probeOrder: service.probeOrder, _requestQueue: service._requestQueue,
          _aiModeInputs: service._aiModeInputs
        });
        const resolveFallback = async function () {
          const result = await resolveServiceCandidate(fallbackService, runId);
          fallbackService = result.candidate;
          return result.resolution;
        };
        resolution = service._requestQueue
          ? await service._requestQueue.run(fallbackService.verification.group, resolveFallback)
          : await resolveFallback();
        resolution = resolution || { status: "probe_failed" };
      } else {
        resolution = await AynAynProviders.resolveService(fallbackService);
      }
    } catch (error) {
      resolution = { status: "probe_failed" };
    }

    if (services.indexOf(service) < 0 || runId !== serviceProbeRunId) {
      discardRetainedDirectFrameProbe(resolution);
      return;
    }
    if (isProbeFailureStatus(resolution.status)) {
      removeUnavailableGoogleAiService(service);
      return;
    }

    const wasSelected = selectedService === service;
    if (service.pane) {
      service.pane.remove();
    } else if (service.frame) {
      service.frame.remove();
    }

    Object.assign(service, fallbackService, {
      browserTabActions: [],
      currentUrl: resolution.url || fallbackService.url,
      embedDirect: Boolean(resolution.probeFrame),
      frame: resolution.probeFrame || null,
      frameCredentialless: false,
      frameSandbox: resolution.probeFrame ? fallbackService.frameSandbox : "",
      googleAiTranslation: Boolean(fallbackService.googleAiTranslation),
      loaded: Boolean(resolution.probeFrame),
      notFoundFallbackPending: false,
      notFoundFallbackService: null,
      pane: resolution.probePane || null,
      probeStatus: resolution.status || "found",
      requiresFrameHeaderSupport: Boolean(
        fallbackService.googleAiTranslation && fallbackService.requiresFrameHeaderSupport
      ),
      resolvedQuery: resolution.query || fallbackService.note || "",
      sourceUrl: resolution.sourceUrl || fallbackService.sourceUrl || fallbackService.url
    });

    if (service.button) {
      service.button.textContent = service.chipLabel;
      service.button.title = service.groupTitle + ": " + service.title;
    }

    if (wasSelected || !selectedService) {
      openService(service);
    } else {
      setActiveServiceChrome();
      syncBrowserButtons();
    }
    scheduleServiceStripLayout();
  }

  function clearGoogleAiUnavailableRetry(service) {
    if (!service) {
      return;
    }

    if (service.googleAiUnavailableRetryTimer) {
      clearTimeout(service.googleAiUnavailableRetryTimer);
    }
    service.googleAiUnavailableRetryTimer = 0;
  }

  function retryUnavailableGoogleAiService(service) {
    if (
      !service ||
      !service.googleAiTranslation ||
      services.indexOf(service) < 0 ||
      service.googleAiUnavailableRetryTimer
    ) {
      return;
    }

    const failedAttempts = (Number(service.googleAiUnavailableAttempts) || 0) + 1;
    service.googleAiUnavailableAttempts = failedAttempts;
    if (failedAttempts >= GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS) {
      return replaceUnavailableGoogleAiService(service);
    }

    const nextAttempt = failedAttempts + 1;
    const retryDelayMs = GOOGLE_AI_UNAVAILABLE_RETRY_DELAY_MS * failedAttempts;
    setStatus(
      "Google AI is temporarily unavailable. Retrying " + service.title +
      " (attempt " + String(nextAttempt) + " of " +
      String(GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS) + ") in " +
      String(Math.ceil(retryDelayMs / 1000)) + " seconds."
    );
    service.googleAiUnavailableRetryTimer = setTimeout(function () {
      service.googleAiUnavailableRetryTimer = 0;
      if (
        services.indexOf(service) < 0 ||
        !service.googleAiTranslation
      ) {
        return;
      }

      if (selectedService === service) {
        openService(service, {
          forceReload: true,
          googleAiUnavailableRetry: true
        });
        return;
      }

      discardServiceFrame(service);
      const frame = ensureServiceFrame(service);
      loadServiceFrame(service, frame, { forceReload: true }).catch(function () {
        frame.src = service.currentUrl || service.url;
      });
    }, retryDelayMs);
  }

  function handleEmbeddedServiceMessage(event) {
    const message = event.data;
    if (!message || message.type !== "aynayn-google-ai-overview-unavailable") {
      return;
    }

    const service = serviceForFrameSource(event.source);
    if (
      !service ||
      service.probeStatus === "verification_required" ||
      !service.googleAiTranslation ||
      event.origin !== serviceFrameOrigin(service)
    ) {
      return;
    }

    if (message.reason === "language") {
      const url = message.url || service.currentUrl || service.url;
      applyServiceFrameUrlCleanup(service, service.frame, url);
      if (retryServiceFrameWithoutUrlParameters(service, service.frame, url)) return;
      return replaceUnavailableGoogleAiService(service);
    }
    if (
      message.reason === "missing" && service.notFoundFallbackService &&
      service.notFoundFallbackService.googleAiMode
    ) {
      return replaceUnavailableGoogleAiService(service);
    }
    return retryUnavailableGoogleAiService(service);
  }

  function applyServiceFrameUrlCleanup(service, frame, value) {
    const cleanUrl = normalizeServiceNavigationUrl(service, value);
    if (cleanUrl === value) return false;
    service.currentUrl = cleanUrl;
    frame.aynaynCurrentUrl = cleanUrl;
    service._urlParameterRemoved = true;
    // A soft URL update must not interrupt Google's still-loading answer.
    // Clean history now; retry the initialized context only on an explicit refusal.
    frame.contentWindow.postMessage({
      type: "aynayn-service-frame-clean-url", url: cleanUrl
    }, new URL(cleanUrl).origin);
    return false;
  }

  function retryServiceFrameWithoutUrlParameters(service, frame, value) {
    if (!service._urlParameterRemoved || service._urlParameterRedirectRetried) return false;
    const cleanUrl = normalizeServiceNavigationUrl(service, value);
    try {
      const url = new URL(cleanUrl);
      const providerUrl = new URL(service.url);
      if (url.origin !== providerUrl.origin || url.pathname !== providerUrl.pathname) return false;
    } catch (error) { return false; }
    service._urlParameterRedirectRetried = true;
    service.currentUrl = cleanUrl;
    frame.aynaynCurrentUrl = cleanUrl;
    frame.src = cleanUrl;
    return true;
  }

  function handleServiceFrameLoadingMessage(event) {
    const message = event.data;
    if (!message || ![
      "aynayn-direct-frame-ready", "aynayn-service-frame-content-ready"
    ].includes(message.type)) {
      return;
    }
    const service = serviceForFrameSource(event.source);
    if (!service || !service.frame) {
      return;
    }
    let navigationUrl;
    try {
      const url = new URL(String(message.url || ""));
      if (!["http:", "https:"].includes(url.protocol) ||
          (event.origin !== "null" && event.origin !== url.origin)) {
        return;
      }
      navigationUrl = normalizeServiceNavigationUrl(service, url.href).split("#")[0];
    } catch (error) {
      return;
    }
    if (message.type === "aynayn-direct-frame-ready") {
      service.frameBridgeReady = true;
      service.renderedReady = false;
      service.frameLoadingUrl = navigationUrl;
      service.loading = true;
      requestDirectFrameScroll(service, service.frame);
    } else {
      if (service.frameLoadingUrl && service.frameLoadingUrl !== navigationUrl) {
        return;
      }
      service.frameBridgeReady = true;
      if (message.renderedReady === true || message.readinessTimedOut === true) {
        service.renderedReady = true;
      }
      service.loading = false;
      service.loaded = true;
      requestDirectFrameScroll(service, service.frame);
      if (selectedService && selectedService.key === service.key) {
        clearBrowserStatusTimer();
        setStatus(message.readinessTimedOut ? "Source did not finish loading." : embeddedReadyStatus());
        syncBrowserButtons();
      }
    }
    syncBrowserLoadingOverlay();
  }

  function handleServiceFrameLocationMessage(event) {
    const message = event.data;
    if (
      !message ||
      ![
        "aynayn-direct-frame-ready",
        "aynayn-service-frame-location"
      ].includes(message.type)
    ) {
      return;
    }

    const service = serviceForFrameSource(event.source);
    if (!service || !service.frame) {
      return;
    }

    try {
      const url = new URL(String(message.url || ""));
      if (
        !["http:", "https:"].includes(url.protocol) ||
        (event.origin !== "null" && event.origin !== url.origin)
      ) {
        return;
      }

      const cleanUrl = normalizeServiceNavigationUrl(service, url.href);
      service.currentUrl = cleanUrl;
      service.frame.aynaynCurrentUrl = cleanUrl;
      applyServiceFrameUrlCleanup(service, service.frame, url.href);
    } catch (error) {
      return;
    }
  }

  function handleEmbeddedSelectionMessage(event) {
    const message = event.data;

    if (
      event.origin !== "null" ||
      !message ||
      message.type !== "aynayn-embedded-selection" ||
      !isEmbeddedServiceFrameSource(event.source)
    ) {
      return;
    }

    try {
      const maybePromise = AynAyn.rawApi.runtime.sendMessage({
        type: "aynayn-selection",
        selection: AynAyn.normalizeText(message.selection)
      });
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(function () {
          return null;
        });
      }
    } catch (error) {
      return;
    }
  }

  function truncateTitle(text) {
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return "";
    }
    if (normalized.length > 30) {
      return normalized.slice(0, 26) + " ...";
    }
    return normalized;
  }

  function updateWindowTitle(text) {
    const summary = truncateTitle(text);
    document.title = summary ? "Ayn Ayn -- " + summary : "Ayn Ayn";
  }

  function truncateHistoryText(text) {
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return "";
    }
    if (normalized.length > 70) {
      return normalized.slice(0, 66) + " ...";
    }
    return normalized;
  }

  function frameDocument() {
    if (!resultFrame) {
      return null;
    }
    return resultFrame.contentDocument || (resultFrame.contentWindow ? resultFrame.contentWindow.document : null);
  }

  function getResultContainer() {
    const doc = frameDocument();
    return doc ? doc.getElementById("container") : null;
  }

  function normalizeTranslitFontSize(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return DEFAULT_TRANSLIT_FONT_SIZE;
    }

    return Math.max(
      MIN_TRANSLIT_FONT_SIZE,
      Math.min(MAX_TRANSLIT_FONT_SIZE, Math.round(parsed))
    );
  }

  function applyTranslitFontSize() {
    const container = getResultContainer();
    if (!container) {
      return;
    }

    container.style.fontSize = String(
      normalizeTranslitFontSize(preferences && preferences.translitFontSize)
    ) + "px";
  }

  function normalizeTranslitDisplayMode(value) {
    return value === "original" || value === "combined" ? value : "translit";
  }

  function translitDisplayModeChanged(previousPreferences, nextPreferences) {
    return normalizeTranslitDisplayMode(
      previousPreferences && previousPreferences.translitDisplayMode
    ) !== normalizeTranslitDisplayMode(
      nextPreferences && nextPreferences.translitDisplayMode
    ) || (previousPreferences?.translitTarget === "latin") !==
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

  function updateTranslitFontSize(delta) {
    const currentSize = normalizeTranslitFontSize(
      preferences && preferences.translitFontSize
    );
    const nextSize = normalizeTranslitFontSize(currentSize + delta);
    const previousPreferences = preferences;
    const nextPreferences = Object.assign(AynAyn.cloneDefaults(), preferences || {}, {
      translitFontSize: nextSize
    });

    preferences = nextPreferences;
    applyTranslitFontSize();
    setStatus("Transliteration font size: " + String(nextSize) + "px.");

    AynAyn.savePreferences(nextPreferences).then(function (savedPreferences) {
      if (preferences === nextPreferences) {
        preferences = savedPreferences;
        applyTranslitFontSize();
      }
    }).catch(function () {
      if (preferences === nextPreferences) {
        preferences = previousPreferences;
        applyTranslitFontSize();
      }
      setStatus("Could not save the transliteration font size.");
    });
  }

  function preferencesRequireLookupRefresh(previousPreferences, nextPreferences) {
    const keys = new Set(
      Object.keys(previousPreferences).concat(Object.keys(nextPreferences))
    );

    for (const key of keys) {
      if (
        key !== "translitFontSize" &&
        key !== "translitDisplayMode" &&
        key !== "translitTarget" &&
        key !== "smartLatin" &&
        !SCRIPT_TRANSLITERATION_PREFERENCE_IDS.includes(key) &&
        previousPreferences[key] !== nextPreferences[key]
      ) {
        return true;
      }
    }

    return false;
  }

  function clearActivePartState() {
    activeTranslitPartId = null;
    const container = getResultContainer();
    if (!container) {
      return;
    }

    for (const element of container.querySelectorAll(".translit-word")) {
      element.classList.remove("is-active");
    }
  }

  function markActivePart(partId) {
    clearActivePartState();
    activeTranslitPartId = partId;

    const container = getResultContainer();
    if (!container) {
      return;
    }

    for (const activeNode of container.querySelectorAll(
      "[data-part-id=\"" + String(partId) + "\"]"
    )) {
      activeNode.classList.add("is-active");
    }
  }

  function lookupTranslitPart(part, model, sourceDescription, options = {}) {
    const wordContext = model.wordContext || { text: model.input, partIndex: part.id };
    return saveAndApplyLookup(part.src, sourceDescription, {
      preserveTranslitPane: true,
      contextLanguageInfo,
      ...options,
      wordContext: { ...wordContext, word: part.src, transliteration: part.trans }
    }).catch(() => null);
  }

  function attachPartHandlers() {
    const container = getResultContainer();
    if (!container || !translitPaneLookup) {
      return;
    }

    for (const node of container.querySelectorAll(".translit-word")) {
      const partId = Number(node.getAttribute("data-part-id"));
      const part = translitPaneLookup.parts.find(function (candidate) {
        return candidate.id === partId;
      });

      if (!part) {
        continue;
      }

      node.addEventListener("click", function () {
        markActivePart(partId);
        lookupTranslitPart(part, translitPaneLookup, "Derived from word breakdown");
      });
    }
  }

  function setResultContent(markup) {
    pendingResultMarkup = markup || "";

    const container = getResultContainer();
    if (!container) {
      return;
    }

    container.innerHTML = pendingResultMarkup;
    applyTranslitFontSize();
    attachPartHandlers();
    if (activeTranslitPartId !== null) {
      markActivePart(activeTranslitPartId);
    }
  }

  function verseNumberBoundaries(parts, displayMode) {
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

  function buildTranslitPunctuationMarkup(text, offset, boundaries) {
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

function buildTranslitWordMarkup(part, text, modifierClass, liftShadda = false, direction = "", language = "") {
  const classes = "translit-word" + (modifierClass ? " " + modifierClass : "");
  // Wrap Arabic shadda (U+0651) in a span to lift it above the base character
  // Only apply to transliterated Hebrew text, not original Arabic
  const escapedText = AynAyn.escapeHtml(text);
  const processedText = liftShadda ? escapedText.replace(/\u0651/g, '<span class="lift-shadda">\u0651</span>') : escapedText;
  return "<span class=\"" + classes + "\" data-part-id=\"" + String(part.id) + "\"" +
    (direction ? " dir=\"" + direction + "\"" : "") + (language ? " lang=\"" + language + "\"" : "") + ">" +
    processedText +
    "</span>";
}

  function prepareTransliteratedContent(model, includePaneId = true, displayPreferences = preferences) {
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

      if (displayMode === "original") {
        markup += buildTranslitWordMarkup(part, part.src);
        continue;
      }

      if (displayMode === "combined") {
        if (trans === part.src) {
          markup += buildTranslitWordMarkup(part, part.src, "translit-word--original", false, latin ? "auto" : "");
          continue;
        }

        markup += "<span class=\"translit-pair\">" +
          buildTranslitWordMarkup(part, part.src, "translit-word--original", false, latin ? "auto" : "") +
          "<span class=\"translit-pair-separator\" aria-hidden=\"true\">&nbsp;(</span>" +
          (part.kana ? buildTranslitWordMarkup(part, part.kana, "translit-word--kana", false, "ltr", "ja") +
            "<span class=\"translit-pair-separator\">, </span>" : "") +
          buildTranslitWordMarkup(part, trans, "translit-word--transliterated", !latin, latin ? "ltr" : "") +
          ")</span>";
        continue;
      }

      markup += buildTranslitWordMarkup(part, trans, "", !latin, latin ? "ltr" : "");
    }

    markup += "</div>";
    return markup;
  }

  async function refreshTranslitPaneForDisplayMode() {
    const model = translitPaneLookup;
    const selectedPreferences = preferences;
    if (!model) return;
    if (normalizeTranslitDisplayMode(selectedPreferences?.translitDisplayMode) !== "original") {
      await Promise.all([
        prepareJapaneseTransliteration(model.input, selectedPreferences),
        prepareHindiTransliteration(model.input, selectedPreferences)
      ]);
    }
    if (model === translitPaneLookup && selectedPreferences === preferences) {
      setResultContent(prepareTransliteratedContent(model));
      renderSandhiSuggestions();
    }
  }

  function buildHistoryLabel(entry) {
    return truncateHistoryText(entry && entry.text);
  }

  function renderHistory(selectedText) {
    const normalizedSelectedText = AynAyn.normalizeText(selectedText);
    historySelect.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = historyEntries.length ? "Choose a recent lookup" : "No history yet";
    placeholder.selected = !normalizedSelectedText;
    historySelect.appendChild(placeholder);

    for (const entry of historyEntries) {
      const option = document.createElement("option");
      option.value = entry.text;
      option.textContent = buildHistoryLabel(entry);
      option.title = AynAyn.normalizeText(entry && entry.text);
      option.dataset.sourceDescription = entry.sourceDescription || "";
      option.selected = entry.text === normalizedSelectedText;
      historySelect.appendChild(option);
    }

    const selectedOption = historySelect.selectedOptions && historySelect.selectedOptions[0]
      ? historySelect.selectedOptions[0]
      : null;
    historySelect.title = selectedOption ? selectedOption.title || selectedOption.textContent : "";
  }

  async function rememberHistory(model, sourceDescription) {
    historyEntries = await AynAyn.saveLookupHistory([
      {
        text: model.input,
        label: joinTransliteratedParts(transliteratePartsForTarget(
          model.parts, preferences?.translitTarget, preferences, model.wordContext)),
        scriptLabel: model.scriptLabel,
        sourceDescription: sourceDescription || "",
        wordContext: model.wordContext,
        updatedAt: new Date().toISOString()
      }
    ].concat(historyEntries));

    renderHistory(model.input);
  }

  function appendNote(text) {
    if (!notes) {
      return;
    }
    const note = document.createElement("p");
    note.className = "note-pill";
    note.textContent = text;
    notes.appendChild(note);
  }

  function renderNotes(model, sourceDescription) {
    if (!notes) {
      return;
    }
    notes.innerHTML = "";

    if (sourceDescription) {
      appendNote(sourceDescription);
    }
    if (model.scriptLabel) {
      appendNote("Script: " + model.scriptLabel);
    }
    if (model.transliteration !== model.input) {
      appendNote("Original: " + model.input);
    }
    for (const noteText of model.notes) {
      appendNote(noteText);
    }

    toggleHidden(notes, notes.childElementCount === 0);
  }

  function renderVariants(model) {
    if (!variantList || !variantsPanel) {
      return;
    }

    variantList.innerHTML = "";

    const variantsToRender = model.variants.filter(function (variant) {
      return variant !== model.input;
    });

    if (!variantsToRender.length) {
      toggleHidden(variantsPanel, true);
      return;
    }

    toggleHidden(variantsPanel, false);
    for (const variant of variantsToRender) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "variant-chip";
      button.textContent = variant;
      button.addEventListener("click", function () {
        saveAndApplyLookup(variant, "Derived from search variants").catch(function () {
          return null;
        });
      });
      variantList.appendChild(button);
    }
  }

  function clearSandhiSuggestions() {
    sandhiModels = [];
    activeSandhiPart = null;
    if (sandhiPanel) sandhiPanel.hidden = true;
    sandhiSplits?.replaceChildren();
  }

  function updateActiveSandhiPart() {
    const selectedSplit = activeSandhiPart && sandhiSplits.children[activeSandhiPart.splitIndex];
    for (const node of sandhiSplits.querySelectorAll(".translit-word")) {
      const active = Boolean(selectedSplit?.contains(node) &&
        Number(node.getAttribute("data-part-id")) === activeSandhiPart.partId);
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-pressed", String(active));
    }
  }

  function renderSandhiSuggestions() {
    if (!sandhiModels.length) return;
    const showIso = preferences?.translitDevanagari !== false &&
      normalizeTranslitDisplayMode(preferences?.translitDisplayMode) !== "original";
    const displayPreferences = {
      ...preferences,
      translitDisplayMode: showIso ? "combined" : "original",
      translitTarget: "latin",
      smartLatin: false,
      devanagariReading: false,
      devanagariIso: true
    };
    const items = sandhiModels.map((split, splitIndex) => {
      const item = document.createElement("li");
      item.innerHTML = prepareTransliteratedContent(split, false, displayPreferences);
      for (const node of item.querySelectorAll(".translit-word")) {
        const partId = Number(node.getAttribute("data-part-id"));
        const part = split.parts.find(candidate => candidate.id === partId);
        if (!part) continue;

        const activate = () => {
          activeSandhiPart = { splitIndex, partId };
          updateActiveSandhiPart();
          lookupTranslitPart(part, split, "Sanskrit sandhi", {
            contextLanguageInfo: split.contextLanguageInfo,
            preserveSandhiSuggestions: true
          });
        };
        node.tabIndex = 0;
        node.setAttribute("role", "button");
        node.addEventListener("click", activate);
        node.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      }
      return item;
    });
    sandhiSplits.replaceChildren(...items);
    updateActiveSandhiPart();
    sandhiPanel.hidden = false;
  }

  async function showSandhiSuggestions(model, progressRunId) {
    if (!sandhiPanel || !sandhiSplits || progressRunId !== lookupProgressRunId) return;
    const suggestions = await sanskritSandhiSuggestions(model.sanskritSandhiInput);
    if (activeLookup !== model || progressRunId !== lookupProgressRunId || !suggestions.length) return;

    const displayPreferences = { ...preferences, translate: false, showUnicode: false };
    const context = model.contextLanguageInfo || model.languageInfo;
    sandhiModels = suggestions.map(words => AynAynProviders.buildModel(
      words.join(" "), displayPreferences, null, context
    ));
    renderSandhiSuggestions();
  }

  function codeFromTitle(title) {
    const match = title && title.match(/\(([^)]+)\)/);
    if (!match) {
      return "";
    }
    return LANGUAGE_ABBREVIATIONS[match[1]] || match[1].slice(0, 2);
  }

  function googleTranslationCaption(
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

  function shortLabelForService(service) {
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

  function flattenServiceLink(group, link) {
    return Object.assign({}, link, {
      groupTitle: group.title,
      chipLabel: shortLabelForService(link)
    });
  }

  function notFoundFallbackServiceFor(service) {
    if (!service || !service.notFoundFallbackService) {
      return null;
    }

    return flattenServiceLink(
      { title: service.groupTitle || "" },
      service.notFoundFallbackService
    );
  }

  function flattenServices(model) {
    const flattened = [];

    for (const group of model.groups) {
      for (const link of group.links) {
        flattened.push(flattenServiceLink(group, link));
      }
    }

    return flattened;
  }

  function hasClickableWords() {
    if (!translitPaneLookup) {
      return false;
    }

    return translitPaneLookup.parts.filter(function (part) {
      return part.isword;
    }).length > 1;
  }

  function lookupReadyStatus() {
    if (hasClickableWords()) {
      return "Lookup ready. Click a word in the upper pane to rerun the search on that unit.";
    }

    return "Lookup ready.";
  }

  function embeddedReadyStatus() {
    if (selectedService && selectedService.probeStatus === "verification_required") {
      return "Complete the provider verification below to continue.";
    }
    let message = "Embedded source ready.";

    if (hasClickableWords()) {
      message += " Click a word in the upper pane to rerun the search on that unit.";
    }

    return message;
  }

  function clearBrowserStatusTimer() {
    if (browserStatusTimer) {
      clearTimeout(browserStatusTimer);
      browserStatusTimer = 0;
    }
  }

  function syncBrowserTabActionButtons() {
    for (const button of browserTabActionButtons) {
      button.remove();
    }
    browserTabActionButtons = [];

    const service = selectedService;
    const actions = service && Array.isArray(service.browserTabActions)
      ? service.browserTabActions
      : [];
    let insertionPoint = openSelectedServiceButton;
    for (const action of actions) {
      if (
        !action ||
        !action.id ||
        !action.title ||
        !action.buttonClass
      ) {
        continue;
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className =
        "browser-toolbar-button browser-toolbar-button--icon " +
        action.buttonClass;
      button.title = action.title;
      button.setAttribute("aria-label", action.title);
      button.setAttribute("data-browser-tab-action", action.id);
      button.addEventListener("click", function () {
        openServiceInBrowserTab(
          service,
          currentFrameUrl(service.frame),
          {
            createTab: AynAyn.createTab,
            document: document
          },
          action
        );
      });
      insertionPoint.after(button);
      insertionPoint = button;
      browserTabActionButtons.push(button);
    }
  }

  function syncBrowserButtons() {
    const hasService = Boolean(selectedService);
    openSelectedServiceButton.disabled = !hasService;
    reloadSelectedPreviewButton.disabled = !hasService;
    zoomInButton.disabled = !hasService;
    zoomOutButton.disabled = !hasService;
    browserBackButton.disabled = !hasService || Boolean(selectedService?.cdslArticleHtml);
    syncBrowserTabActionButtons();
  }

  function syncServiceStripLayout() {
    if (!serviceStrip || !tabCaptionsBox) {
      return;
    }

    const measuredWidth = Math.max(
      0,
      Math.floor(
        resultLayoutRoot && resultLayoutRoot.clientWidth
          ? resultLayoutRoot.clientWidth
          : lookupPanel && lookupPanel.clientWidth
            ? lookupPanel.clientWidth
            : 0
      )
    );

    if (!measuredWidth) {
      return;
    }

    const buttons = services.filter(service => service.button).map(service => ({
      node: service.button,
      text: service.button.textContent,
      className: service.button.className
    }));
    if (lastServiceStripLayout && lastServiceStripLayout.width === measuredWidth &&
        lastServiceStripLayout.buttons.length === buttons.length &&
        buttons.every((button, index) => {
          const previous = lastServiceStripLayout.buttons[index];
          return previous.node === button.node && previous.text === button.text &&
            previous.className === button.className;
        })) {
      return;
    }
    lastServiceStripLayout = { width: measuredWidth, buttons: buttons };

    const widthValue = String(measuredWidth) + "px";

    if (translitPane) {
      translitPane.style.width = widthValue;
      translitPane.style.maxWidth = widthValue;
    }
    if (resultFrame) {
      resultFrame.style.width = widthValue;
      resultFrame.style.maxWidth = widthValue;
    }
    if (dictVBox) {
      dictVBox.style.width = widthValue;
      dictVBox.style.maxWidth = widthValue;
    }
    if (dictHBox) {
      dictHBox.style.width = widthValue;
      dictHBox.style.maxWidth = widthValue;
    }

    tabCaptionsBox.style.width = widthValue;
    tabCaptionsBox.style.maxWidth = widthValue;
    serviceStrip.style.width = widthValue;
    serviceStrip.style.maxWidth = widthValue;

    layoutServiceStripRows(measuredWidth);
  }

  function layoutServiceStripRows(maxRowWidth) {
    if (!serviceStrip) {
      return;
    }

    const stripStyle = window.getComputedStyle ? window.getComputedStyle(serviceStrip) : null;
    const horizontalPadding = stripStyle
      ? (parseFloat(stripStyle.paddingLeft || "0") + parseFloat(stripStyle.paddingRight || "0"))
      : 0;
    const widthLimit = Math.max(
      0,
      Math.floor((serviceStrip.clientWidth || maxRowWidth || 0) - horizontalPadding - 1)
    );
    const buttons = services
      .map(function (service) {
        return service.button;
      })
      .filter(Boolean);

    serviceStrip.innerHTML = "";

    if (!buttons.length) {
      return;
    }

    if (!widthLimit) {
      const fallbackRow = document.createElement("div");
      fallbackRow.className = "service-strip-row";
      for (const button of buttons) {
        fallbackRow.appendChild(button);
      }
      serviceStrip.appendChild(fallbackRow);
      return;
    }

    let currentRow = document.createElement("div");
    currentRow.className = "service-strip-row";
    serviceStrip.appendChild(currentRow);

    let currentWidth = 0;
    const gapWidth = 5;

    for (const button of buttons) {
      button.style.maxWidth = "";
      currentRow.appendChild(button);
      const buttonWidth = Math.ceil(button.getBoundingClientRect().width);
      const predictedWidth = currentWidth ? currentWidth + gapWidth + buttonWidth : buttonWidth;

      if (currentWidth && predictedWidth > widthLimit) {
        currentRow.removeChild(button);
        currentRow = document.createElement("div");
        currentRow.className = "service-strip-row";
        serviceStrip.appendChild(currentRow);
        currentRow.appendChild(button);
        currentWidth = Math.ceil(button.getBoundingClientRect().width);
      } else {
        currentWidth = predictedWidth;
      }
    }
  }

  function scheduleServiceStripLayout() {
    if (!serviceStrip) {
      return;
    }

    if (serviceStripLayoutFrame) {
      cancelAnimationFrame(serviceStripLayoutFrame);
    }

    while (serviceStripLayoutTimers.length) {
      clearTimeout(serviceStripLayoutTimers.pop());
    }

    serviceStripLayoutFrame = requestAnimationFrame(function () {
      serviceStripLayoutFrame = 0;
      syncServiceStripLayout();
      requestAnimationFrame(function () {
        syncServiceStripLayout();
      });
    });

    for (const delay of [40, 120, 260, 520]) {
      serviceStripLayoutTimers.push(setTimeout(function () {
        syncServiceStripLayout();
      }, delay));
    }
  }

  function serviceBrowserZoom(service) {
    const zoom = Number(service && service.browserZoom);
    if (!Number.isFinite(zoom)) {
      return DEFAULT_BROWSER_ZOOM;
    }

    return Math.max(MIN_BROWSER_ZOOM, Math.min(MAX_BROWSER_ZOOM, zoom));
  }

  function applyZoomToFrame(service, frame) {
    const zoom = serviceBrowserZoom(service);
    frame.style.width = "100%";
    frame.style.height = frame.parentNode && frame.parentNode.classList.contains("has-verification")
      ? "calc(100% - 74px)" : "100%";

    if ("zoom" in frame.style) {
      frame.style.zoom = zoom.toFixed(2);
      frame.style.transform = "";
      frame.style.transformOrigin = "";
      return;
    }

    frame.style.zoom = "";
    frame.style.transform = zoom === 1 ? "" : "scale(" + zoom.toFixed(2) + ")";
    frame.style.transformOrigin = zoom === 1 ? "" : "top left";
  }

  function applyBrowserZoom() {
    if (selectedService && selectedService.frame) {
      applyZoomToFrame(selectedService, selectedService.frame);
    }
  }

  function resetBrowserPane(message) {
    serviceProbeRunId += 1;
    abortActiveDirectFrameProbes();
    for (const service of services) {
      clearGoogleAiUnavailableRetry(service);
    }
    services = [];
    selectedService = null;
    clearBrowserStatusTimer();
    serviceStrip.innerHTML = "";
    dictPaneStack.innerHTML = "";
    toggleHidden(previewEmpty, false);
    toggleHidden(dictPaneStack, true);
    previewEmpty.textContent = message || "Run a lookup to populate the source strip and browser pane.";
    syncBrowserLoadingOverlay();
    syncBrowserButtons();
    scheduleServiceStripLayout();
  }

  function createServiceKey(service, index) {
    return "service-" + String(index) + "-" +
      service.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function currentFrameUrl(frame) {
    if (!frame) {
      return "";
    }

    try {
      return frame.contentWindow && frame.contentWindow.location
        ? frame.contentWindow.location.href || frame.src || ""
        : frame.src || "";
    } catch (error) {
      return frame.aynaynCurrentUrl || frame.src || "";
    }
  }

  function requestServiceFrameLocation(frame) {
    try {
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({
          type: "aynayn-service-frame-location-request"
        }, "*");
      }
    } catch (error) {
      return;
    }
  }

  function requestDirectFrameScroll(service, frame) {
    if (!service || !service.scrollRule || !frame) {
      return;
    }

    const targetUrl = currentFrameUrl(frame) || service.currentUrl || service.url;
    const embeddedFrame =
      String(targetUrl || "").indexOf("data:") === 0 ||
      String(targetUrl || "") === "about:srcdoc" ||
      (
        typeof frame.hasAttribute === "function" &&
        frame.hasAttribute("srcdoc")
      );
    if (!embeddedFrame && !isPersistableFrameUrl(targetUrl)) {
      return;
    }

    try {
      let message = {
        type: "aynayn-embedded-frame-scroll"
      };
      let targetOrigin = "*";

      if (!embeddedFrame) {
        const urlOrigin = new URL(targetUrl).origin;
        const sandbox = typeof frame.getAttribute === "function"
          ? frame.getAttribute("sandbox")
          : null;
        targetOrigin = sandbox !== null &&
          String(sandbox).split(/\s+/).indexOf("allow-same-origin") < 0
          ? "*"
          : urlOrigin;
        message = {
          type: "aynayn-direct-frame-scroll",
          frameOptions: service.frameOptions || {},
          scrollRule: service.scrollRule
        };
      }

      frame.contentWindow.postMessage(message, targetOrigin);
    } catch (error) {
      return;
    }
  }

  function abortActiveDirectFrameProbes() {
    if (providerRequestQueue) {
      providerRequestQueue.close();
      providerRequestQueue = null;
    }
    for (const controller of activeDirectFrameProbeControllers) {
      controller.abort();
    }
    activeDirectFrameProbeControllers.clear();
  }

  function isVerificationChallengeUrl(service, url) {
    const prefixes = service && service.verification && service.verification.challenge
      ? service.verification.challenge.urlPrefixes || []
      : [];
    const candidateUrl = String(url || "");
    return prefixes.some(function (prefix) {
      return prefix && candidateUrl.indexOf(String(prefix)) === 0;
    });
  }

  function showServiceVerification(service, frame, pane, runId, challengeUrl, retry, skip) {
    if (runId !== serviceProbeRunId || service._verificationView) return;
    const allowedOrigins = verificationOrigins(service);
    let safeUrl = service.url;
    try {
      if (allowedOrigins.includes(new URL(challengeUrl).origin)) safeUrl = challengeUrl;
    } catch (error) {
      // Keep the provider's original URL if the reported location is invalid.
    }
    const view = Object.assign({}, service, {
      key: createServiceKey(service, service.probeOrder),
      chipLabel: service.chipLabel + " (verification)",
      currentUrl: safeUrl,
      embedDirect: true,
      frame: frame,
      frameCredentialless: false,
      frameSandbox: service.verification.frameSandbox || service.frameSandbox,
      pane: pane,
      loaded: true,
      scrollRule: null,
      probeStatus: "verification_required"
    });
    const verificationSandbox = serviceFrameSandbox(view);
    const shouldReloadForVerification =
      (typeof frame.getAttribute === "function" && frame.getAttribute("sandbox") !== verificationSandbox) ||
      (typeof frame.hasAttribute === "function" && frame.hasAttribute("credentialless"));
    frame.setAttribute("sandbox", verificationSandbox);
    frame.removeAttribute("credentialless");
    service._verificationView = view;
    const bar = document.createElement("div");
    bar.className = "provider-verification";
    bar.setAttribute("role", "status");
    const label = document.createElement("span");
    label.textContent = "Complete verification below to continue.";
    bar.appendChild(label);
    for (const action of [
      ["Retry lookup", retry],
      ["Open verification in browser", async function () {
        try {
          await openServiceInBrowserTab(Object.assign({}, view, {
            url: safeUrl, currentUrl: safeUrl, sourceUrl: safeUrl, request: null
          }), safeUrl, { createTab: AynAyn.createTab, document: document });
        } catch (error) {
          setStatus("Unable to open the verification page.");
        }
      }],
      ["Skip for this lookup", function () {
        if (service._requestQueue) service._requestQueue.skip(service.verification.group);
        skip();
      }]
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action[0];
      button.addEventListener("click", action[1]);
      bar.appendChild(button);
    }
    pane.insertBefore(bar, frame);
    view.verificationBar = bar;
    appendResolvedService(view);
    pane.classList.add("has-verification");
    if (shouldReloadForVerification && runId === serviceProbeRunId) {
      frame.src = safeUrl;
    }
    finishLookupProgress(lookupProgressRunId);
  }

  function endServiceVerification(service) {
    const view = service._verificationView;
    if (!view) return;
    service._verificationView = null;
    if (view.verificationBar) view.verificationBar.remove();
    if (view.button) view.button.remove();
    if (view.pane) view.pane.classList.remove("has-verification");
    const index = services.indexOf(view);
    if (index >= 0) services.splice(index, 1);
    if (selectedService === view) selectedService = null;
  }

  function directFrameProbeWaitMs(rule) {
    const waitMs = Number(rule && rule.waitMs);
    return isFinite(waitMs) && waitMs >= 0 ? waitMs : EMBED_FETCH_TIMEOUT_MS;
  }

  function probeDirectFrameUrl(service, url, presenceRule, runId, signal, accessHooks) {
    url = normalizeServiceNavigationUrl(service, url);
    return new Promise(function (resolve) {
      let targetOrigin;
      try {
        targetOrigin = new URL(url).origin;
      } catch (error) {
        resolve({ status: "probe_failed" });
        return;
      }

      const pane = document.createElement("div");
      const frame = document.createElement("iframe");
      let requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++directFrameProbeSequence);
      let settled = false;
      let presenceRequested = false;
      let bridgeReadyReceived = false;
      let requestedDocumentUrl = url;
      let timeoutId = 0;
      let challenged = false;
      let resolvedUrl = url;
      const origins = service.verification ? verificationOrigins(service) : [targetOrigin];
      // Desktop application UIs need a live viewport while their rendered probe loads.
      const requiresLayout = Boolean(service.probe && service.probe.requiresLayout);
      const probeLeft = requiresLayout ? "0" : "-10000px";
      const probeWidth = requiresLayout
        ? String(Math.max(320, document.documentElement.clientWidth || 800)) + "px" : "1px";
      const probeHeight = requiresLayout
        ? String(Math.max(320, document.documentElement.clientHeight || 600)) + "px" : "1px";

      pane.className = "direct-frame-probe-pane";
      pane.setAttribute("aria-hidden", "true");
      pane.style.position = "fixed";
      pane.style.left = probeLeft;
      pane.style.top = "0";
      pane.style.width = probeWidth;
      pane.style.height = probeHeight;
      pane.style.opacity = "0";
      pane.style.pointerEvents = "none";

      frame.className = "direct-frame-probe";
      frame.setAttribute("aria-hidden", "true");
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.tabIndex = -1;
      frame.style.position = "fixed";
      frame.style.left = probeLeft;
      frame.style.top = "0";
      frame.style.width = probeWidth;
      frame.style.height = probeHeight;
      frame.style.opacity = "0";
      frame.style.pointerEvents = "none";

      const sandbox = serviceFrameSandbox(service);
      frame.setAttribute("sandbox", sandbox);

      function finish(status) {
        if (settled) {
          return;
        }

        settled = true;
        window.removeEventListener("message", handleMessage);
        frame.removeEventListener("load", handleLoad);
        if (signal) {
          signal.removeEventListener("abort", handleAbort);
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        const retainFrame = status === "found";
        if (service._verificationView) endServiceVerification(service);
        if (!retainFrame) {
          pane.remove();
        }
        resolve({
          frame: retainFrame ? frame : null,
          pane: retainFrame ? pane : null,
          url: resolvedUrl,
          status: status
        });
      }

      function handleAbort() {
        finish("probe_cancelled");
      }

      function requireVerification(challengeUrl) {
        challenged = true;
        clearTimeout(timeoutId);
        if (accessHooks) accessHooks.pause();
        showServiceVerification(service, frame, pane, runId, challengeUrl,
          function () {
            if (settled || runId !== serviceProbeRunId) return;
            frame.src = service._verificationUrl ? service.url : url;
          }, function () {
            if (accessHooks) accessHooks.skip();
            else finish("probe_failed");
          });
      }

      function requestPresence() {
        if (settled || presenceRequested) {
          return;
        }
        if (runId !== serviceProbeRunId) {
          finish("probe_failed");
          return;
        }

        presenceRequested = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (!challenged) {
          timeoutId = setTimeout(function () {
            finish(bridgeReadyReceived && presenceRule.notFoundOnTimeout ? "not_found" : "probe_failed");
          }, directFrameProbeWaitMs(presenceRule) + DIRECT_FRAME_PROBE_GRACE_MS);
        }

        try {
          for (const origin of origins) frame.contentWindow.postMessage({
            frameOptions: service.frameOptions || {},
            presenceRule: presenceRule,
            verificationRule: service.verification && service.verification.challenge,
            requestId: requestId,
            type: "aynayn-direct-frame-presence"
          }, origin);
        } catch (error) {
          finish("probe_failed");
        }
      }

      function handleMessage(event) {
        const message = event.data;
        if (
          event.source !== frame.contentWindow ||
          !origins.includes(event.origin) ||
          !message
        ) {
          return;
        }

        if (![
          "aynayn-direct-frame-ready", "aynayn-service-frame-location",
          "aynayn-direct-frame-presence-result", "aynayn-google-ai-overview-unavailable"
        ].includes(message.type)) return;
        if (message.type === "aynayn-google-ai-overview-unavailable" && message.reason !== "language") return;
        if (
          message.type === "aynayn-direct-frame-presence-result" && (
            message.requestId !== requestId ||
            !["found", "not_found", "probe_failed", "verification_required", "verification_cleared"].includes(message.status)
          )
        ) return;

        const reportedUrl = String(message.url || url);
        const cleanUrl = normalizeServiceNavigationUrl(service, reportedUrl);
        if (cleanUrl !== reportedUrl) {
          resolvedUrl = cleanUrl;
          applyServiceFrameUrlCleanup(service, frame, reportedUrl);
        }
        if (
          message.type === "aynayn-google-ai-overview-unavailable" ||
          (message.type === "aynayn-direct-frame-presence-result" && message.status === "not_found")
        ) {
          if (
            service._urlParameterRemoved && !service._urlParameterRedirectRetried &&
            retryServiceFrameWithoutUrlParameters(service, frame, cleanUrl)
          ) {
            presenceRequested = false;
            bridgeReadyReceived = false;
            requestedDocumentUrl = cleanUrl;
            requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++directFrameProbeSequence);
            if (timeoutId) clearTimeout(timeoutId);
            timeoutId = setTimeout(function () { finish("probe_failed"); }, directFrameProbeWaitMs(presenceRule));
            return;
          }
          if (message.type === "aynayn-google-ai-overview-unavailable") return;
        }
        if (message.type === "aynayn-service-frame-location") return;

        if (message.type === "aynayn-direct-frame-ready") {
          if (isVerificationChallengeUrl(service, message.url)) {
            requireVerification(message.url);
            return;
          }
          bridgeReadyReceived = true;
          const readyUrl = cleanUrl;
          if (readyUrl !== requestedDocumentUrl) {
            requestedDocumentUrl = readyUrl;
            if (presenceRequested) {
              presenceRequested = false;
              requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++directFrameProbeSequence);
            }
          }
          requestPresence();
          return;
        }

        if (
          message.type !== "aynayn-direct-frame-presence-result" ||
          message.requestId !== requestId ||
          !["found", "not_found", "probe_failed", "verification_required", "verification_cleared"].includes(message.status)
        ) {
          return;
        }

        if (message.status === "verification_required") {
          if (!service.verification) return;
          requireVerification(message.url);
          return;
        }
        if (message.status === "verification_cleared") {
          if (!challenged) return;
          challenged = false;
          if (accessHooks) accessHooks.resume();
          presenceRequested = false;
          requestPresence();
          return;
        }
        try {
          if (origins.includes(new URL(message.url).origin)) resolvedUrl = cleanUrl;
        } catch (error) { /* Keep the requested URL. */ }
        finish(message.status);
      }

      function handleLoad() {
        if (challenged) presenceRequested = false;
        requestPresence();
      }

      if (signal && signal.aborted) {
        finish("probe_cancelled");
        return;
      }
      if (signal) {
        signal.addEventListener("abort", handleAbort, { once: true });
      }

      window.addEventListener("message", handleMessage);
      frame.addEventListener("load", handleLoad);
      timeoutId = setTimeout(function () {
        finish("probe_failed");
      }, directFrameProbeWaitMs(presenceRule));
      frame.src = url;
      pane.appendChild(frame);
      (requiresLayout ? document.body : (dictPaneStack || document.body)).appendChild(pane);
      if (service._verificationUrl) requireVerification(service._verificationUrl);
    });
  }

  function discardRetainedDirectFrameProbe(result) {
    if (result && result.probePane) {
      result.probePane.remove();
      result.probePane = null;
      result.probeFrame = null;
      return;
    }
    if (result && result.probeFrame) {
      result.probeFrame.remove();
      result.probeFrame = null;
    }
  }

  async function runBoundedDirectFrameQueries(queries, concurrency, controller, probeQuery) {
    const workerCount = Math.min(concurrency, queries.length);
    let nextQueryIndex = 0;
    let hadResponse = false;
    let foundResult = null;

    async function worker() {
      while (!controller.signal.aborted) {
        const queryIndex = nextQueryIndex;
        nextQueryIndex += 1;
        if (queryIndex >= queries.length) {
          return;
        }

        const query = queries[queryIndex];
        const result = await probeQuery(query);

        if (result.status === "found") {
          foundResult = result;
          controller.abort();
          return;
        }

        if (result.status === "not_found") {
          hadResponse = true;
        }
      }
    }

    await Promise.all(
      Array.from({ length: workerCount }, function () {
        return worker();
      })
    );

    return foundResult || { status: hadResponse ? "not_found" : "probe_failed" };
  }

  async function runPrioritizedDirectFrameQueries(queries, concurrency, controller, probeQuery) {
    if (!queries.length) {
      return { status: "probe_failed" };
    }

    const primaryResult = await runBoundedDirectFrameQueries(
      queries.slice(0, 1),
      1,
      controller,
      probeQuery
    );
    if (primaryResult.status === "found" || controller.signal.aborted || queries.length === 1) {
      return primaryResult;
    }

    const fallbackResult = await runBoundedDirectFrameQueries(
      queries.slice(1),
      concurrency,
      controller,
      probeQuery
    );
    if (fallbackResult.status === "found") {
      return fallbackResult;
    }

    return {
      status: primaryResult.status === "not_found" || fallbackResult.status === "not_found"
        ? "not_found"
        : "probe_failed"
    };
  }

  async function probeDirectFrameService(service, runId) {
    const probe = service.probe || {};
    const configuredTimeoutMs = Number(probe.timeoutMs);
    const serviceTimeoutMs = isFinite(configuredTimeoutMs) && configuredTimeoutMs > 0
      ? configuredTimeoutMs : DIRECT_FRAME_SERVICE_TIMEOUT_MS;
    const queries = probe.queries || [service.note];
    const controller = new AbortController();
    let deadlineReached = false;

    activeDirectFrameProbeControllers.add(controller);
    let deadlineId = 0;
    const accessHooks = {
      skip: function () { controller.abort(); },
      pause: function () {
        clearTimeout(deadlineId);
        if (service._requestQueue) service._requestQueue.pause(service.verification.group);
      },
      resume: function () {
        clearTimeout(deadlineId);
        deadlineId = setTimeout(function () {
          deadlineReached = true;
          controller.abort();
        }, serviceTimeoutMs);
      }
    };
    accessHooks.resume();

    try {
      async function probeQueries(requestFactory) {
        return runPrioritizedDirectFrameQueries(
          queries,
          service.verification || probe.sequentialQueries ? 1 : DIRECT_FRAME_QUERY_CONCURRENCY,
          controller,
          async function (query) {
            try {
              const request = requestFactory(query);
              const url = probe.displayUrlFactory
                ? probe.displayUrlFactory(query, request, "")
                : request.url;
              const probeResult = await probeDirectFrameUrl(
                service,
                url,
                probe.presenceRule || {},
                runId,
                controller.signal,
                accessHooks
              );
              const status = probeResult.status;

              return status === "found"
                ? {
                    probeFrame: probeResult.frame,
                    probePane: probeResult.pane,
                    query: query,
                    sourceUrl: url,
                    status: "found",
                    title: service.title,
                    url: probeResult.url || url
                  }
                : { status: status };
            } catch (error) {
              return { status: "probe_failed" };
            }
          }
        );
      }

      let result = await probeQueries(probe.requestFactory);
      if (
        result.status === "not_found" &&
        typeof probe.notFoundFallbackRequestFactory === "function"
      ) {
        result = await probeQueries(probe.notFoundFallbackRequestFactory);
      }

      if (result.status === "found" && !deadlineReached && runId === serviceProbeRunId) {
        return result;
      }
      discardRetainedDirectFrameProbe(result);
      if (deadlineReached || runId !== serviceProbeRunId) {
        return { status: "probe_failed" };
      }
      return result;
    } finally {
      clearTimeout(deadlineId);
      controller.abort();
      activeDirectFrameProbeControllers.delete(controller);
      if (service._requestQueue && service.verification) {
        service._requestQueue.resume(service.verification.group);
      }
    }
  }

  function isUsableFrameUrl(url) {
    const normalized = String(url || "").trim();
    return Boolean(normalized) && normalized !== "about:blank";
  }

  function isPersistableFrameUrl(url) {
    const normalized = String(url || "").trim();
    if (!normalized || normalized === "about:blank") {
      return false;
    }

    return normalized.indexOf("data:") !== 0 && normalized.indexOf("about:srcdoc") !== 0;
  }

  function restoreServiceBackUrl(service, frame) {
    const backUrl = String(service && service.backUrl || "").trim();
    if (!backUrl || !frame) {
      return false;
    }

    service.currentUrl = backUrl;
    service.loaded = false;
    frame.remove();
    service.frame = null;
    const replacementFrame = ensureServiceFrame(service);
    replacementFrame.src = backUrl;
    setActiveServiceChrome();
    return true;
  }

  function discardServiceFrame(service) {
    if (!service || !service.frame) {
      return;
    }

    const frame = service.frame;
    service.frame = null;
    service.loaded = false;
    if (typeof frame.remove === "function") {
      frame.remove();
    } else if (frame.parentNode && typeof frame.parentNode.removeChild === "function") {
      frame.parentNode.removeChild(frame);
    }
  }

  function findServiceByKey(key) {
    return services.find(function (service) {
      return service.key === key;
    }) || null;
  }

  function ensureServicePane(service) {
    const pane = service.pane || document.createElement("div");
    pane.className = "dict-browser-pane" +
      (service.probeStatus === "verification_required" ? " has-verification" : "");
    pane.dataset.serviceKey = service.key;
    pane.hidden = true;
    pane.setAttribute("aria-hidden", "true");
    pane.style.position = "";
    pane.style.left = "";
    pane.style.top = "";
    pane.style.width = "";
    pane.style.height = "";
    pane.style.opacity = "";
    pane.style.display = "none";
    pane.style.visibility = "hidden";
    pane.style.pointerEvents = "none";
    if (pane.parentNode !== dictPaneStack) {
      if (pane.isConnected && typeof dictPaneStack.moveBefore === "function") {
        // Preserve the loaded iframe when adopting a probe staged outside the hidden stack.
        dictPaneStack.moveBefore(pane, null);
      } else {
        dictPaneStack.appendChild(pane);
      }
    }
    service.pane = pane;
    return pane;
  }

  function serviceFrameSandbox(service) {
    if (service?.cdslArticleHtml) return "";
    if (service && typeof service.frameSandbox === "string" && service.frameSandbox.trim()) {
      return service.frameSandbox;
    }

    const url = String(service && (service.currentUrl || service.url) || "");
    if (url.indexOf("data:") === 0) {
      return LOCAL_DOCUMENT_FRAME_SANDBOX;
    }

    return DEFAULT_SERVICE_FRAME_SANDBOX;
  }

  function ensureServiceFrame(service, options) {
    const pane = ensureServicePane(service);
    const frame = service.frame || document.createElement("iframe");
    if (!frame.name) {
      frame.name = "aynayn-service-frame-" + String(Date.now()) + "-" + String(++directFrameProbeSequence);
    }

    frame.className = "dict-browser-frame";
    frame.title = service.title;
    frame.removeAttribute("aria-hidden");
    frame.removeAttribute("tabindex");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.position = "";
    frame.style.left = "";
    frame.style.top = "";
    frame.style.opacity = "";
    frame.style.pointerEvents = "";
    const sandbox = serviceFrameSandbox(service);
    frame.setAttribute("sandbox", sandbox);
    if (service.frameCredentialless) {
      frame.setAttribute("credentialless", "");
    } else {
      frame.removeAttribute("credentialless");
    }

    if (!frame.aynaynServiceLoadBound) {
      frame.addEventListener("load", function () {
        if (service.frame !== frame) {
          return;
        }
        const loadedUrl = service.cdslArticleHtml && frame.hasAttribute("srcdoc")
          ? "about:srcdoc" : currentFrameUrl(frame);
        if (!isUsableFrameUrl(loadedUrl)) {
          return;
        }
        service.loaded = true;
        service.loading = false;
        if (!service.frameBridgeReady) {
          service.renderedReady = true;
        }
        syncBrowserLoadingOverlay();
        if (isPersistableFrameUrl(loadedUrl)) {
          service.currentUrl = loadedUrl;
        }
        if (!service.cdslArticleHtml) {
          requestServiceFrameLocation(frame);
          requestDirectFrameScroll(service, frame);
        }

        if (selectedService && selectedService.key === service.key) {
          clearBrowserStatusTimer();
          setStatus(embeddedReadyStatus());
          syncBrowserButtons();
        }
      });
      frame.addEventListener("error", function () {
        if (service.frame !== frame) {
          return;
        }
        service.loaded = true;
        service.loading = false;
        service.renderedReady = true;
        syncBrowserLoadingOverlay();
        if (selectedService && selectedService.key === service.key) {
          setStatus("Unable to load " + service.title + ".");
        }
      });
      frame.aynaynServiceLoadBound = true;
    }

    if (frame.parentNode !== pane) {
      pane.appendChild(frame);
    }

    service.frame = frame;
    applyZoomToFrame(service, frame);
    if (service.loaded && !service.cdslArticleHtml) {
      requestServiceFrameLocation(frame);
      requestDirectFrameScroll(service, frame);
    }
    return frame;
  }

  function serviceDisplayRequest(service, nextUrl) {
    if (
      service &&
      service.probe &&
      typeof service.probe.requestFactory === "function"
    ) {
      return service.probe.requestFactory(
        service.resolvedQuery || service.note || ""
      );
    }

    if (service && service.request && service.request.url) {
      return service.request;
    }

    return { method: "GET", url: nextUrl };
  }

  function submitFormEncodedPostToFrame(request, frame) {
    const form = document.createElement("form");
    const targetName = frame.name || "aynayn-service-frame-" + String(Date.now()) + "-" + String(++directFrameProbeSequence);
    frame.name = targetName;
    form.action = request.url;
    form.enctype = "application/x-www-form-urlencoded";
    form.method = "post";
    form.target = targetName;
    form.hidden = true;

    const fields = new URLSearchParams(String(request.body || ""));
    for (const [name, value] of fields) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }

    document.body.appendChild(form);
    try {
      form.submit();
    } finally {
      form.remove();
    }
  }

  async function loadServiceFrame(service, frame, options) {
    const forceReload = Boolean(options && options.forceReload);
    if (service.cdslArticleHtml) {
      if (!forceReload && service.loaded) return;
      service.loading = true;
      service.renderedReady = false;
      syncBrowserLoadingOverlay();
      mountCdslArticle(frame, service.cdslArticleHtml);
      return;
    }

    const nextUrl = service.frameOptions && service.frameOptions.removeUrlParameters
      ? normalizeServiceNavigationUrl(service, service.currentUrl || service.url)
      : service.currentUrl || service.url;
    const activeUrl = service.loaded && !forceReload
      ? currentFrameUrl(frame)
      : "";

    if (!forceReload && isUsableFrameUrl(activeUrl)) {
      return;
    }

    service.loading = true;
    service.renderedReady = false;
    service.frameBridgeReady = false;
    service.frameLoadingUrl = String(nextUrl).split("#")[0];
    syncBrowserLoadingOverlay();
    frame.removeAttribute("srcdoc");
    const request = serviceDisplayRequest(service, nextUrl);
    const method = String(request && request.method || "GET").toUpperCase();
    const contentType = String(request && request.contentType || "").toLowerCase();
    if (
      method === "POST" &&
      contentType.indexOf("application/x-www-form-urlencoded") === 0
    ) {
      submitFormEncodedPostToFrame(request, frame);
      return;
    }

    frame.src = nextUrl;
  }

  function setActiveServiceChrome() {
    for (const service of services) {
      const active = Boolean(selectedService && service.key === selectedService.key);

      if (service.button) {
        service.button.classList.toggle("is-active", active);
        service.button.setAttribute("aria-selected", active ? "true" : "false");
      }
      if (service.pane) {
        if (service.pane.parentNode !== dictPaneStack) {
          if (service.pane.isConnected && typeof dictPaneStack.moveBefore === "function") {
            dictPaneStack.moveBefore(service.pane, null);
          } else {
            dictPaneStack.appendChild(service.pane);
          }
        }
        service.pane.hidden = !active;
        service.pane.setAttribute("aria-hidden", active ? "false" : "true");
        service.pane.classList.toggle("is-active", active);
        service.pane.style.display = active ? "block" : "none";
        service.pane.style.visibility = active ? "visible" : "hidden";
        service.pane.style.pointerEvents = active ? "auto" : "none";
        service.pane.style.zIndex = active ? "2" : "1";
      }
    }

    toggleHidden(previewEmpty, Boolean(selectedService));
    toggleHidden(dictPaneStack, !selectedService);
    syncBrowserLoadingOverlay();
  }

  function openService(service, options) {
    if (!service) {
      return;
    }

    if (options && options.forceReload) {
      if (!options.googleAiUnavailableRetry) {
        clearGoogleAiUnavailableRetry(service);
        service.googleAiUnavailableAttempts = 0;
      }
      discardServiceFrame(service);
    }
    selectedService = service;
    clearBrowserStatusTimer();
    const frame = ensureServiceFrame(service, options);
    setActiveServiceChrome();
    if (service.loaded) {
      requestDirectFrameScroll(service, frame);
    }
    applyBrowserZoom();
    syncBrowserButtons();
    setStatus(service.loaded ? embeddedReadyStatus() : "Loading " + service.title + ".");
    loadServiceFrame(service, frame, options).catch(function () {
      if (service.cdslArticleHtml) {
        service.loading = false;
        service.renderedReady = true;
        syncBrowserLoadingOverlay();
        setStatus("Unable to display " + service.title + ".");
        return;
      }
      frame.src = service.currentUrl || service.url;
    });
  }

  function openServiceByKey(key, options) {
    openService(findServiceByKey(key), options);
  }

  function handleServiceStripActivation(target) {
    const button = target && target.closest ? target.closest(".service-chip") : null;
    if (!button || !serviceStrip.contains(button)) {
      return false;
    }

    const serviceKey = button.dataset.serviceKey;
    if (!serviceKey) {
      return false;
    }

    openServiceByKey(serviceKey);
    return true;
  }

  function appendResolvedService(service) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "service-chip";
    button.textContent = service.chipLabel;
    button.dataset.serviceKey = service.key;
    button.title = service.groupTitle + ": " + service.title;
    button.setAttribute("aria-selected", "false");
    button.addEventListener("click", function (event) {
      event.preventDefault();
      openService(service);
    });

    service.button = button;
    const insertionIndex = services.findIndex(function (existingService) {
      return existingService.probeOrder > service.probeOrder;
    });
    if (insertionIndex < 0) {
      services.push(service);
    } else {
      services.splice(insertionIndex, 0, service);
    }
    serviceStrip.appendChild(button);
    scheduleServiceStripLayout();

    if (!selectedService) {
      openService(service);
      return;
    }

    setActiveServiceChrome();
    syncBrowserButtons();
  }

  function updateProbeProgress(total, completed) {
    if (selectedService) {
      return;
    }

    if (completed < total) {
      previewEmpty.textContent =
        "Checking classic sources using the old result logic (" +
        String(completed) + "/" + String(total) + ").";
      setStatus("Checking enabled online sources using the legacy result checks...");
      return;
    }

    if (!services.length) {
      previewEmpty.textContent = "No enabled online sources reported results for this lookup.";
      setStatus(lookupReadyStatus() + " No enabled online sources reported results for this lookup.");
      return;
    }

    setStatus(lookupReadyStatus());
  }

  function isProbeFailureStatus(status) {
    return status === "not_found" || status === "probe_failed" || status === "probe_cancelled";
  }

  function waitForProviderRetry(service, resolution, runId) {
    return new Promise(function (resolve) {
      const controller = new AbortController();
      activeDirectFrameProbeControllers.add(controller);
      const queue = service._requestQueue;
      const group = service.verification.group;
      if (queue) queue.pause(group);
      const notice = document.createElement("div");
      notice.className = "provider-rate-limit";
      notice.setAttribute("role", "status");
      const label = document.createElement("span");
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Retry lookup";
      const skip = document.createElement("button");
      skip.type = "button";
      skip.textContent = "Skip for this lookup";
      const header = String(resolution.retryAfter || "");
      const seconds = /^\d+$/.test(header) ? Number(header) : NaN;
      const parsedDate = Date.parse(header);
      const until = Number.isFinite(seconds) ? Date.now() + seconds * 1000
        : Number.isFinite(parsedDate) ? parsedDate : Date.now() + 60000;
      function refresh() {
        const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        retry.disabled = remaining > 0;
        label.textContent = (service.verification.label || service.groupTitle) +
          " is limiting requests. " + (remaining ? "Retry available in " + remaining + "s. " : "You can retry or skip. ");
      }
      const timer = setInterval(refresh, 1000);
      function finish(shouldRetry) {
        clearInterval(timer);
        notice.remove();
        activeDirectFrameProbeControllers.delete(controller);
        if (queue) queue.resume(group);
        resolve(shouldRetry && runId === serviceProbeRunId);
      }
      retry.addEventListener("click", function () { if (!retry.disabled) finish(true); });
      skip.addEventListener("click", function () { if (queue) queue.skip(group); finish(false); });
      controller.signal.addEventListener("abort", function () { finish(false); }, { once: true });
      notice.append(label, retry, skip);
      // The strip is rebuilt during layout, so keep this notice beside it.
      serviceStrip.parentNode.insertBefore(notice, serviceStrip.nextSibling);
      refresh();
      finishLookupProgress(lookupProgressRunId);
    });
  }

  async function resolveServiceCandidate(candidate, runId) {
    if (
      candidate.notFoundFallbackService && candidate.notFoundFallbackService.googleAiMode &&
      candidate._aiModeInputs && candidate._aiModeInputs.has(candidate.note)
    ) {
      candidate = Object.assign({}, notFoundFallbackServiceFor(candidate), {
        probeOrder: candidate.probeOrder,
        _requestQueue: candidate._requestQueue,
        _aiModeInputs: candidate._aiModeInputs
      });
    }
    let activeCandidate = candidate;
    let resolution;

    try {
      resolution = candidate.probe && candidate.probe.type === "direct-frame"
        ? await probeDirectFrameService(candidate, runId)
        : await AynAynProviders.resolveService(candidate);
    } catch (error) {
      resolution = {
        query: candidate.note || "",
        status: "probe_failed",
        url: candidate.url
      };
    }

    while (candidate.verification && isAccessStatus(resolution.status) && runId === serviceProbeRunId) {
      if (resolution.status === "rate_limited") {
        if (!await waitForProviderRetry(candidate, resolution, runId)) {
          resolution = { status: "probe_failed", url: candidate.url };
          break;
        }
        try {
          resolution = await AynAynProviders.resolveService(candidate);
        } catch (error) {
          resolution = { status: "probe_failed", url: candidate.url };
        }
      } else {
        let challengeUrl = candidate.url;
        try {
          if (verificationOrigins(candidate).includes(new URL(resolution.url).origin)) challengeUrl = resolution.url;
        } catch (error) { /* Use the original provider URL. */ }
        activeCandidate = Object.assign({}, candidate, {
          embedDirect: true,
          _verificationUrl: challengeUrl,
          frameSandbox: candidate.verification.frameSandbox || candidate.frameSandbox,
          probe: {
            type: "direct-frame",
            requiresLayout: candidate.probe && candidate.probe.requiresLayout,
            timeoutMs: candidate.probe && candidate.probe.timeoutMs,
            queries: [candidate.note || ""],
            requestFactory: function () { return { url: challengeUrl }; },
            presenceRule: candidate.verification.presenceRule || candidate.probe.presenceRule
          }
        });
        resolution = await probeDirectFrameService(activeCandidate, runId);
        break;
      }
    }

    if (resolution.status === "not_found" && runId === serviceProbeRunId) {
      const fallbackService = notFoundFallbackServiceFor(candidate);
      if (fallbackService) {
        if (fallbackService.googleAiMode && candidate._aiModeInputs) {
          candidate._aiModeInputs.add(candidate.note);
        }
        activeCandidate = Object.assign({}, fallbackService, {
          probeOrder: candidate.probeOrder,
          _requestQueue: candidate._requestQueue,
          _aiModeInputs: candidate._aiModeInputs
        });
        try {
          const fallback = await resolveServiceCandidate(activeCandidate, runId);
          activeCandidate = fallback.candidate;
          resolution = fallback.resolution;
        } catch (error) {
          resolution = {
            query: fallbackService.note || "",
            status: "probe_failed",
            url: fallbackService.url
          };
        }
      }
    }

    return {
      candidate: activeCandidate,
      resolution: resolution
    };
  }

  function flushResolvedServices(probeEntries, probeState) {
    for (let index = 0; index < probeEntries.length; index += 1) {
      const service = probeEntries[index];
      if (typeof service === "undefined" || probeState.flushed[index]) {
        continue;
      }

      probeState.flushed[index] = true;

      if (service && !isProbeFailureStatus(service.probeStatus)) {
        appendResolvedService(service);
      }
    }

    updateProbeProgress(probeState.total, probeState.completed);
  }

  function isDictionarySource(service) {
    return service.dictionaryOnly || service.title.startsWith("Glosbe(") ||
      service.probe?.type === "wikipedia-langlink";
  }

  async function probeServices(candidates, runId, onDictionaryMiss) {
    const probeEntries = new Array(candidates.length);
    const probeState = {
      completed: 0,
      flushed: new Array(candidates.length).fill(false),
      total: candidates.length
    };
    const queue = createProviderRequestQueue(SERVICE_PROBE_CONCURRENCY);
    const aiModeInputs = new Set();
    providerRequestQueue = queue;
    let remainingDictionaries = onDictionaryMiss ? candidates.filter(isDictionarySource).length : 0;
    if (onDictionaryMiss && remainingDictionaries === 0) {
      onDictionaryMiss();
      onDictionaryMiss = null;
    }
    const candidateIndexes = candidates.map(function (_, index) {
      return index;
    }).sort(function (leftIndex, rightIndex) {
      const leftIsDirectFrame = candidates[leftIndex].probe && candidates[leftIndex].probe.type === "direct-frame";
      const rightIsDirectFrame = candidates[rightIndex].probe && candidates[rightIndex].probe.type === "direct-frame";
      // Check default translations before the additional forced-source requests.
      const leftIsAutomaticTranslation = candidates[leftIndex].translationSourceCode === "auto";
      const rightIsAutomaticTranslation = candidates[rightIndex].translationSourceCode === "auto";
      return Number(leftIsDirectFrame) - Number(rightIsDirectFrame) ||
        Number(rightIsAutomaticTranslation) - Number(leftIsAutomaticTranslation);
    });
    await Promise.all(candidateIndexes.map(function (candidateIndex) {
      const original = candidates[candidateIndex];
      return queue.run(original.verification && original.verification.group, async function () {
        if (runId !== serviceProbeRunId) return;
        let candidate = Object.assign({}, original, {
          probeOrder: candidateIndex, _requestQueue: queue, _aiModeInputs: aiModeInputs
        });
        const resolvedCandidate = await resolveServiceCandidate(candidate, runId);
        candidate = resolvedCandidate.candidate;
        const resolution = resolvedCandidate.resolution;

        if (runId !== serviceProbeRunId) {
          discardRetainedDirectFrameProbe(resolution);
          return;
        }

        if (onDictionaryMiss && isDictionarySource(original)) {
          remainingDictionaries -= 1;
          if (isDictionarySource(candidate) && (!resolution.status || resolution.status === "found")) {
            onDictionaryMiss = null;
          } else if (remainingDictionaries === 0) {
            onDictionaryMiss();
            onDictionaryMiss = null;
          }
        }

        if (isProbeFailureStatus(resolution.status)) {
          probeEntries[candidateIndex] = {
            key: createServiceKey(candidate, candidateIndex),
            probeStatus: resolution.status
          };
        } else {
          probeEntries[candidateIndex] = Object.assign({}, candidate, {
            button: null,
            currentUrl: resolution.url || candidate.url,
            cdslArticleHtml: resolution.cdslArticleHtml,
            cdslScanUrl: resolution.cdslScanUrl,
            frame: resolution.probeFrame || null,
            key: createServiceKey(candidate, candidateIndex),
            loaded: Boolean(resolution.probeFrame),
            pane: resolution.probePane || null,
            probeOrder: candidateIndex,
            probeStatus: resolution.status || "found",
            resolvedQuery: resolution.query || candidate.note || "",
            sourceUrl: resolution.sourceUrl || candidate.sourceUrl || candidate.url
          });
        }

        probeState.completed += 1;
        flushResolvedServices(probeEntries, probeState);
        if (!selectedService && services.length) openService(services[0]);
      });
    }));

    if (runId !== serviceProbeRunId) {
      return;
    }

    probeState.completed = probeState.total;
    updateProbeProgress(probeState.total, probeState.completed);

    if (!selectedService) {
      toggleHidden(previewEmpty, false);
      toggleHidden(dictPaneStack, true);
    }

    syncBrowserButtons();
  }

  function renderServiceStrip(candidates, onDictionaryMiss) {
    const runId = serviceProbeRunId + 1;
    serviceProbeRunId = runId;
    abortActiveDirectFrameProbes();
    for (const service of services) {
      clearGoogleAiUnavailableRetry(service);
    }
    services = [];
    selectedService = null;
    clearBrowserStatusTimer();
    serviceStrip.innerHTML = "";
    dictPaneStack.innerHTML = "";
    toggleHidden(previewEmpty, false);
    toggleHidden(dictPaneStack, true);
    scheduleServiceStripLayout();
    syncBrowserLoadingOverlay();

    if (!candidates.length) {
      previewEmpty.textContent = "No online services are enabled for this lookup.";
      syncBrowserButtons();
      setStatus(lookupReadyStatus());
      onDictionaryMiss?.();
      return Promise.resolve();
    }

    previewEmpty.textContent = "Checking classic sources using the old result logic...";
    syncBrowserButtons();
    setStatus("Checking enabled online sources using the legacy result checks...");
    return probeServices(candidates, runId, onDictionaryMiss);
  }

  function clearLookupView(message) {
    clearSandhiSuggestions();
    activeLookup = null;
    translitPaneLookup = null;
    clearActivePartState();
    activeSourceDescription = "";
    activeLookupPreservesTranslitPane = false;
    contextLanguageInfo = null;
    updateWindowTitle("");
    if (notes) {
      notes.innerHTML = "";
    }
    toggleHidden(notes, true);
    if (variantList) {
      variantList.innerHTML = "";
    }
    toggleHidden(variantsPanel, true);
    setResultContent("");
    resetBrowserPane(message);
    renderHistory("");
    setStatus(message || "");
  }

  function renderModel(model, sourceDescription, options) {
    const preserveTranslitPane = Boolean(
      options && options.preserveTranslitPane && translitPaneLookup
    );
    contextLanguageInfo =
      model.contextLanguageInfo || model.languageInfo || null;
    activeLookup = model;
    activeSourceDescription = sourceDescription || "";
    activeLookupPreservesTranslitPane = preserveTranslitPane;
    updateWindowTitle(model.input);
    renderNotes(model, activeSourceDescription);
    renderVariants(model);
    if (!preserveTranslitPane) {
      clearActivePartState();
      translitPaneLookup = model;
      setResultContent(prepareTransliteratedContent(model));
    }
    renderHistory(model.input);

    const onDictionaryMiss = model.sanskritSandhiInput && !options?.preserveSandhiSuggestions
      ? () => showSandhiSuggestions(model, options?.lookupProgressRunId).catch(() => null)
      : null;
    const sourceChecks = renderServiceStrip(flattenServices(model), onDictionaryMiss).catch(function () {
      previewEmpty.textContent = "Unable to check the enabled online sources right now.";
      toggleHidden(previewEmpty, false);
      toggleHidden(dictPaneStack, true);
      setStatus(lookupReadyStatus() + " Some online sources could not be checked.");
    });
    sourceChecks.then(function () {
      finishLookupProgress(options && options.lookupProgressRunId);
    });
  }

  function sourceDescriptionFor(lookup, fallback) {
    if (lookup && lookup.source && lookup.source.title) {
      return "From " + lookup.source.title;
    }
    return fallback || "";
  }

  async function applyLookupRecord(lookup, fallbackDescription, options) {
    const progressRunId = beginLookupProgress();
    if (!options?.preserveSandhiSuggestions) clearSandhiSuggestions();
    let progressIsManagedBySourceChecks = false;
    try {
      const normalized = AynAyn.normalizeText(lookup && lookup.text);
      if (!normalized) {
        clearLookupView("Select text in a page to begin, or use the search popup when nothing is selected.");
        return;
      }

      const inheritedContextLanguageInfo =
        options && options.contextLanguageInfo ? options.contextLanguageInfo : null;
      const wordContext = options && options.wordContext || lookup && lookup.wordContext;
      const model =
        await AynAynProviders.buildModelWithLanguageDetection(
          normalized,
          preferences,
          inheritedContextLanguageInfo,
          wordContext
        );
      if (normalizeTranslitDisplayMode(preferences?.translitDisplayMode) !== "original") {
        await Promise.all([
          prepareJapaneseTransliteration(model.input, preferences),
          prepareHindiTransliteration(model.input, preferences)
        ]);
      }
      if (progressRunId !== lookupProgressRunId) {
        return;
      }
      const sourceDescription = sourceDescriptionFor(lookup, fallbackDescription);
      renderModel(
        model,
        sourceDescription,
        Object.assign({}, options || {}, { lookupProgressRunId: progressRunId })
      );
      progressIsManagedBySourceChecks = true;

      if (!options || options.remember !== false) {
        await rememberHistory(model, sourceDescription);
      }
    } finally {
      if (!progressIsManagedBySourceChecks) {
        finishLookupProgress(progressRunId);
      }
    }
  }

  async function saveAndApplyLookup(text, sourceDescription, options) {
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return;
    }

    const lookupStamp = new Date().toISOString();
    currentLookupStamp = lookupStamp;
    const lookup = await AynAyn.saveLookup({
      text: normalized,
      source: null,
      wordContext: options && options.wordContext,
      updatedAt: lookupStamp
    });
    currentLookupStamp = lookup.updatedAt || lookupStamp;
    await applyLookupRecord(lookup, sourceDescription, options);
  }

  async function closeCurrentView() {
    try {
      const tabs = await AynAyn.queryTabs({ active: true, currentWindow: true });
      if (tabs && tabs.length && typeof tabs[0].id !== "undefined") {
        await AynAyn.removeTab(tabs[0].id);
        return;
      }
    } catch (error) {
      // Fall back to window.close().
    }

    window.close();
  }

  function refreshPreferencesAndHistory() {
    return Promise.all([
      AynAyn.loadPreferences(),
      AynAyn.loadLookupHistory()
    ]).then(function (results) {
      const previousPreferences = preferences;
      preferences = results[0];
      applyTranslitFontSize();
      if (translitDisplayModeChanged(previousPreferences, preferences)) {
        refreshTranslitPaneForDisplayMode();
      }
      historyEntries = results[1];
      renderHistory(activeLookup ? activeLookup.input : "");
    });
  }

  function isChromiumExtensionPage() {
    return Boolean(window.location && window.location.protocol === "chrome-extension:");
  }

  async function lockChromiumResultWindowZoom() {
    if (!isChromiumExtensionPage()) {
      return;
    }
    try {
      const currentTab = await AynAyn.rawApi.tabs.getCurrent();
      if (!currentTab || !Number.isInteger(currentTab.id)) {
        return;
      }
      await AynAyn.rawApi.tabs.setZoomSettings(currentTab.id, { mode: "disabled" });
    } catch (error) {
      return;
    }
  }

  function preventChromiumZoomGesture(event) {
    if (event.ctrlKey && event.cancelable) {
      event.preventDefault();
    }
  }

  function lockChromiumZoomGesturesInFrame(frame) {
    if (!frame || frame.aynaynZoomGestureLockBound) {
      return;
    }

    function lockSameOriginFrame() {
      try {
        if (frame.contentWindow) {
          frame.contentWindow.addEventListener("wheel", preventChromiumZoomGesture, {
            capture: true,
            passive: false
          });
        }
      } catch (error) {
        return;
      }
    }

    frame.addEventListener("load", lockSameOriginFrame);
    frame.aynaynZoomGestureLockBound = true;
    lockSameOriginFrame();
  }

  function lockChromiumResultWindowZoomGestures() {
    if (!isChromiumExtensionPage()) {
      return;
    }

    window.addEventListener("wheel", preventChromiumZoomGesture, {
      capture: true,
      passive: false
    });
    for (const frame of document.querySelectorAll("iframe")) {
      lockChromiumZoomGesturesInFrame(frame);
    }
  }

  async function initialize() {
    let resultWindowAllowed = false;
    try {
      resultWindowAllowed = await AynAyn.isResultWindowAllowedForSession();
    } catch (error) {
      resultWindowAllowed = false;
    }

    if (!resultWindowAllowed) {
      await closeCurrentView();
      return;
    }

    await lockChromiumResultWindowZoom();
    lockChromiumResultWindowZoomGestures();

    preferences = await AynAyn.loadPreferences();
    historyEntries = await AynAyn.loadLookupHistory();

    bindTabs();
    bindManualLookup({
      document: document,
      normalizeText: AynAyn.normalizeText,
      onLookup: async function (text) {
        activateTab("main", "lookup-panel");
        await saveAndApplyLookup(text, "Manually entered text");
      }
    });
    bindPaneSplitter();
    renderHistory("");
    resetBrowserPane("Run a lookup to populate the source strip and browser pane.");
    toggleHidden(notes, true);
    toggleHidden(variantsPanel, true);
    syncBrowserButtons();
    applyTranslitFontSize();

    resultFrame.addEventListener("load", function () {
      setResultContent(pendingResultMarkup);
      scheduleServiceStripLayout();
    });

    window.addEventListener("message", handleEmbeddedServiceMessage);
    window.addEventListener("message", handleServiceFrameLocationMessage);
    window.addEventListener("message", handleServiceFrameLoadingMessage);
    window.addEventListener("message", handleEmbeddedSelectionMessage);

    closeWindowButton.addEventListener("click", function () {
      closeCurrentView();
    });

    openSelectedServiceButton.addEventListener("click", function () {
      if (selectedService) {
        openServiceInBrowserTab(
          selectedService,
          currentFrameUrl(selectedService.frame),
          {
            createTab: selectedService.cdslArticleHtml ? AynAyn.createTabInNormalWindow : AynAyn.createTab,
            document: document
          }
        );
      }
    });

    reloadSelectedPreviewButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      clearBrowserStatusTimer();
      setStatus("Reloading " + selectedService.title + ".");
      openService(selectedService, { forceReload: true });
    });

    browserBackButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      const frame = selectedService.frame || ensureServiceFrame(selectedService);

      if (restoreServiceBackUrl(selectedService, frame)) {
        setStatus("Returned to " + selectedService.title + ".");
        return;
      }

      setActiveServiceChrome();
      frame.contentWindow.postMessage({
        type: "aynayn-service-frame-back"
      }, "*");
      setStatus("Trying to navigate back in " + selectedService.title + ".");
    });

    zoomInButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      selectedService.browserZoom = Math.min(
        MAX_BROWSER_ZOOM,
        serviceBrowserZoom(selectedService) + BROWSER_ZOOM_STEP
      );
      applyBrowserZoom();
      setStatus("Browser zoom: " + String(Math.round(selectedService.browserZoom * 100)) + "%.");
    });

    zoomOutButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      selectedService.browserZoom = Math.max(
        MIN_BROWSER_ZOOM,
        serviceBrowserZoom(selectedService) - BROWSER_ZOOM_STEP
      );
      applyBrowserZoom();
      setStatus("Browser zoom: " + String(Math.round(selectedService.browserZoom * 100)) + "%.");
    });

    if (translitZoomInButton) {
      translitZoomInButton.addEventListener("click", function () {
        updateTranslitFontSize(TRANSLIT_FONT_SIZE_STEP);
      });
    }

    if (translitZoomOutButton) {
      translitZoomOutButton.addEventListener("click", function () {
        updateTranslitFontSize(-TRANSLIT_FONT_SIZE_STEP);
      });
    }

    historySelect.addEventListener("change", function () {
      const option = historySelect.selectedOptions[0];
      if (!option || !option.value) {
        return;
      }

      const entry = historyEntries.find(item => item.text === option.value);
      saveAndApplyLookup(option.value, option.dataset.sourceDescription || "History", {
        wordContext: entry && entry.wordContext
      }).catch(function () {
        return null;
      });
    });

    window.addEventListener("focus", function () {
      refreshPreferencesAndHistory().catch(function () {
        return null;
      });
    });

    window.addEventListener("resize", function () {
      scheduleServiceStripLayout();
    });

    window.addEventListener("load", function () {
      scheduleServiceStripLayout();
    });

    if (typeof ResizeObserver !== "undefined" && tabCaptionsBox) {
      const captionsResizeObserver = new ResizeObserver(function () {
        scheduleServiceStripLayout();
      });
      captionsResizeObserver.observe(tabCaptionsBox);
      if (lookupPanel) {
        captionsResizeObserver.observe(lookupPanel);
      }
      if (resultLayoutRoot) {
        captionsResizeObserver.observe(resultLayoutRoot);
      }
      if (translitPane) {
        captionsResizeObserver.observe(translitPane);
      }
      if (dictVBox) {
        captionsResizeObserver.observe(dictVBox);
      }
      if (dictBrowserShell) {
        captionsResizeObserver.observe(dictBrowserShell);
      }
      if (resultWindowShell) {
        captionsResizeObserver.observe(resultWindowShell);
      }
    }

    window.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (event.defaultPrevented) {
          return;
        }
        event.preventDefault();
        closeCurrentView();
      }
    });

    AynAyn.rawApi.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName === "sync" && changes.preferences) {
        const previousPreferences = Object.assign(
          AynAyn.cloneDefaults(),
          changes.preferences.oldValue || {}
        );
        const nextPreferences = Object.assign(
          AynAyn.cloneDefaults(),
          changes.preferences.newValue || {}
        );
        const displayModeChanged = translitDisplayModeChanged(
          previousPreferences,
          nextPreferences
        );
        preferences = nextPreferences;
        applyTranslitFontSize();
        if (displayModeChanged) {
          refreshTranslitPaneForDisplayMode();
        }
        if (
          preferencesRequireLookupRefresh(previousPreferences, nextPreferences) &&
          activeLookup &&
          activeLookup.input
        ) {
          applyLookupRecord(
            { text: activeLookup.input, source: null },
            activeSourceDescription,
            {
              remember: false,
              preserveTranslitPane: activeLookupPreservesTranslitPane,
              contextLanguageInfo: contextLanguageInfo,
              wordContext: activeLookup.wordContext
            }
          ).catch(function () {
            return null;
          });
        }
        return;
      }

      if (areaName !== "local") {
        return;
      }

      if (changes.lookupHistory && changes.lookupHistory.newValue) {
        historyEntries = changes.lookupHistory.newValue;
        renderHistory(activeLookup ? activeLookup.input : "");
      }

      if (!changes.currentLookup || !changes.currentLookup.newValue) {
        return;
      }

      if (changes.currentLookup.newValue.updatedAt === currentLookupStamp) {
        return;
      }

      activateTab("main", "lookup-panel");
      currentLookupStamp = changes.currentLookup.newValue.updatedAt || "";
      applyLookupRecord(changes.currentLookup.newValue, "", { remember: true }).catch(function () {
        return null;
      });
    });

    const lookup = await AynAyn.loadLookup();
    if (lookup && lookup.text) {
      currentLookupStamp = lookup.updatedAt || "";
      await applyLookupRecord(lookup, "Last captured lookup");
      return;
    }

    clearLookupView("Select text in a page to begin, or use the search popup when nothing is selected.");
  }

  initialize();
})();
