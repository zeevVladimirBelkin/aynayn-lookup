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

  const resultFrame = document.getElementById("result-frame");
  const showOptionsTabButton = document.getElementById("show-options-tab");
  const closeWindowButton = document.getElementById("close-window");
  const lookupStatus = document.getElementById("lookup-status");
  const historySelect = document.getElementById("history-select");
  const notes = document.getElementById("notes");
  const serviceStrip = document.getElementById("service-strip");
  const previewEmpty = document.getElementById("preview-empty");
  const dictBrowser = document.getElementById("dict-browser");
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
  let browserHistory = [];
  let browserHistoryIndex = -1;
  let pendingResultMarkup = "";
  let browserStatusTimer = 0;

  function setStatus(message) {
    lookupStatus.textContent = message || "";
  }

  function toggleHidden(element, hidden) {
    if (!element) {
      return;
    }
    element.classList.toggle("hidden", Boolean(hidden));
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

    if (!label || label === text) {
      return script ? script + " - " + text : text;
    }

    return script ? label + " - " + script : label;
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
      option.dataset.sourceDescription = entry.sourceDescription || "";
      option.selected = entry.text === normalizedSelectedText;
      historySelect.appendChild(option);
    }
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
    const note = document.createElement("p");
    note.className = "note-pill";
    note.textContent = text;
    notes.appendChild(note);
  }

  function renderNotes(model, sourceDescription) {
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
    if (title === "Google Books") {
      return "Google Books";
    }
    if (title === "WolframAlpha") {
      return "Wolfram";
    }
    if (title === "Yandex Search") {
      return "Yandex";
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
      return "W.y(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikipedia (") === 0) {
      return "Wiki(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikisource (") === 0) {
      return "WikiSrc(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikiquote (") === 0) {
      return "WikiQt(" + codeFromTitle(title) + ")";
    }
    if (title.indexOf("Wikivoyage (") === 0) {
      return "WikiVoy(" + codeFromTitle(title) + ")";
    }

    return title;
  }

  function flattenServices(model) {
    const flattened = [];

    for (const group of model.groups) {
      for (const link of group.links) {
        flattened.push({
          groupTitle: group.title,
          title: link.title,
          note: link.note,
          url: link.url,
          chipLabel: shortLabelForService(link)
        });
      }
    }

    return flattened;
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
    browserBackButton.disabled = browserHistoryIndex <= 0;
  }

  function applyBrowserZoom() {
    dictBrowser.style.width = "100%";
    dictBrowser.style.height = "100%";

    if ("zoom" in dictBrowser.style) {
      dictBrowser.style.zoom = browserZoom.toFixed(2);
      dictBrowser.style.transform = "";
      dictBrowser.style.transformOrigin = "";
      return;
    }

    dictBrowser.style.zoom = "";
    dictBrowser.style.transform = browserZoom === 1 ? "" : "scale(" + browserZoom.toFixed(2) + ")";
    dictBrowser.style.transformOrigin = browserZoom === 1 ? "" : "top left";
  }

  function resetBrowserPane(message) {
    selectedService = null;
    browserHistory = [];
    browserHistoryIndex = -1;
    browserZoom = DEFAULT_BROWSER_ZOOM;
    clearBrowserStatusTimer();
    dictBrowser.src = "about:blank";
    serviceStrip.innerHTML = "";
    toggleHidden(previewEmpty, false);
    toggleHidden(dictBrowser, true);
    previewEmpty.textContent = message || "Run a lookup to populate the classic source strip and browser pane.";
    applyBrowserZoom();
    syncBrowserButtons();
  }

  function setActiveServiceChip() {
    for (const button of serviceStrip.querySelectorAll(".service-chip")) {
      button.classList.toggle("is-active", selectedService && button.dataset.url === selectedService.url);
    }
  }

  function openServiceAtIndex(index, options) {
    const service = services[index];
    if (!service) {
      return;
    }

    selectedService = service;
    setActiveServiceChip();
    clearBrowserStatusTimer();

    if (!options || options.addToHistory !== false) {
      browserHistory = browserHistory.slice(0, browserHistoryIndex + 1);
      browserHistory.push(index);
      browserHistoryIndex = browserHistory.length - 1;
    }

    toggleHidden(previewEmpty, true);
    toggleHidden(dictBrowser, false);
    dictBrowser.src = service.url;
    applyBrowserZoom();
    syncBrowserButtons();

    setStatus("Loading " + service.title + ". If this pane stays blank, use Open.");
    browserStatusTimer = setTimeout(function () {
      if (selectedService && selectedService.url === service.url) {
        setStatus("Modern extensions cannot embed every site. Use Open when a source blocks the in-window browser.");
      }
    }, 1400);
  }

  function renderServiceStrip() {
    serviceStrip.innerHTML = "";

    if (!services.length) {
      resetBrowserPane("No online services are enabled for this lookup.");
      return;
    }

    for (let index = 0; index < services.length; index += 1) {
      const service = services[index];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "service-chip";
      button.textContent = service.chipLabel;
      button.dataset.url = service.url;
      button.title = service.groupTitle + ": " + service.title;
      button.addEventListener("click", function () {
        openServiceAtIndex(index);
      });
      serviceStrip.appendChild(button);
    }

    openServiceAtIndex(0);
  }

  function clearLookupView(message) {
    activeLookup = null;
    activeSourceDescription = "";
    services = [];
    updateWindowTitle("");
    notes.innerHTML = "";
    toggleHidden(notes, true);
    variantList.innerHTML = "";
    toggleHidden(variantsPanel, true);
    setResultContent("");
    resetBrowserPane(message);
    renderHistory("");
    setStatus(message || "");
  }

  function renderModel(model, sourceDescription) {
    activeLookup = model;
    activeSourceDescription = sourceDescription || "";
    updateWindowTitle(model.input);
    renderNotes(model, activeSourceDescription);
    renderVariants(model);
    setResultContent(prepareTransliteratedContent(model));
    services = flattenServices(model);
    renderHistory(model.input);
    renderServiceStrip();

    if (model.parts.filter(function (part) { return part.isword; }).length > 1) {
      setStatus("Lookup ready. Click a word in the upper pane to rerun the search on that unit.");
      return;
    }

    setStatus("Lookup ready.");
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
    });

    dictBrowser.addEventListener("load", function () {
      if (!selectedService) {
        return;
      }
      clearBrowserStatusTimer();
      setStatus("Embedded source ready. Use Open if the page blocks framing or needs a full browser tab.");
    });

    showOptionsTabButton.addEventListener("click", function () {
      activateTab("main", "options-panel");
    });

    closeWindowButton.addEventListener("click", function () {
      closeCurrentView();
    });

    openSelectedServiceButton.addEventListener("click", function () {
      if (selectedService) {
        AynAyn.createTab({ url: selectedService.url });
      }
    });

    reloadSelectedPreviewButton.addEventListener("click", function () {
      if (!selectedService) {
        return;
      }

      const currentIndex = services.findIndex(function (service) {
        return service.url === selectedService.url;
      });
      openServiceAtIndex(currentIndex, { addToHistory: false });
    });

    browserBackButton.addEventListener("click", function () {
      if (browserHistoryIndex <= 0) {
        return;
      }

      browserHistoryIndex -= 1;
      openServiceAtIndex(browserHistory[browserHistoryIndex], { addToHistory: false });
      syncBrowserButtons();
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
