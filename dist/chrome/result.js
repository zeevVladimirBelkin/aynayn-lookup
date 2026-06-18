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
  const SERVICE_PROBE_CONCURRENCY = 4;
  const EMBED_FETCH_TIMEOUT_MS = 7000;
  const DEFAULT_SERVICE_FRAME_SANDBOX = "allow-forms allow-scripts";

  const resultFrame = document.getElementById("result-frame");
  const lookupPanel = document.getElementById("lookup-panel");
  const resultWindowShell = document.querySelector(".result-window-shell");
  const resultFooter = document.querySelector(".result-footer");
  const showOptionsTabButton = document.getElementById("show-options-tab");
  const optionsFrame = document.getElementById("options-frame");
  const closeWindowButton = document.getElementById("close-window");
  const lookupStatus = document.getElementById("lookup-status");
  const historySelect = document.getElementById("history-select");
  const notes = document.getElementById("notes");
  const serviceStrip = document.getElementById("service-strip");
  const tabCaptionsBox = document.getElementById("tabCaptionsBox");
  const dictVBox = document.getElementById("dict-vbox");
  const dictHBox = document.getElementById("dictHBox");
  const translitPane = document.querySelector(".translit-pane");
  const resultLayoutRoot = lookupPanel ? lookupPanel.querySelector(".result-layout") : null;
  const previewEmpty = document.getElementById("preview-empty");
  const dictPaneStack = document.getElementById("dict-pane-stack");
  const dictBrowserShell = document.querySelector(".dict-browser-shell");
  const openSelectedServiceButton = document.getElementById("open-selected-service");
  const reloadSelectedPreviewButton = document.getElementById("reload-selected-preview");
  const browserBackButton = document.getElementById("browser-back");
  const zoomInButton = document.getElementById("zoom-in");
  const zoomOutButton = document.getElementById("zoom-out");
  const variantsPanel = document.getElementById("variants-panel");
  const variantList = document.getElementById("variant-list");

  let preferences = null;
  let historyEntries = [];
  let services = [];
  let selectedService = null;
  let activeLookup = null;
  let activeSourceDescription = "";
  let currentLookupStamp = "";
  let browserZoom = DEFAULT_BROWSER_ZOOM;
  let pendingResultMarkup = "";
  let browserStatusTimer = 0;
  let serviceProbeRunId = 0;
  let serviceStripLayoutFrame = 0;
  let serviceStripLayoutTimers = [];
  let popupResizeFrame = 0;
  let popupResizeTimers = [];
  let lastPopupOuterHeight = 0;

  function setStatus(message) {
    if (!lookupStatus) {
      return;
    }
    lookupStatus.textContent = message || "";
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

  function handleOptionsAcceptedMessage(event) {
    if (!optionsFrame || event.source !== optionsFrame.contentWindow) {
      return;
    }

    if (!event.data || event.data.type !== "aynayn-options-accepted") {
      return;
    }

    activateTab("main", "lookup-panel");
    scheduleServiceStripLayout();
    schedulePopupResize();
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

  function clearActivePartState() {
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

    const container = getResultContainer();
    if (!container) {
      return;
    }

    const activeNode = container.querySelector("[data-part-id=\"" + String(partId) + "\"]");
    if (activeNode) {
      activeNode.classList.add("is-active");
    }
  }

  function attachPartHandlers() {
    const container = getResultContainer();
    if (!container || !activeLookup) {
      return;
    }

    for (const node of container.querySelectorAll(".translit-word")) {
      const partId = Number(node.getAttribute("data-part-id"));
      const part = activeLookup.parts.find(function (candidate) {
        return candidate.id === partId;
      });

      if (!part) {
        continue;
      }

      node.addEventListener("click", function () {
        markActivePart(partId);
        saveAndApplyLookup(part.src, "Derived from word breakdown").catch(function () {
          return null;
        });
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
    attachPartHandlers();
  }

  function prepareTransliteratedContent(model) {
    const clickableWords = model.parts.filter(function (part) {
      return part.isword;
    }).length > 1;

    let markup = "<div id=\"directedResult\" class=\"translit-result\"";
    if (model.direction === "rtl") {
      markup += " dir=\"rtl\" align=\"right\" lang=\"he\"";
    }
    markup += ">";

    for (const part of model.parts) {
      if (clickableWords && part.isword) {
        markup += "<span class=\"translit-word\" data-part-id=\"" + String(part.id) + "\">" +
          AynAyn.escapeHtml(part.trans) +
          "</span>";
      } else {
        markup += AynAyn.escapeHtml(part.trans);
      }
    }

    markup += "</div>";
    return markup;
  }

  function buildHistoryLabel(entry) {
    const label = AynAyn.normalizeText(entry && entry.label);
    const text = AynAyn.normalizeText(entry && entry.text);
    const script = AynAyn.normalizeText(entry && entry.scriptLabel);
    const visibleLabel = truncateHistoryText(label);
    const visibleText = truncateHistoryText(text);

    if (!label || label === text) {
      return script ? script + " - " + visibleText : visibleText;
    }

    return script ? visibleLabel + " - " + script : visibleLabel;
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
      option.title = AynAyn.normalizeText(entry && entry.label) || AynAyn.normalizeText(entry && entry.text);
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
        label: model.transliteration,
        scriptLabel: model.scriptLabel,
        sourceDescription: sourceDescription || "",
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

  function codeFromTitle(title) {
    const match = title && title.match(/\(([^)]+)\)/);
    if (!match) {
      return "";
    }
    return LANGUAGE_ABBREVIATIONS[match[1]] || match[1].slice(0, 2);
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
    if (title === "Ask.com") {
      return "Ask";
    }
    if (title.indexOf("Yandex Search") === 0) {
      return "Yandex";
    }

    if (title.indexOf("Google ") === 0 && title.indexOf(">") > 0) {
      const pieces = title.slice("Google ".length).split(">");
      if (pieces.length === 2) {
        const source = (LANGUAGE_ABBREVIATIONS[pieces[0]] || pieces[0].slice(0, 2)).toLowerCase();
        const target = (LANGUAGE_ABBREVIATIONS[pieces[1]] || pieces[1].slice(0, 2)).toLowerCase();
        return "GTr(" + source + ">" + target + ")";
      }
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
    if (!activeLookup) {
      return false;
    }

    return activeLookup.parts.filter(function (part) {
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

  function syncBrowserButtons() {
    const hasService = Boolean(selectedService);
    openSelectedServiceButton.disabled = !hasService;
    reloadSelectedPreviewButton.disabled = !hasService;
    zoomInButton.disabled = !hasService;
    zoomOutButton.disabled = !hasService;
    browserBackButton.disabled = !hasService;
  }

  function syncServiceStripLayout() {
    if (!serviceStrip || !tabCaptionsBox) {
      return;
    }

    const measuredElements = [translitPane, resultFrame, dictVBox, dictHBox, tabCaptionsBox, serviceStrip];
    for (const element of measuredElements) {
      if (!element) {
        continue;
      }
      element.style.width = "";
      element.style.maxWidth = "";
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
    schedulePopupResize();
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

  async function resizePopupToContent() {
    if (!resultWindowShell || !AynAyn.getCurrentWindow || !AynAyn.sendMessage) {
      return;
    }

    if (!isLookupPanelActive()) {
      return;
    }

    let currentWindowInfo;
    try {
      currentWindowInfo = await AynAyn.getCurrentWindow({});
    } catch (error) {
      return;
    }

    if (!currentWindowInfo || (currentWindowInfo.type && currentWindowInfo.type !== "popup")) {
      return;
    }

    const chromeHeight = Math.max(0, window.outerHeight - window.innerHeight);
    const shellRect = resultWindowShell.getBoundingClientRect
      ? resultWindowShell.getBoundingClientRect()
      : { top: 0, bottom: resultWindowShell.offsetHeight || 0 };
    const footerRect = resultFooter && resultFooter.getBoundingClientRect
      ? resultFooter.getBoundingClientRect()
      : shellRect;
    const targetInnerHeight = Math.max(0, Math.ceil(footerRect.bottom - shellRect.top));
    const targetOuterHeight = Math.max(320, targetInnerHeight + chromeHeight);

    if (!targetOuterHeight) {
      return;
    }

    if (Math.abs(targetOuterHeight - window.outerHeight) <= 1) {
      lastPopupOuterHeight = targetOuterHeight;
      return;
    }

    try {
      const resizeResult = await AynAyn.sendMessage({
        type: "aynayn-resize-popup",
        height: targetOuterHeight,
        windowId: currentWindowInfo.id
      });

      if (resizeResult && resizeResult.ok) {
        lastPopupOuterHeight = targetOuterHeight;
        return;
      }
    } catch (error) {
      // Fall through to direct resize below.
    }

    try {
      window.resizeTo(window.outerWidth, targetOuterHeight);
      lastPopupOuterHeight = targetOuterHeight;
    } catch (fallbackError) {
      return;
    }
  }

  function schedulePopupResize() {
    if (!resultWindowShell) {
      return;
    }

    if (popupResizeFrame) {
      cancelAnimationFrame(popupResizeFrame);
    }

    while (popupResizeTimers.length) {
      clearTimeout(popupResizeTimers.pop());
    }

    popupResizeFrame = requestAnimationFrame(function () {
      popupResizeFrame = 0;
      resizePopupToContent();
    });

    for (const delay of [40, 140, 320]) {
      popupResizeTimers.push(setTimeout(resizePopupToContent, delay));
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
      requestAnimationFrame(syncServiceStripLayout);
    });

    for (const delay of [40, 120, 260, 520]) {
      serviceStripLayoutTimers.push(setTimeout(syncServiceStripLayout, delay));
    }
  }

  function applyZoomToFrame(frame) {
    frame.style.width = "100%";
    frame.style.height = "100%";

    if ("zoom" in frame.style) {
      frame.style.zoom = browserZoom.toFixed(2);
      frame.style.transform = "";
      frame.style.transformOrigin = "";
      return;
    }

    frame.style.zoom = "";
    frame.style.transform = browserZoom === 1 ? "" : "scale(" + browserZoom.toFixed(2) + ")";
    frame.style.transformOrigin = browserZoom === 1 ? "" : "top left";
  }

  function applyBrowserZoom() {
    for (const service of services) {
      if (service.frame) {
        applyZoomToFrame(service.frame);
      }
    }
  }

  function resetBrowserPane(message) {
    serviceProbeRunId += 1;
    services = [];
    selectedService = null;
    browserZoom = DEFAULT_BROWSER_ZOOM;
    clearBrowserStatusTimer();
    serviceStrip.innerHTML = "";
    dictPaneStack.innerHTML = "";
    toggleHidden(previewEmpty, false);
    toggleHidden(dictPaneStack, true);
    previewEmpty.textContent = message || "Run a lookup to populate the classic source strip and browser pane.";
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
      return frame.src || "";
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

  function getActiveServiceUrl(service) {
    if (!service) {
      return "";
    }

    if (service.frame) {
      const currentUrl = currentFrameUrl(service.frame);
      if (isPersistableFrameUrl(currentUrl)) {
        service.currentUrl = currentUrl;
        return service.currentUrl;
      }
    }

    return isPersistableFrameUrl(service.currentUrl)
      ? service.currentUrl
      : service.sourceUrl || service.url;
  }

  function findServiceByKey(key) {
    return services.find(function (service) {
      return service.key === key;
    }) || null;
  }

  function ensureServicePane(service) {
    if (service.pane) {
      return service.pane;
    }

    const pane = document.createElement("div");
    pane.className = "dict-browser-pane";
    pane.dataset.serviceKey = service.key;
    pane.hidden = true;
    pane.setAttribute("aria-hidden", "true");
    pane.style.display = "none";
    pane.style.visibility = "hidden";
    pane.style.pointerEvents = "none";
    dictPaneStack.appendChild(pane);
    service.pane = pane;
    return pane;
  }

  function ensureServiceFrame(service, options) {
    const pane = ensureServicePane(service);

    if (!service.frame) {
      const frame = document.createElement("iframe");
      frame.className = "dict-browser-frame";
      frame.title = service.title;
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.setAttribute("sandbox", service.frameSandbox || DEFAULT_SERVICE_FRAME_SANDBOX);
      frame.addEventListener("load", function () {
        service.loaded = true;
        const loadedUrl = currentFrameUrl(frame);
        if (isPersistableFrameUrl(loadedUrl)) {
          service.currentUrl = loadedUrl;
        }

        if (selectedService && selectedService.key === service.key) {
          clearBrowserStatusTimer();
          setStatus(embeddedReadyStatus());
          syncBrowserButtons();
        }
      });

      pane.appendChild(frame);
      service.frame = frame;
      applyZoomToFrame(frame);
      return frame;
    }

    applyZoomToFrame(service.frame);
    return service.frame;
  }

  function buildEmbeddedFrameUrl(html, baseUrl, scrollRule) {
    const baseTag = "<base href=\"" + AynAyn.escapeHtml(baseUrl) + "\">";
    const injectedStyle =
      "<style>" +
      "html,body{margin:0;max-width:100%;overflow-x:auto;background:#fff;}" +
      "*,*::before,*::after{box-sizing:border-box;}" +
      "img,svg,video,canvas,iframe,embed,object,table{max-width:100% !important;}" +
      "pre{white-space:pre-wrap;word-break:break-word;}" +
      "</style>";
    const scrollScript = window.AynAynScrollRules.buildScrollRuleScript(scrollRule);
    const htmlText = String(html || "");
    const safeHtmlText = stripEmbeddedScripts(htmlText);
    const headOpenPattern = /<head([^>]*)>/i;
    const withHead = headOpenPattern.test(safeHtmlText)
      ? safeHtmlText.replace(headOpenPattern, "<head$1>" + baseTag + injectedStyle + scrollScript)
      : "<html><head>" + baseTag + injectedStyle + scrollScript + "</head><body>" + safeHtmlText + "</body></html>";

    return "data:text/html;charset=utf-8," + encodeURIComponent(withHead);
  }

  function stripEmbeddedScripts(html) {
    return String(html || "").replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "");
  }

  async function fetchServiceDocument(url) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(function () {
          controller.abort();
        }, EMBED_FETCH_TIMEOUT_MS)
      : 0;

    try {
      const response = await fetch(url, {
        credentials: "omit",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error("Unexpected response status " + String(response.status));
      }

      const contentType = String(response.headers.get("content-type") || "").toLowerCase();
      if (contentType && contentType.indexOf("text/html") < 0 && contentType.indexOf("application/xhtml+xml") < 0) {
        throw new Error("Unsupported response type " + contentType);
      }

      return {
        html: await response.text(),
        url: response.url || url
      };
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  async function loadServiceFrame(service, frame, options) {
    const forceReload = Boolean(options && options.forceReload);
    const nextUrl = service.currentUrl || service.url;
    const activeUrl = service.loaded && !forceReload ? currentFrameUrl(frame) : "";

    if (!forceReload && isUsableFrameUrl(activeUrl)) {
      return;
    }

    if (service.embedDirect || String(nextUrl || "").indexOf("data:") === 0) {
      frame.src = nextUrl;
      return;
    }

    try {
      const embeddedDocument = await fetchServiceDocument(nextUrl);
      service.currentUrl = embeddedDocument.url || nextUrl;
      frame.src = buildEmbeddedFrameUrl(embeddedDocument.html, service.currentUrl, service.scrollRule);
    } catch (error) {
      frame.src = nextUrl;
    }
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
          dictPaneStack.appendChild(service.pane);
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
  }

  function openService(service, options) {
    if (!service) {
      return;
    }

    selectedService = service;
    clearBrowserStatusTimer();
    const frame = ensureServiceFrame(service, options);
    setActiveServiceChrome();
    applyBrowserZoom();
    syncBrowserButtons();
    setStatus("Loading " + service.title + ".");
    loadServiceFrame(service, frame, options).catch(function () {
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
    services.push(service);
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
    return status === "not_found" || status === "probe_failed";
  }

  function flushResolvedServices(probeEntries, probeState) {
    while (
      probeState.nextIndex < probeEntries.length &&
      typeof probeEntries[probeState.nextIndex] !== "undefined"
    ) {
      const service = probeEntries[probeState.nextIndex];
      probeState.nextIndex += 1;

      if (service && !isProbeFailureStatus(service.probeStatus)) {
        appendResolvedService(service);
      }
    }

    updateProbeProgress(probeState.total, probeState.completed);
  }

  async function probeServices(candidates, runId) {
    const probeEntries = new Array(candidates.length);
    const probeState = {
      completed: 0,
      nextIndex: 0,
      total: candidates.length
    };
    const workerCount = Math.min(SERVICE_PROBE_CONCURRENCY, candidates.length);
    let nextCandidateIndex = 0;

    async function worker() {
      while (runId === serviceProbeRunId) {
        const candidateIndex = nextCandidateIndex;
        nextCandidateIndex += 1;

        if (candidateIndex >= candidates.length) {
          return;
        }

        const candidate = candidates[candidateIndex];
        let resolution;

        try {
          resolution = await AynAynProviders.resolveService(candidate);
        } catch (error) {
          resolution = {
            query: candidate.note || "",
            status: "probe_failed",
            url: candidate.url
          };
        }

        if (runId !== serviceProbeRunId) {
          return;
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
            frame: null,
            key: createServiceKey(candidate, candidateIndex),
            loaded: false,
            pane: null,
            probeStatus: resolution.status || "found",
            resolvedQuery: resolution.query || candidate.note || "",
            sourceUrl: resolution.sourceUrl || candidate.sourceUrl || candidate.url
          });
        }

        probeState.completed += 1;
        flushResolvedServices(probeEntries, probeState);
      }
    }

    await Promise.all(
      Array.from({ length: workerCount }, function () {
        return worker();
      })
    );

    if (runId !== serviceProbeRunId) {
      return;
    }

    if (!selectedService) {
      toggleHidden(previewEmpty, false);
      toggleHidden(dictPaneStack, true);
    }

    syncBrowserButtons();
  }

  function renderServiceStrip(candidates) {
    const runId = serviceProbeRunId + 1;
    serviceProbeRunId = runId;
    services = [];
    selectedService = null;
    browserZoom = DEFAULT_BROWSER_ZOOM;
    clearBrowserStatusTimer();
    serviceStrip.innerHTML = "";
    dictPaneStack.innerHTML = "";
    toggleHidden(previewEmpty, false);
    toggleHidden(dictPaneStack, true);
    scheduleServiceStripLayout();

    if (!candidates.length) {
      previewEmpty.textContent = "No online services are enabled for this lookup.";
      syncBrowserButtons();
      setStatus(lookupReadyStatus());
      return Promise.resolve();
    }

    previewEmpty.textContent = "Checking classic sources using the old result logic...";
    syncBrowserButtons();
    setStatus("Checking enabled online sources using the legacy result checks...");
    return probeServices(candidates, runId);
  }

  function clearLookupView(message) {
    activeLookup = null;
    activeSourceDescription = "";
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
    schedulePopupResize();
  }

  function renderModel(model, sourceDescription) {
    activeLookup = model;
    activeSourceDescription = sourceDescription || "";
    updateWindowTitle(model.input);
    renderNotes(model, activeSourceDescription);
    renderVariants(model);
    setResultContent(prepareTransliteratedContent(model));
    renderHistory(model.input);

    renderServiceStrip(flattenServices(model)).catch(function () {
      previewEmpty.textContent = "Unable to check the enabled online sources right now.";
      toggleHidden(previewEmpty, false);
      toggleHidden(dictPaneStack, true);
      setStatus(lookupReadyStatus() + " Some online sources could not be checked.");
      schedulePopupResize();
    });
    schedulePopupResize();
  }

  function sourceDescriptionFor(lookup, fallback) {
    if (lookup && lookup.source && lookup.source.title) {
      return "From " + lookup.source.title;
    }
    return fallback || "";
  }

  async function applyLookupRecord(lookup, fallbackDescription, options) {
    const normalized = AynAyn.normalizeText(lookup && lookup.text);
    if (!normalized) {
      clearLookupView("Select text in a page to begin, or use the search popup when nothing is selected.");
      return;
    }

    const model = AynAynProviders.buildModel(normalized, preferences);
    const sourceDescription = sourceDescriptionFor(lookup, fallbackDescription);
    renderModel(model, sourceDescription);

    if (!options || options.remember !== false) {
      await rememberHistory(model, sourceDescription);
    }
  }

  async function saveAndApplyLookup(text, sourceDescription) {
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return;
    }

    const lookup = await AynAyn.saveLookup({
      text: normalized,
      source: null
    });
    currentLookupStamp = lookup.updatedAt || "";
    await applyLookupRecord(lookup, sourceDescription);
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
      preferences = results[0];
      historyEntries = results[1];
      renderHistory(activeLookup ? activeLookup.input : "");
    });
  }

  async function initialize() {
    if (window.AynAynScrollRules && window.AynAynScrollRules.loadLegacyUtilsSource) {
      await window.AynAynScrollRules.loadLegacyUtilsSource();
    }

    preferences = await AynAyn.loadPreferences();
    historyEntries = await AynAyn.loadLookupHistory();

    bindTabs();
    renderHistory("");
    resetBrowserPane("Run a lookup to populate the classic source strip and browser pane.");
    toggleHidden(notes, true);
    toggleHidden(variantsPanel, true);
    syncBrowserButtons();

    resultFrame.addEventListener("load", function () {
      setResultContent(pendingResultMarkup);
      scheduleServiceStripLayout();
      schedulePopupResize();
    });

    showOptionsTabButton.addEventListener("click", function () {
      activateTab("main", "options-panel");
    });

    window.addEventListener("message", handleOptionsAcceptedMessage);

    closeWindowButton.addEventListener("click", function () {
      closeCurrentView();
    });

    openSelectedServiceButton.addEventListener("click", function () {
      if (selectedService) {
        AynAyn.createTab({ url: getActiveServiceUrl(selectedService) });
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

      const frame = ensureServiceFrame(selectedService);

      try {
        frame.contentWindow.history.back();
        setStatus("Trying to navigate back in " + selectedService.title + ".");
      } catch (error) {
        setStatus("This source cannot go back from the embedded view.");
      }
    });

    zoomInButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      browserZoom = Math.min(MAX_BROWSER_ZOOM, browserZoom + BROWSER_ZOOM_STEP);
      applyBrowserZoom();
      setStatus("Browser zoom: " + String(Math.round(browserZoom * 100)) + "%.");
    });

    zoomOutButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      browserZoom = Math.max(MIN_BROWSER_ZOOM, browserZoom - BROWSER_ZOOM_STEP);
      applyBrowserZoom();
      setStatus("Browser zoom: " + String(Math.round(browserZoom * 100)) + "%.");
    });

    historySelect.addEventListener("change", function () {
      const option = historySelect.selectedOptions[0];
      if (!option || !option.value) {
        return;
      }

      saveAndApplyLookup(option.value, option.dataset.sourceDescription || "History").catch(function () {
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
      schedulePopupResize();
    });

    window.addEventListener("load", function () {
      scheduleServiceStripLayout();
      schedulePopupResize();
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
        event.preventDefault();
        closeCurrentView();
      }
    });

    AynAyn.rawApi.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName === "sync" && changes.preferences) {
        preferences = Object.assign(AynAyn.cloneDefaults(), changes.preferences.newValue || {});
        if (activeLookup && activeLookup.input) {
          applyLookupRecord(
            { text: activeLookup.input, source: null },
            activeSourceDescription,
            { remember: false }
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
