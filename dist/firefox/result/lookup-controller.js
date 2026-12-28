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
import { resourceCommand, SANDHI_RESOURCE, CHINESE_RESOURCE } from "../resources.js";
import { ResourceRequirement, ResourceDownloadPrompt } from "../resource-download.js";
import { AynAyn } from "../common-module.js";
import * as AynAynProviders from "../providers/providers.js";
import { openServiceInBrowserTab } from "../service-tab-open.js";
import { bindManualLookup } from "../manual-lookup-dialog.js";
import { transliteratePartsForTarget, joinTransliteratedParts } from "../lex/lat/latin.js";
import { prepareCjkTransliteration, prepareCjkSegmentation, resolveCjkLanguage } from "../lex/cjk.js";
import { getChineseDictionaryRevision } from "../lex/zh/chinese.js";
import { prepareHindiTransliteration } from "../lex/hi/hindi.js";
import { tashkeelWord, vowelMark } from "../lex/tashkeel/model.js";
import { MIN_BROWSER_ZOOM, MAX_BROWSER_ZOOM, BROWSER_ZOOM_STEP, TRANSLIT_FONT_SIZE_STEP } from "./constants.js";
import { normalizeTranslitDisplayMode, prepareTransliteratedContent } from "./translit-markup.js";
import { flattenServices } from "./service-labels.js";
import { currentFrameUrl } from "./frame-utils.js";
import { toggleHidden } from "./dom.js";
import { normalizeTranslitFontSize, tashkeelSettingsChanged, translitDisplayModeChanged, preferencesRequireLookupRefresh, arabicReadingChanged } from "./preferences.js";
import { ResultComponent } from "./component.js";
import { TranslitPane } from "./translit-pane.js";
import { SandhiPanel } from "./sandhi-panel.js";
import { sanskritMorphology, expandSanskritComponents } from "../lex/devanagari/devanagari-lookup.js";
import { ServiceBrowser } from "./service-browser.js";
import { ResultLayout } from "./result-layout.js";
import { HistoryTooltip } from "./history-tooltip.js";
import { HistoryTransliterationSearch } from "./history-transliteration.js";
import { watchBlockedProviderLinks } from "./provider-link-fallback.js";

export class LookupController extends ResultComponent {
  constructor({ document = globalThis.document } = {}) {
    super(document);
    const self = this;
    self.resultFrame = self.document.getElementById("result-frame");
    self.lookupPanel = self.document.getElementById("lookup-panel");
    self.lookupProgress = self.document.getElementById("lookup-progress");
    self.lookupProgressSlot = self.document.querySelector(".lookup-progress-slot");
    self.resourceProgress = self.document.getElementById("resource-progress");
    self.resourceProgressTitle = self.resourceProgress?.title || "";
    self.resultWindowShell = self.document.querySelector(".result-window-shell");
    self.lookupStatus = self.document.getElementById("lookup-status");
    self.historyToggle = self.document.getElementById("history-select");
    self.historyCurrent = self.document.getElementById("history-current");
    self.historyCurrentStar = self.document.getElementById("history-current-star");
    self.historyCurrentStarBusy = false;
    self.historyList = self.document.getElementById("history-list");
    self.historyRows = self.document.getElementById("history-rows") || self.historyList;
    self.historySearch = self.document.getElementById("history-search");
    self.historyTransliterations = self.document.getElementById("history-transliterations");
    self.historyTransliterationSearch = new HistoryTransliterationSearch(() => {
      if (!self.disposed && self.historyTransliterations?.checked && self.historySearch?.value) {
        self.renderHistoryRows();
      }
    });
    self.historyTabs = ["all", "starred", "unstarred"].map(filter =>
      [filter, self.document.getElementById("history-" + filter)]);
    self.historyResults = self.document.getElementById("history-results");
    self.historyEmpty = self.document.getElementById("history-empty");
    self.historyError = self.document.getElementById("history-error");
    self.historyDeleteDialog = self.document.getElementById("history-delete-dialog");
    self.historyFilter = "all";
    self.historyMatchedCounts = { all: 0, starred: 0, unstarred: 0 };
    self.historyRefreshRun = 0;
    self.historyCurrentSource = self.document.getElementById("history-current-source");
    self.notes = self.document.getElementById("notes");
    self.notePanel = self.document.getElementById("user-notes-panel");
    self.noteText = self.document.getElementById("user-note-text");
    self.noteToggle = self.document.getElementById("toggle-user-notes");
    self.noteSave = self.document.getElementById("user-note-save");
    self.noteReset = self.document.getElementById("user-note-reset");
    self.noteSplitter = self.document.getElementById("user-notes-splitter");
    self.noteDrafts = new Map();
    self.noteKey = null;
    self.savedNote = "";
    self.tabCaptionsBox = self.document.getElementById("tabCaptionsBox");
    self.dictVBox = self.document.getElementById("dict-vbox");
    self.translitPane = self.document.querySelector(".translit-pane");
    self.resultLayoutRoot = self.lookupPanel ? self.lookupPanel.querySelector(".result-layout") : null;
    self.previewEmpty = self.document.getElementById("preview-empty");
    self.dictPaneStack = self.document.getElementById("dict-pane-stack");
    self.dictBrowserShell = self.document.querySelector(".dict-browser-shell");
    self.openSelectedServiceButton = self.document.getElementById("open-selected-service");
    self.reloadSelectedPreviewButton = self.document.getElementById("reload-selected-preview");
    self.browserBackButton = self.document.getElementById("browser-back");
    self.onlineSourcesToggle = self.document.getElementById("toggle-online-sources");
    self.primaryGoogleAiToggle = self.document.getElementById("toggle-primary-google-ai");
    self.tashkeelToggle = self.document.getElementById("toggle-tashkeel");
    self.cjkLanguageControl = self.document.getElementById("cjk-language-control");
    self.cjkLanguageButtons = ["ja", "zh"].map(language => [language, self.document.getElementById("cjk-language-" + language)]);
    self.cjkSwitchRequest = null;
    self.chineseDisplayRevision = 0;
    self.chineseDictionarySync = false;
    self.zoomInButton = self.document.getElementById("zoom-in");
    self.zoomOutButton = self.document.getElementById("zoom-out");
    self.translitZoomInButton = self.document.getElementById("translit-zoom-in");
    self.translitZoomOutButton = self.document.getElementById("translit-zoom-out");
    self.variantsPanel = self.document.getElementById("variants-panel");
    self.variantList = self.document.getElementById("variant-list");
    self.preferences = null;
    self.toolbarPreferenceSave = Promise.resolve();
    self.historyEntries = [];
    self.activeLookup = null;
    self.activeLookupRecord = null;
    self.pendingLookup = null;
    self.activeSourceDescription = "";
    self.activeLookupPreservesTranslitPane = false;
    self.contextLanguageInfo = null;
    self.currentLookupStamp = "";
    self.lookupProgressRunId = 0;

  }

  mountComponents() {
    const self = this;
    const document = self.document;
    const chineseDownloadPanel = document.getElementById("chinese-dictionary-download");
    self.chineseDownloadPrompt = new ResourceDownloadPrompt({
      document, container: document.getElementById("chinese-dictionary-download-content"),
      resourceName: "Extended Chinese Pinyin and Names Dictionary",
      resourceType: "Chinese dictionary", downloadLabel: "Download the extended Chinese dictionary",
      onVisibility: visible => { if (chineseDownloadPanel) chineseDownloadPanel.hidden = !visible; }
    });
    self.historyTooltip = new HistoryTooltip(document, self.historyList);
    self.translit = new TranslitPane({ document, getPreferences: () => self.preferences,
      onWordLookup: self.lookupTranslitPart,
      onDisplayRefreshed: self.renderSanskritAnalyses });
    self.sandhi = new SandhiPanel({ document, getPreferences: () => self.preferences,
      expand: expandSanskritComponents,
      onWordLookup: self.lookupTranslitPart,
      onSuggestionsReady: self.renderSanskritAnalyses,
      isLookupCurrent: (model, runId) => model === self.activeLookup && runId === self.lookupProgressRunId });
    self.morphology = new SandhiPanel({ document, getPreferences: () => self.preferences,
      panelId: "sanskrit-morphology", label: "Morphology", suggest: sanskritMorphology,
      expand: expandSanskritComponents,
      onWordLookup: self.lookupTranslitPart,
      onSuggestionsReady: self.renderSanskritAnalyses,
      isLookupCurrent: (model, runId) => model === self.activeLookup && runId === self.lookupProgressRunId });
    self.browser = new ServiceBrowser({ document, onStatus: self.setStatus,
      onLayout: () => self.layout?.scheduleServiceStripLayout(),
      onLookupSettled: () => self.finishLookupProgress(self.lookupProgressRunId),
      onStickyChange: (title, keepGoogleAi) => self.saveToolbarPreferences(() => ({
        stickyServiceTitle: title, keepPrimaryGoogleAiSelected: keepGoogleAi
      }), "Unable to save sticky tab."),
      getTranslitModel: () => self.translit.model,
      switchToLocal: self.isHostedResult() ? self.switchToLocalResult : null });
    self.layout = new ResultLayout({ document, getServices: self.browser.getVisibleServices });
    self.resourceProgressTimer = setInterval(() => self.syncResourceProgress(), 1000);
    self.syncResourceProgress();
  }

  syncResourceProgress() {
    const self = this;
    resourceCommand("busy").then(busy => {
      if (self.disposed) return;
      const indicator = self.document.getElementById("resource-progress");
      if (indicator) indicator.hidden = !busy || !self.lookupProgress?.hidden;
    }).catch(() => {});
    void self.resourceAnalysis?.requirement.sync();
    self.syncChineseResource();
    void self.syncChineseDictionary();
  }

  needsChineseResource() {
    const model = this.translit?.model;
    return Boolean(!this.disposed && !this.pendingLookup && !this.cjkSwitchRequest &&
      this.preferences && this.preferences.translitChinese !== false && model &&
      /\p{Script=Han}/u.test(model.input) &&
      (model.cjkLanguage || resolveCjkLanguage(model.input)) === "zh");
  }

  clearChineseResource() {
    this.chineseRequirement?.dispose();
    this.chineseRequirement = null;
    this.chineseDownloadPrompt?.render(null);
  }

  syncChineseResource() {
    if (!this.needsChineseResource()) {
      this.clearChineseResource();
      return;
    }
    if (!this.chineseRequirement) {
      const requirement = new ResourceRequirement({
        id: CHINESE_RESOURCE,
        autoAfterRemoval: false,
        isCurrent: () => this.chineseRequirement === requirement && this.needsChineseResource(),
        onPrompt: (state, download) => this.chineseDownloadPrompt?.render(state, download),
        onChange: () => void this.syncChineseDictionary()
      });
      this.chineseRequirement = requirement;
    }
    void this.chineseRequirement.sync();
  }

  async syncChineseDictionary() {
    const model = this.translit?.model;
    if (this.disposed || this.pendingLookup || this.cjkSwitchRequest ||
        this.chineseDictionarySync || !model) return;
    const source = model.wordContext?.text || model.input;
    const language = model.cjkLanguage || resolveCjkLanguage(source);
    if (language !== "zh" || !/\p{Script=Han}/u.test(source)) return;
    this.chineseDictionarySync = true;
    try {
      // Only check the installed local version, never initiate a download.
      // Preserve an explicit manual choice, but let automatic Han-only text
      // run the lexical classifier as soon as the extended dictionary arrives.
      const preparationPreferences = model.cjkLanguage
        ? { ...this.preferences, cjkLanguage: model.cjkLanguage }
        : this.preferences;
      await prepareCjkSegmentation(source, preparationPreferences);
      if (this.disposed || this.pendingLookup || this.cjkSwitchRequest || this.translit.model !== model) return;
      const revision = getChineseDictionaryRevision();
      if (revision === this.chineseDisplayRevision) return;
      const resolvedLanguage = model.cjkLanguage || resolveCjkLanguage(source);
      // Refresh the local text without re-running online providers, recording
      // a lookup, or changing an automatic CJK choice into a manual one.
      if (this.translit.resegmentCjk(resolvedLanguage, this.preferences, { preserveLanguage: true }))
        this.chineseDisplayRevision = revision;
    } catch {
      // A subsequent check may recover from a temporary storage error.
    } finally {
      this.chineseDictionarySync = false;
    }
  }

  refreshResourceAnalysis(analysis) {
    const self = this;
    const {model,runId,wordContext} = analysis;
    self.morphology.showSandhiSuggestions(model,runId,false,wordContext).catch(() => null);
    analysis.confirmed = self.sandhi.showSandhiSuggestions(model,runId,true,wordContext).catch(() => false);
    if (analysis.dictionaryMiss) analysis.confirmed.then(shown => {
      if (!shown && self.resourceAnalysis === analysis && analysis.key)
        return self.sandhi.showSandhiSuggestions(model,runId,false,wordContext);
    }).catch(() => null);
  }

  preserveAnalysisScroll(render) {
    const scrollers = [this.translit.frameDocument()?.scrollingElement,
      this.resultLayoutRoot, this.lookupPanel].filter(Boolean);
    const positions = scrollers.map(node => [node, node.scrollLeft, node.scrollTop]);
    try {
      render();
    } finally {
      for (const [node, left, top] of positions) {
        node.scrollLeft = left;
        node.scrollTop = top;
      }
    }
  }

  renderSanskritAnalyses() {
    this.preserveAnalysisScroll(() => {
      this.sandhi.renderSandhiSuggestions({ addLemmasFrom: this.morphology.models });
      this.morphology.renderSandhiSuggestions({ exclude: this.sandhi.models });
    });
  }

  setStatus(message) {
    const self = this;
    if (!self.lookupStatus) {
      return;
    }
    self.lookupStatus.textContent = message || "";
  }

  updateScriptDetectionDiagnostics() {
    const model = this.activeLookup;
    const counts = model?.letterCounts;
    const evidence = model?.hanEvidence;
    const lexical = model?.cjkLanguageDetection;
    let title = "";
    if (this.preferences?.showScriptDetectionDiagnostics === true && model && counts) {
      const lines = [
        "Detected script: " + model.scriptLabel + " (" + model.script + ")",
        "Total letters: " + counts.total,
        "Han: " + counts.han,
        "Kana: " + counts.kana,
        "Bopomofo: " + counts.bopomofo
      ];
      if (evidence) {
        const format = value => Number(value.toFixed(4)).toString();
        lines.push(
          "Weighted Chinese Han: " + format(evidence.chineseHan),
          "Weighted Japanese Han: " + format(counts.han - evidence.chineseHan),
          "Han + Kana: " + (counts.han + counts.kana),
          "Weighted Han + Bopomofo: " + format(evidence.chineseHan + counts.bopomofo),
          "Japanese score: " + format(evidence.japaneseScore),
          "Japanese threshold: " + evidence.japaneseThreshold
        );
      }
      if (lexical) {
        const format = value => Number(value.toFixed(4)).toString();
        lines.push(
          "Lexical language: " + lexical.language + " (" + lexical.reason + ")",
          "Lexical confidence: " + format(lexical.confidence),
          "Chinese multi-character coverage: " + format(lexical.chinese.wordCoverage),
          "Chinese-origin name coverage: " + format(lexical.chinese.nameCoverage),
          "Chinese frequency coverage: " + format(lexical.chinese.frequencyCoverage),
          "Chinese mean log10 word probability: " + (Number.isFinite(lexical.chinese.averageLogProbability) ? format(lexical.chinese.averageLogProbability) : "n/a"),
          "Chinese frequency threshold: " + format(lexical.chineseFrequencyThreshold),
          "Japanese multi-character coverage: " + format(lexical.japanese.wordCoverage),
          "Chinese lexical score: " + format(lexical.chinese.score),
          "Japanese lexical score: " + format(lexical.japanese.score)
        );
      }
      title = lines.join("\n");
    }
    if (this.lookupProgressSlot) {
      if (title) this.lookupProgressSlot.title = title;
      else this.lookupProgressSlot.removeAttribute("title");
    }
    // The resource indicator has its own status tooltip, so it would otherwise
    // override the slot's inherited tooltip when the indicator is visible.
    if (this.resourceProgress) {
      this.resourceProgress.title = [this.resourceProgressTitle, title].filter(Boolean).join("\n\n");
    }
  }

  beginLookupProgress() {
    const self = this;
    const runId = self.lookupProgressRunId + 1;
    self.lookupProgressRunId = runId;
    if (self.lookupProgress) {
      self.lookupProgress.hidden = false;
    }
    self.browser.syncBrowserLoadingOverlay();
    return runId;
  }

  finishLookupProgress(runId) {
    const self = this;
    if (!self.lookupProgress || runId !== self.lookupProgressRunId) {
      return;
    }
    self.lookupProgress.hidden = true;
    self.browser.syncBrowserLoadingOverlay();
  }

  isLookupPanelActive() {
    const self = this;
    return !self.lookupPanel || self.lookupPanel.classList.contains("is-active");
  }

  activateTab(groupName, targetId) {
    const self = this;
    const buttons = self.document.querySelectorAll("[data-tab-group=\"" + groupName + "\"]");
    const panels = self.document.querySelectorAll("[data-panel-group=\"" + groupName + "\"]");

    for (const button of buttons) {
      const active = button.getAttribute("data-tab-target") === targetId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    }

    for (const panel of panels) {
      const active = panel.id === targetId;
      panel.classList.toggle("is-active", active);
      if (panel === self.lookupPanel) panel.inert = !active;
    }
    if (groupName === "main") self.updateTashkeelToggleVisibility();
  }

  bindTabs() {
    const self = this;
    for (const button of self.document.querySelectorAll("[data-tab-target]")) {
      button.addEventListener("click", function () {
        self.activateTab(button.getAttribute("data-tab-group"), button.getAttribute("data-tab-target"));
      });
    }
  }

  truncateTitle(text) {
    const self = this;
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return "";
    }
    if (normalized.length > 30) {
      return normalized.slice(0, 26) + " ...";
    }
    return normalized;
  }

  updateWindowTitle(text) {
    const self = this;
    const summary = self.truncateTitle(text);
    self.document.title = summary ? "Ayn Ayn -- " + summary : "Ayn Ayn";
    if (self.isHostedResult()) {
      self.window.parent.postMessage({type: "aynayn-result-title", summary}, "https://zeevvladimirbelkin.github.io");
    }
  }

  truncateHistoryText(text) {
    const self = this;
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return "";
    }
    if (normalized.length > 70) {
      return normalized.slice(0, 66) + " ...";
    }
    return normalized;
  }

  async updateTranslitFontSize(delta) {
    const savedPreferences = await this.saveToolbarPreferences(
      preferences => ({
        translitFontSize: normalizeTranslitFontSize(normalizeTranslitFontSize(preferences.translitFontSize) + delta)
      }),
      "Could not save the transliteration font size."
    );
    if (savedPreferences) {
      this.setStatus("Transliteration font size: " + String(savedPreferences.translitFontSize) + "px.");
    }
  }

  lookupTranslitPart(part, model, sourceDescription, { lookupForm = part.src, sandhiContext, ...options } = {}) {
    const self = this;
    const wordContext = model.wordContext || { text: model.input, partIndex: part.id };
    if (sandhiContext) {
      const selectedPanel = sandhiContext.sandhiSelection?.panelId;
      if (selectedPanel === "sanskrit-sandhi") self.morphology?.clearComponentSelection();
      if (selectedPanel === "sanskrit-morphology") self.sandhi?.clearComponentSelection();
    }
    return self.saveAndApplyLookup(lookupForm, sourceDescription, {
      preserveTranslitPane: true,
      cjkLanguage: model.cjkLanguage,
      enableOnlineSources: !self.preferences.translate,
      contextLanguageInfo: self.contextLanguageInfo,
      sourceUrl: self.activeLookupRecord?.source?.url,
      sourceTitle: self.activeLookupRecord?.source?.title,
      ...options,
      wordContext: sandhiContext ?? (lookupForm === part.src ? { ...wordContext, word: part.src, transliteration: part.trans,
        ...(part.recoveredModifiers?.length ? { recoveredModifiers: part.recoveredModifiers } : {}) } : null)
    }).catch(() => null);
  }

  setHistoryOpen(open, restoreFocus = false) {
    this.historyTooltip.dismiss();
    this.historyList.hidden = !open;
    if (open) this.measureHistoryHeight();
    this.historyToggle.setAttribute("aria-expanded", String(open));
    if (restoreFocus) this.historyToggle.focus();
  }

  async openHistorySource(sourceUrl) {
    try {
      await AynAyn.openLookupSource(sourceUrl);
    } catch {
      this.setStatus("Unable to open the source page.");
    }
  }

  renderHistory() {
    const self = this;
    self.historyTooltip.dismiss();
    const current = self.activeLookupRecord;
    const currentSourceUrl = AynAyn.normalizeLookupSourceUrl(current?.source?.url);
    const activeText = self.activeLookup?.input || "";
    const placeholder = self.historyEntries.length ? "Choose a recent lookup" : "No history yet";
    self.historyCurrent.textContent = self.truncateHistoryText(activeText) || placeholder;
    self.historyToggle.title = activeText || placeholder;
    self.historyTooltip.registerWord(self.historyToggle, activeText, current?.wordContext);
    self.historyToggle.disabled = false;
    self.historyTooltip.registerSource(self.historyCurrentSource, currentSourceUrl, current?.source?.title);
    self.historyCurrentSource.hidden = !currentSourceUrl;
    self.renderHistoryRows();
  }

  activeHistoryKey() {
    const current = this.activeLookupRecord;
    return current && this.activeLookup?.input && AynAyn.lookupHistoryKey({
      text: this.activeLookup.input,
      wordContext: current.wordContext,
      sourceUrl: AynAyn.normalizeLookupSourceUrl(current.source?.url)
    });
  }

  syncCurrentHistoryStar(key = this.activeHistoryKey()) {
    const button = this.historyCurrentStar;
    if (!button) return;
    const starred = !!this.historyEntries.find(entry => AynAyn.lookupHistoryKey(entry) === key)?.starred;
    button.textContent = starred ? "\u2605" : "\u2606";
    button.setAttribute("aria-pressed", String(starred));
    button.title = starred ? "Remove star from current lookup" : "Star current lookup";
    button.disabled = !key || this.historyCurrentStarBusy;
  }

  async toggleCurrentHistoryStar() {
    const key = this.activeHistoryKey();
    if (!key || this.historyCurrentStarBusy) return;
    const previous = this.historyEntries.find(entry => AynAyn.lookupHistoryKey(entry) === key);
    const entry = this.historyEntryForLookup(this.activeLookup, this.activeSourceDescription, this.activeLookupRecord);
    this.historyCurrentStarBusy = true;
    this.syncCurrentHistoryStar(key);
    try {
      await this.changeHistory(() => AynAyn.setLookupHistoryStarred(entry, !previous?.starred));
    } finally {
      this.historyCurrentStarBusy = false;
      if (!this.disposed) this.syncCurrentHistoryStar();
    }
  }

  setUserNoteOpen(open) {
    if (!this.notePanel) return;
    this.notePanel.hidden = this.noteSplitter.hidden = !open;
    this.noteToggle.setAttribute("aria-pressed", String(open));
  }

  syncUserNote(key) {
    if (!this.noteText) return;
    const saved = this.historyEntries.find(row => AynAyn.lookupHistoryKey(row) === key)?.note || "";
    if (key !== this.noteKey) {
      if (this.noteKey && this.noteText.value !== this.savedNote)
        this.noteDrafts.set(this.noteKey, this.noteText.value);
      this.noteKey = key;
      this.savedNote = saved;
      this.noteText.value = this.noteDrafts.get(key) ?? saved;
      this.noteDrafts.delete(key);
      this.setUserNoteOpen(!!key && !!this.noteText.value.trim());
    } else {
      if (this.noteText.value === this.savedNote) {
        this.noteText.value = saved;
        if (!this.savedNote.trim() && saved.trim()) this.setUserNoteOpen(true);
      }
      this.savedNote = saved;
    }
    this.noteToggle.disabled = !key;
    this.noteText.disabled = !key;
    this.noteSave.disabled = this.noteReset.disabled = !key || this.noteBusy || this.noteText.value === saved;
  }

  bindUserNotes() {
    if (!this.notePanel) return;
    const self = this;
    self.listen(self.noteToggle, "click", () => self.setUserNoteOpen(self.notePanel.hidden));
    self.listen(self.noteText, "input", () => self.syncUserNote(self.noteKey));
    self.listen(self.noteReset, "click", () => {
      self.noteDrafts.delete(self.noteKey);
      self.noteText.value = self.savedNote;
      self.syncUserNote(self.noteKey);
    });
    self.listen(self.noteSave, "click", async () => {
      const key = self.noteKey, value = self.noteText.value;
      if (!key || self.noteBusy) return;
      const entry = self.historyEntryForLookup(self.activeLookup, self.activeSourceDescription, self.activeLookupRecord);
      self.noteBusy = true;
      self.syncUserNote(key);
      try {
        await AynAyn.setLookupHistoryNote(entry, value);
        self.noteDrafts.delete(key);
        if (self.noteKey === key) self.savedNote = value;
        else if (self.noteDrafts.get(key) === value) self.noteDrafts.delete(key);
        await self.refreshHistory();
      } catch (error) { self.showHistoryError(error); }
      finally { self.noteBusy = false; self.syncUserNote(self.activeHistoryKey()); }
    });
    const resize = width => {
      const pane = self.notePanel.parentElement;
      const percent = Math.max(20, Math.min(70, width));
      pane.style.setProperty("--notes-width", percent + "%");
      return percent;
    };
    AynAyn.rawApi.storage.local.get("userNotesWidth").then(data => resize(data.userNotesWidth || 40)).catch(() => {});
    self.listen(self.noteSplitter, "pointerdown", event => {
      self.noteSplitter.setPointerCapture(event.pointerId);
    });
    self.listen(self.noteSplitter, "pointermove", event => {
      if (!self.noteSplitter.hasPointerCapture(event.pointerId)) return;
      const rect = self.notePanel.parentElement.getBoundingClientRect();
      resize((event.clientX - rect.left) / rect.width * 100);
    });
    const persist = () => AynAyn.rawApi.storage.local.set({ userNotesWidth: parseFloat(self.notePanel.parentElement.style.getPropertyValue("--notes-width")) || 40 }).catch(() => {});
    self.listen(self.noteSplitter, "pointerup", persist);
    self.listen(self.noteSplitter, "keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      resize((parseFloat(self.notePanel.parentElement.style.getPropertyValue("--notes-width")) || 40) + (event.key === "ArrowLeft" ? -5 : 5));
      persist();
    });
    self.listen(self.document.defaultView, "beforeunload", event => {
      if (self.noteText.value !== self.savedNote || self.noteDrafts.size) {
        event.preventDefault(); event.returnValue = "";
      }
    });
  }

  renderHistoryRows() {
    const self = this;
    self.historyTooltip.dismiss();
    const active = self.document.activeElement;
    const activeId = active?.dataset?.historyId;
    const activeAction = active?.className;
    const scrollTop = self.historyList.scrollTop;
    self.historyRows.innerHTML = "";
    const activeKey = self.activeHistoryKey();
    self.syncCurrentHistoryStar(activeKey);
    self.syncUserNote(activeKey);
    const query = self.historySearch?.value || "";
    // All matching rows stay in the DOM. Tab switches only change visibility,
    // so they do not rebuild the list or recalculate its reserved height.
    const transliterationQuery = self.historyTransliterations?.checked
      ? self.historyTransliterationSearch.query(query) : null;
    const matches = self.historyEntries.filter(entry => !query || AynAyn.historyMatches(entry, query) ||
      (transliterationQuery && self.historyTransliterationSearch.matches(entry, transliterationQuery)));
    const starredCount = matches.filter(entry => entry.starred).length;
    self.historyMatchedCounts = {
      all: matches.length, starred: starredCount, unstarred: matches.length - starredCount
    };
    let restoreFocus;
    const rememberFocus = (button, entry) => {
      if (entry.id && button.dataset) button.dataset.historyId = entry.id;
      const visible = self.historyFilter === "all" ||
        (self.historyFilter === "starred" ? !!entry.starred : !entry.starred);
      if (visible && activeId && entry.id === activeId && button.className === activeAction) restoreFocus = button;
    };

    for (const entry of matches) {
      const row = self.document.createElement("li");
      row.className = entry.starred ? "history-row--starred" : "history-row--unstarred";
      const replay = self.document.createElement("button");
      replay.type = "button";
      replay.className = "history-entry";
      replay.title = entry.text;
      self.historyTooltip.registerWord(replay, entry.text, entry.wordContext);
      if (AynAyn.lookupHistoryKey(entry) === activeKey) replay.setAttribute("aria-current", "true");
      const label = self.document.createElement("bdi");
      label.textContent = self.truncateHistoryText(entry.text);
      replay.appendChild(label);
      if (entry.wordContext && entry.wordContext.text !== entry.text) {
        const context = self.document.createElement("bdi");
        context.className = "history-context";
        context.textContent = self.truncateHistoryText(entry.wordContext.text);
        replay.appendChild(context);
      }
      replay.addEventListener("click", function () {
        if (self.noteText && self.noteText.value !== self.savedNote &&
            !self.document.defaultView.confirm("Switch lookup with an unsaved note? The draft will be kept in this window.")) return;
        self.setHistoryOpen(false, true);
        self.saveAndApplyLookup(entry.text, entry.sourceDescription || "History", {
          wordContext: entry.wordContext,
          sourceUrl: entry.sourceUrl,
          sourceTitle: entry.sourceTitle
        }).catch(() => null);
      });
      const star = self.document.createElement("button");
      star.type = "button";
      star.className = "history-star";
      star.textContent = entry.starred ? "★" : "☆";
      star.setAttribute("aria-pressed", String(!!entry.starred));
      star.setAttribute("aria-label", "Starred: " + entry.text);
      star.title = entry.starred ? "Remove star" : "Star this entry";
      star.addEventListener("click", () => {
        void self.changeHistory(() => AynAyn.updateLookupHistoryEntry(entry.id, { starred: !entry.starred }));
      });
      const remove = self.document.createElement("button");
      remove.type = "button";
      remove.className = "history-delete";
      remove.textContent = "×";
      remove.title = "Delete history entry";
      remove.setAttribute("aria-label", "Delete history entry: " + entry.text);
      remove.addEventListener("click", () => self.confirmHistoryDeletion(entry));
      rememberFocus(star, entry);
      rememberFocus(replay, entry);
      rememberFocus(remove, entry);
      row.appendChild(star);
      const noteIndicator = self.document.createElement("span");
      noteIndicator.className = "history-note-indicator";
      if (typeof entry.note === "string" && entry.note.trim()) {
        noteIndicator.title = entry.note;
        noteIndicator.setAttribute("aria-label", "Has note: " + entry.note);
        noteIndicator.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2.5 1.5h6l3 3v10h-9z" fill="#fff" stroke="#8292a8"/><path d="M8.5 1.5v3h3M4 7h4M4 9h2" fill="none" stroke="#b4becb"/><path d="m7 12 1-3 4.5-4.5 2 2L10 11z" fill="#5576e6" stroke="#344eaa" stroke-linejoin="round"/><path d="m7 12 1-3 2 2z" fill="#ead8b8"/><path d="m7 12 1.5-.5-1-1z" fill="#39465b"/></svg>';
      } else {
        noteIndicator.setAttribute("aria-hidden", "true");
      }
      row.appendChild(noteIndicator);
      row.appendChild(replay);
      row.appendChild(remove);

      if (entry.sourceUrl) {
        const source = self.document.createElement("button");
        source.type = "button";
        source.className = "history-source";
        source.textContent = "→";
        self.historyTooltip.registerSource(source, entry.sourceUrl, entry.sourceTitle);
        source.setAttribute("aria-label", "Open source page: " + entry.sourceUrl);
        source.addEventListener("click", function () {
          self.setHistoryOpen(false, true);
          void self.openHistorySource(entry.sourceUrl);
        });
        rememberFocus(source, entry);
        row.appendChild(source);
      }
      self.historyRows.appendChild(row);
    }
    self.applyHistoryFilter();
    self.measureHistoryHeight();
    if (!self.historyList.hidden && activeId) {
      (restoreFocus || self.historySearch)?.focus({ preventScroll: true });
    }
    if (scrollTop !== undefined) self.historyList.scrollTop = scrollTop;
  }

  applyHistoryFilter() {
    const filter = this.historyFilter;
    this.historyList.setAttribute("data-history-filter", filter);
    for (const [key, tab] of this.historyTabs) {
      if (!tab) continue;
      const selected = key === filter;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    this.historyResults?.setAttribute("aria-labelledby", "history-" + filter);
    if (this.historyEmpty) {
      this.historyEmpty.hidden = this.historyMatchedCounts[filter] > 0;
      this.historyEmpty.textContent = this.historySearch?.value ? "No matching entries" :
        filter === "starred" ? "No starred entries" :
        filter === "unstarred" ? "No unstarred entries" : "No history yet";
    }
  }

  measureHistoryHeight() {
    const list = this.historyList;
    if (list.hidden || !this.historyResults) return;
    // Keep the unfiltered height throughout a search, including zero matches.
    // The CSS viewport cap still applies when the window becomes smaller.
    if (this.historySearch?.value && list.style.height) return;
    const scrollTop = list.scrollTop;
    // All is a superset of the other tabs. Measure its natural height, with
    // the CSS viewport cap applied, then reserve exactly that much space.
    // These changes occur synchronously before the browser paints.
    list.setAttribute("data-history-filter", "all");
    this.historyEmpty.hidden = this.historyMatchedCounts.all > 0;
    list.style.height = "";
    const height = list.getBoundingClientRect().height;
    list.style.height = height > 0 ? height + "px" : "";
    this.applyHistoryFilter();
    list.scrollTop = scrollTop;
  }

  setHistoryFilter(filter) {
    if (this.historyFilter === filter) return;
    this.historyTooltip.dismiss();
    this.historyFilter = filter;
    this.applyHistoryFilter();
    this.historyList.scrollTop = 0;
  }

  showHistoryError(error, kind = "write") {
    if (!this.historyError) return;
    this.historyErrorKind = error ? kind : null;
    const prefix = kind === "read" ? "Unable to load history: " : "Unable to update history: ";
    this.historyError.textContent = error ? prefix + (error.message || error) : "";
    this.historyError.hidden = !error;
  }

  async refreshHistory() {
    const run = ++this.historyRefreshRun;
    try {
      const entries = await AynAyn.loadLookupHistory();
      if (this.disposed || run !== this.historyRefreshRun) return;
      this.historyEntries = entries;
      this.historyTransliterationSearch.retain(entries);
      if (this.historyErrorKind === "read") this.showHistoryError(null);
      this.renderHistory();
    } catch (error) {
      if (!this.disposed && run === this.historyRefreshRun) this.showHistoryError(error, "read");
    }
  }

  async changeHistory(operation) {
    try {
      await operation();
      if (this.disposed) return;
      this.showHistoryError(null);
      await this.refreshHistory();
    } catch (error) {
      if (!this.disposed) this.showHistoryError(error);
    }
  }

  confirmHistoryDeletion(entry) {
    const dialog = this.historyDeleteDialog;
    if (!dialog || dialog.open) return;
    this.historyTooltip.dismiss();
    this.document.getElementById("history-delete-text").textContent = this.truncateHistoryText(entry.text);
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "delete") {
        void this.changeHistory(() => AynAyn.deleteLookupHistoryEntry(entry.id));
      }
    }, { once: true });
    dialog.showModal();
  }

  historyEntryForLookup(model, sourceDescription, lookup) {
    const self = this;
    return {
      text: model.input,
      label: joinTransliteratedParts(transliteratePartsForTarget(
        model.parts, self.preferences?.translitTarget, self.preferences, model.wordContext)),
      scriptLabel: model.scriptLabel,
      sourceDescription: sourceDescription || "",
      wordContext: lookup.wordContext,
      sourceUrl: lookup.source?.url,
      sourceTitle: lookup.source?.title,
      updatedAt: new Date().toISOString()
    };
  }

  async rememberHistory(model, sourceDescription, lookup) {
    const entry = this.historyEntryForLookup(model, sourceDescription, lookup);
    await this.changeHistory(() => AynAyn.rememberLookupHistoryEntry(entry));
  }

  appendNote(text) {
    const self = this;
    if (!self.notes) {
      return;
    }
    const note = self.document.createElement("p");
    note.className = "note-pill";
    note.textContent = text;
    self.notes.appendChild(note);
  }

  renderNotes(model, sourceDescription) {
    const self = this;
    if (!self.notes) {
      return;
    }
    self.notes.innerHTML = "";

    if (sourceDescription) {
      self.appendNote(sourceDescription);
    }
    if (model.scriptLabel) {
      self.appendNote("Script: " + model.scriptLabel);
    }
    if (model.transliteration !== model.input) {
      self.appendNote("Original: " + model.input);
    }
    for (const noteText of model.notes) {
      self.appendNote(noteText);
    }

    toggleHidden(self.notes, self.notes.childElementCount === 0);
  }

  renderVariants(model) {
    const self = this;
    if (!self.variantList || !self.variantsPanel) {
      return;
    }

    self.variantList.innerHTML = "";

    const variantsToRender = model.variants.filter(function (variant) {
      return variant !== model.input;
    });

    if (!variantsToRender.length) {
      toggleHidden(self.variantsPanel, true);
      return;
    }

    toggleHidden(self.variantsPanel, false);
    for (const variant of variantsToRender) {
      const button = self.document.createElement("button");
      button.type = "button";
      button.className = "variant-chip";
      button.textContent = variant;
      button.addEventListener("click", function () {
        self.saveAndApplyLookup(variant, "Derived from search variants").catch(function () {
          return null;
        });
      });
      self.variantList.appendChild(button);
    }
  }

  clearLookupView(message) {
    const self = this;
    self.clearChineseResource();
    self.resourceAnalysis?.requirement.dispose();
    self.resourceAnalysis = null;
    self.sandhi.clearSandhiSuggestions();
    self.morphology.clearSandhiSuggestions();
    self.activeLookup = null;
    self.updateScriptDetectionDiagnostics();
    self.activeLookupRecord = null;
    self.translit.model = null;
    self.translit.clearActivePartState();
    self.activeSourceDescription = "";
    self.activeLookupPreservesTranslitPane = false;
    self.contextLanguageInfo = null;
    self.updateWindowTitle("");
    if (self.notes) {
      self.notes.innerHTML = "";
    }
    toggleHidden(self.notes, true);
    if (self.variantList) {
      self.variantList.innerHTML = "";
    }
    toggleHidden(self.variantsPanel, true);
    self.translit.setResultContent("");
    self.updateTashkeelToggleVisibility();
    self.browser.resetBrowserPane(message);
    self.renderHistory();
    self.setStatus(message || "");
  }

  renderModel(model, sourceDescription, options, lookup, contextModel) {
    const self = this;
    const preserveTranslitPane = Boolean(
      options && options.preserveTranslitPane && self.translit.model
    );
    self.contextLanguageInfo =
      model.contextLanguageInfo || model.languageInfo || null;
    self.activeLookup = model;
    self.updateScriptDetectionDiagnostics();
    self.activeLookupRecord = lookup;
    self.activeSourceDescription = sourceDescription || "";
    self.activeLookupPreservesTranslitPane = preserveTranslitPane || Boolean(contextModel);
    self.updateWindowTitle(model.input);
    self.renderNotes(model, self.activeSourceDescription);
    self.renderVariants(model);
    if (!preserveTranslitPane) {
      self.translit.clearActivePartState();
      const baseDisplayModel = contextModel || model;
      const displayModel = options?.cjkLanguage ? { ...baseDisplayModel, cjkLanguage: options.cjkLanguage } : baseDisplayModel;
      self.translit.model = displayModel;
      self.translit.setResultContent(prepareTransliteratedContent(displayModel, true, self.preferences));
      self.chineseDisplayRevision = getChineseDictionaryRevision();
      const part = contextModel?.parts[lookup.wordContext?.partIndex];
      if (!lookup.wordContext?.sandhiInput && part?.isword && AynAyn.normalizeText(part.src) === model.input) {
        self.translit.markActivePart(part.id, true);
      }
      self.updateTashkeelToggleVisibility();
      if (self.preferences.restoreArabicSourceHarakat === true && /[ء-غف-يٱ]/u.test(displayModel.input)) {
        void self.translit.refreshTranslitPaneForDisplayMode();
      }
    }
    // A sandhi lookup has two selections: the original occurrence in the
    // passage and the independently selected component in the analysis panel.
    const sandhiContext = lookup.wordContext;
    if (sandhiContext?.sandhiInput) {
      const displayModel = self.translit.model;
      const sourcePart = displayModel?.parts[sandhiContext.partIndex];
      if (sourcePart?.isword && AynAyn.normalizeText(sourcePart.src) === sandhiContext.sourceWord) {
        if (!displayModel.allowSingleWordLookup && displayModel.parts.filter(part => part.isword).length === 1) {
          self.translit.model = { ...displayModel, allowSingleWordLookup: true };
          self.translit.setResultContent(prepareTransliteratedContent(self.translit.model, true, self.preferences));
        }
        self.translit.markActivePart(sourcePart.id, !preserveTranslitPane);
      }
    }
    self.updateCjkLanguageControl();
    self.renderHistory();

    let onDictionaryMiss = null;
    self.resourceAnalysis?.requirement.dispose();
    self.resourceAnalysis = null;
    if (model.sanskritSandhiInput && !options?.preserveSandhiSuggestions) {
      const analysis = {model,runId:options?.lookupProgressRunId,key:undefined,
        wordContext:lookup.wordContext, dictionaryMiss:Boolean(lookup.wordContext?.sandhiInput)};
      analysis.requirement = new ResourceRequirement({
        id:SANDHI_RESOURCE,
        isCurrent: () => !self.disposed && self.resourceAnalysis === analysis &&
          analysis.model === self.activeLookup && analysis.runId === self.lookupProgressRunId,
        onPrompt: (state,download) => self.preserveAnalysisScroll(() => self.sandhi.renderDownloadPrompt(state,download)),
        onChange: key => {
          analysis.key = key;
          self.preserveAnalysisScroll(() => {
            self.sandhi.clearSandhiSuggestions();
            self.morphology.clearSandhiSuggestions();
          });
          if (key) self.refreshResourceAnalysis(analysis);
        }
      });
      self.resourceAnalysis = analysis;
      void analysis.requirement.sync();
      onDictionaryMiss = () => {
        if (analysis.dictionaryMiss) return;
        analysis.dictionaryMiss = true;
        if (analysis.confirmed) analysis.confirmed.then(shown => {
          if (!shown && self.resourceAnalysis === analysis && analysis.key)
            return self.sandhi.showSandhiSuggestions(model,analysis.runId,false,analysis.wordContext);
        }).catch(() => null);
      };
    }
    const preferredLanguage = self.preferences.keepPrimaryGoogleAiSelected
      ? self.preferences.primaryLookupLanguage : null;
    const sourceChecks = self.browser.renderServiceStrip(flattenServices(model), onDictionaryMiss, preferredLanguage).catch(function () {
      if (self.disposed || options?.lookupProgressRunId !== self.lookupProgressRunId) return;
      self.previewEmpty.textContent = "Unable to check the enabled online sources right now.";
      toggleHidden(self.previewEmpty, false);
      toggleHidden(self.dictPaneStack, true);
      self.setStatus(self.browser.lookupReadyStatus() + " Some online sources could not be checked.");
    });
    sourceChecks.then(function () {
      self.finishLookupProgress(options && options.lookupProgressRunId);
    });
  }

  sourceDescriptionFor(lookup, fallback) {
    if (lookup?.sourceDescription) {
      return lookup.sourceDescription;
    }
    if (lookup && lookup.source && lookup.source.title) {
      return "From " + lookup.source.title;
    }
    return fallback || "";
  }

  async applyLookupRecord(lookup, fallbackDescription, {
    enableOnlineSources = false, onOnlineSourcesOpened, ...options
  } = {}) {
    const self = this;
    if (self.disposed) return;
    const progressRunId = self.beginLookupProgress();
    const pendingLookup = {
      lookup, fallbackDescription, options,
      enablingOnlineSources: enableOnlineSources && !self.preferences.translate
    };
    self.pendingLookup = pendingLookup;
    self.cjkSwitchRequest = null;
    self.updateCjkLanguageControl();
    if (!options.preserveSandhiSuggestions) {
      self.sandhi.clearSandhiSuggestions();
      self.morphology.clearSandhiSuggestions();
    }
    let progressIsManagedBySourceChecks = false;
    try {
      const normalized = AynAyn.normalizeText(lookup && lookup.text);
      if (!normalized) {
        self.clearLookupView("Select text in a page to begin, or use the search popup when nothing is selected.");
        return;
      }

      if (pendingLookup.enablingOnlineSources) {
        self.browser.resetBrowserPane("Checking online sources...");
        await self.saveOnlineSources(true, pendingLookup);
        pendingLookup.enablingOnlineSources = false;
        if (self.disposed || progressRunId !== self.lookupProgressRunId) return;
        if (self.preferences.translate) onOnlineSourcesOpened?.();
      }

      const wordContext = lookup.wordContext;
      const lookupPreferences = options.cjkLanguage ? { ...self.preferences, cjkLanguage: options.cjkLanguage } : self.preferences;
      const restoreContext = !(options.preserveTranslitPane && self.translit.model) &&
        wordContext?.text && AynAyn.normalizeText(wordContext.text) !== normalized;
      const contextModel = restoreContext
        ? await AynAynProviders.buildModelWithLanguageDetection(wordContext.text, lookupPreferences)
        : null;
      if (self.disposed || progressRunId !== self.lookupProgressRunId) return;
      const inheritedContextLanguageInfo = options.contextLanguageInfo || contextModel?.languageInfo || null;
      const model =
        await AynAynProviders.buildModelWithLanguageDetection(
          normalized,
          lookupPreferences,
          inheritedContextLanguageInfo,
          wordContext?.sandhiInput ? null : wordContext
        );
      if (self.disposed || progressRunId !== self.lookupProgressRunId) return;
      if (normalizeTranslitDisplayMode(self.preferences?.translitDisplayMode) !== "original") {
        await Promise.all([
          prepareCjkTransliteration(contextModel?.input || wordContext?.text || model.input, lookupPreferences),
          prepareHindiTransliteration(contextModel?.input || model.input, self.preferences)
        ]);
      }
      if (progressRunId !== self.lookupProgressRunId) {
        return;
      }
      const sourceDescription = self.sourceDescriptionFor(lookup, fallbackDescription);
      self.pendingLookup = null;
      self.renderModel(
        model,
        sourceDescription,
        { ...options, lookupProgressRunId: progressRunId },
        lookup,
        contextModel
      );
      progressIsManagedBySourceChecks = true;

      if (options.remember !== false) {
        await self.rememberHistory(model, sourceDescription, lookup);
      }
    } finally {
      if (self.pendingLookup === pendingLookup) {
        self.pendingLookup = null;
        self.updateCjkLanguageControl();
      }
      if (!progressIsManagedBySourceChecks) {
        self.finishLookupProgress(progressRunId);
      }
    }
  }

  async saveAndApplyLookup(text, sourceDescription, options) {
    const self = this;
    if (self.disposed) return;
    const normalized = AynAyn.normalizeText(text);
    if (!normalized) {
      return;
    }

    const lookupStamp = new Date().toISOString();
    self.currentLookupStamp = lookupStamp;
    const sourceUrl = AynAyn.normalizeLookupSourceUrl(options?.sourceUrl);
    const lookup = await AynAyn.saveLookup({
      text: normalized,
      source: sourceUrl ? { url: sourceUrl, title: options?.sourceTitle } : null,
      sourceDescription,
      wordContext: options?.wordContext,
      updatedAt: lookupStamp
    });
    if (self.disposed) return;
    self.currentLookupStamp = lookup.updatedAt || lookupStamp;
    // A lookup submitted from the results window must also apply a changed
    // hosted-mode preference. The replacement document loads the saved lookup.
    try {
      if (await AynAyn.rawApi.runtime?.sendMessage?.({type: "aynayn-sync-result-mode"})) return;
    } catch {
      // The message channel may close when the current page is replaced.
    }
    if (self.disposed) return;
    await self.applyLookupRecord(lookup, sourceDescription, options);
  }

  async closeCurrentView() {
    const self = this;
    try {
      const tabs = await AynAyn.queryTabs({ active: true, currentWindow: true });
      if (tabs && tabs.length && typeof tabs[0].id !== "undefined") {
        await AynAyn.removeTab(tabs[0].id);
        return;
      }
    } catch (error) {
      // Fall back to window.close().
    }

    self.window.close();
  }

  updateCjkLanguageControl() {
    this.syncChineseResource();
    if (!this.cjkLanguageControl) return;
    const model = this.translit?.model;
    const source = model?.input || "";
    const visible = this.isLookupPanelActive() && /\p{Script=Han}/u.test(source);
    this.cjkLanguageControl.hidden = !visible;
    const detected = resolveCjkLanguage(source);
    const language = model?.cjkLanguage || detected;
    this.cjkLanguageControl.setAttribute("aria-busy", String(Boolean(this.cjkSwitchRequest)));
    for (const [value, button] of this.cjkLanguageButtons) {
      if (!button) continue;
      button.disabled = !visible || Boolean(this.pendingLookup || this.cjkSwitchRequest);
      button.setAttribute("aria-pressed", String(value === language));
      const label = value === "ja" ? "Japanese" : "Chinese";
      button.title = label + (value === language ? (model?.cjkLanguage ? " (manual selection)" : " (selected)") : " — switch reading language") +
        "\nAuto-detected: " + (detected === "ja" ? "Japanese" : "Chinese");
    }
  }

  async switchCjkLanguage(language) {
    const model = this.translit?.model;
    if (this.disposed || this.pendingLookup || this.cjkSwitchRequest || !model ||
        !/\p{Script=Han}/u.test(model.input) || !["ja", "zh"].includes(language) ||
        language === (model.cjkLanguage || resolveCjkLanguage(model.input))) return;
    const request = {};
    this.cjkSwitchRequest = request;
    this.updateCjkLanguageControl();
    try {
      const ready = await prepareCjkSegmentation(model.input, { ...this.preferences, cjkLanguage: language });
      if (this.disposed || this.cjkSwitchRequest !== request || this.translit.model !== model) return;
      if (!ready) this.setStatus("Japanese dictionary could not be loaded; unknown kanji will be preserved.");
      if (!this.translit.resegmentCjk(language, this.preferences)) this.setStatus("Unable to update CJK word boundaries.");
      else this.chineseDisplayRevision = getChineseDictionaryRevision();
    } catch {
      if (this.cjkSwitchRequest === request) this.setStatus("Unable to switch CJK reading language.");
    } finally {
      if (this.cjkSwitchRequest === request) {
        this.cjkSwitchRequest = null;
        this.updateCjkLanguageControl();
      }
    }
  }

  updateTashkeelToggleVisibility() {
    this.updateCjkLanguageControl();
    if (!this.tashkeelToggle) return;
    const hasUnvocalizedWord = this.isLookupPanelActive() && this.translit?.model?.parts.some(({ isword, src }) => {
      const word = isword ? tashkeelWord(src) : null;
      return word && !word.marks.some(marks => marks.some(mark => vowelMark.test(mark) || mark === "\u0670"));
    });
    this.tashkeelToggle.hidden = !hasUnvocalizedWord;
  }

  setPreferences(preferences) {
    this.preferences = preferences;
    this.syncChineseResource();
    this.updateScriptDetectionDiagnostics();
    if (this.historyTransliterationSearch.setPreferences(preferences) &&
        this.historyTransliterations?.checked && this.historySearch?.value) {
      this.renderHistoryRows();
    }
    const showOnlineSources = Boolean(preferences.translate);
    this.layout.setBrowserPaneVisible(showOnlineSources || preferences.showUnicode, showOnlineSources);
    this.browser.setOnlineSourcesVisible(showOnlineSources);
    this.browser.stickyServiceTitle = preferences.stickyServiceTitle ?? null;
    this.browser.preferredGoogleAiLanguage = preferences.keepPrimaryGoogleAiSelected
      ? preferences.primaryLookupLanguage : null;
    this.browser.setActiveServiceChrome();
    if (this.onlineSourcesToggle) {
      this.onlineSourcesToggle.disabled = false;
      this.onlineSourcesToggle.setAttribute("aria-pressed", String(!showOnlineSources));
      this.onlineSourcesToggle.title = showOnlineSources ? "Hide online results" : "Show online results";
    }
    if (this.primaryGoogleAiToggle) {
      const pinned = Boolean(preferences.keepPrimaryGoogleAiSelected);
      this.primaryGoogleAiToggle.disabled = false;
      this.primaryGoogleAiToggle.setAttribute("aria-pressed", String(pinned));
      this.primaryGoogleAiToggle.title = pinned ? "Unpin primary-language response" : "Pin primary-language response";
    }
    if (this.tashkeelToggle) {
      const restoreHarakat = preferences.restoreArabicSourceHarakat === true;
      this.tashkeelToggle.disabled = false;
      this.tashkeelToggle.setAttribute("aria-pressed", String(restoreHarakat));
      this.tashkeelToggle.title = restoreHarakat
        ? "Disable Arabic vowel restoration (Tashkeel)"
        : "Enable Arabic vowel restoration (Tashkeel). Automatically restored vowels may be incorrect.";
    }
    this.translit.applyTranslitFontSize();
  }

  toggleOnlineSources() {
    this.saveOnlineSources();
  }

  saveOnlineSources(enabled, pendingLookup) {
    return this.saveToolbarPreferences(preferences => ({ translate: enabled ?? !preferences.translate }),
      "Unable to save the online sources setting.", pendingLookup);
  }

  togglePrimaryGoogleAi() {
    return this.saveToolbarPreferences(preferences => {
      if (preferences.keepPrimaryGoogleAiSelected) {
        this.browser.selectPreferredGoogleAiService();
        return {};
      }
      return { google_search: true, google_translate: true, keepPrimaryGoogleAiSelected: true };
    }, "Unable to save the primary-language Google AI setting.");
  }

  toggleTashkeel() {
    return this.saveToolbarPreferences(preferences => ({ restoreArabicSourceHarakat: preferences.restoreArabicSourceHarakat !== true }),
      "Unable to save the Tashkeel setting.");
  }

  saveToolbarPreferences(getUpdates, errorMessage, pendingLookup) {
    const canSave = () => !this.disposed && (!pendingLookup || this.pendingLookup === pendingLookup);
    this.toolbarPreferenceSave = this.toolbarPreferenceSave.then(async () => {
      if (!canSave()) return;
      const preferences = await AynAyn.loadPreferences();
      if (!canSave()) return;
      const previousPreferences = this.preferences;
      const updates = getUpdates(preferences);
      const changed = Object.entries(updates).some(([id, value]) => preferences[id] !== value);
      const savedPreferences = changed
        ? await AynAyn.savePreferences({ ...preferences, ...updates })
        : preferences;
      if (pendingLookup && canSave() && this.preferences === previousPreferences) {
        this.applyPreferences(savedPreferences);
      }
      return savedPreferences;
    }).catch(() => this.setStatus(errorMessage));
    return this.toolbarPreferenceSave;
  }

  applyPreferences(nextPreferences) {
    const previousPreferences = this.preferences;
    const sourcesChanged = previousPreferences.translate !== nextPreferences.translate;
    this.setPreferences(nextPreferences);
    if (translitDisplayModeChanged(previousPreferences, nextPreferences)) {
      const harakatChanged = tashkeelSettingsChanged(previousPreferences, nextPreferences);
      this.translit.refreshTranslitPaneForDisplayMode(harakatChanged,
        arabicReadingChanged(previousPreferences, nextPreferences));
    }
    // A word lookup waiting on this setting builds its model from the latest preferences.
    if (this.pendingLookup?.enablingOnlineSources) return;
    if (sourcesChanged && !nextPreferences.translate && !this.pendingLookup) {
      this.finishLookupProgress(this.lookupProgressRunId);
    }
    const needsSources = nextPreferences.translate ? !this.browser.hasOnlineResults() :
      nextPreferences.showUnicode && !this.browser.getVisibleServices().length;
    if (!preferencesRequireLookupRefresh(previousPreferences, nextPreferences) &&
        !(sourcesChanged && (this.pendingLookup || needsSources))) {
      if (!previousPreferences.keepPrimaryGoogleAiSelected && nextPreferences.keepPrimaryGoogleAiSelected) {
        this.browser.selectPreferredGoogleAiService();
      }
      return;
    }

    if (this.pendingLookup) {
      const { lookup, fallbackDescription, options } = this.pendingLookup;
      this.applyLookupRecord(lookup, fallbackDescription, options).catch(() => null);
    } else if (this.activeLookup?.input) {
      this.applyLookupRecord(
        this.activeLookupRecord,
        this.activeSourceDescription,
        {
          remember: false,
          cjkLanguage: this.translit.model?.cjkLanguage,
          preserveTranslitPane: this.activeLookupPreservesTranslitPane,
          contextLanguageInfo: this.contextLanguageInfo
        }
      ).catch(() => null);
    }
  }

  refreshPreferencesAndHistory() {
    const self = this;
    const previousPreferences = self.preferences;
    return Promise.all([
      AynAyn.loadPreferences(),
      self.refreshHistory()
    ]).then(function (results) {
      if (self.disposed) return;
      if (self.preferences === previousPreferences) {
        self.applyPreferences(results[0]);
      }
    });
  }

  isHostedResult() {
    const win = this.window;
    return !!win?.parent && win.parent !== win &&
      ["chrome-extension:", "moz-extension:"].includes(win.location?.protocol);
  }

  isChromiumExtensionPage() {
    const self = this;
    return Boolean(self.window.location && self.window.location.protocol === "chrome-extension:");
  }

  async lockChromiumResultWindowZoom() {
    const self = this;
    if (!self.isChromiumExtensionPage()) {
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

  async switchToLocalResult() {
    await AynAyn.rawApi.storage.local.set({
      allowResultExtensions: false,
      allowResultExtensionsRevision: this.window.crypto.randomUUID()
    });
  }

  async bindProviderLinkFallback() {
    try {
      const hosted = this.isHostedResult();
      const context = hosted
        ? await AynAyn.rawApi.runtime.sendMessage({ type: "aynayn-result-navigation-context" })
        : undefined;
      if (hosted && !Number.isInteger(context?.frameId)) return;
      if (this.disposed) return;
      const stopWatching = await watchBlockedProviderLinks(AynAyn.rawApi, async ({ url, sourceUrl, frameName }) => {
        await Promise.all([
          AynAyn.createTabInNormalWindow({ url, active: true }),
          this.browser.restoreBlockedLinkSource(frameName, sourceUrl)
        ]);
        this.setStatus("Opened the link in a browser tab.");
      }, {
        context,
        previewNavigationHandlers: this.browser.previewNavigationHandlers,
        onProviderSignIn: this.browser.openChatGptSignIn
      });
      if (this.disposed) stopWatching();
      else this.cleanups.push(stopWatching);
    } catch {
      // A navigation API or ruleset that is unavailable must not stop the lookup window.
    }
  }

  preventChromiumZoomGesture(event) {
    const self = this;
    if (event.ctrlKey && event.cancelable) {
      event.preventDefault();
    }
  }

  lockChromiumZoomGesturesInFrame(frame) {
    const self = this;
    if (!frame || frame.aynaynZoomGestureLockBound) {
      return;
    }

    function lockSameOriginFrame() {
      try {
        if (frame.contentWindow) {
          frame.contentWindow.addEventListener("wheel", self.preventChromiumZoomGesture, {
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

  lockChromiumResultWindowZoomGestures() {
    const self = this;
    if (!self.isChromiumExtensionPage()) {
      return;
    }

    self.listen(self.window, "wheel", self.preventChromiumZoomGesture, {
      capture: true,
      passive: false
    });
    for (const frame of self.document.querySelectorAll("iframe")) {
      self.lockChromiumZoomGesturesInFrame(frame);
    }
  }

  async initialize() {
    const self = this;
    let resultWindowAllowed = false;
    try {
      // Firefox omits storage.session from extension frames inside a web page.
      if (self.isHostedResult() && self.window.location.protocol === "moz-extension:") {
        resultWindowAllowed = await AynAyn.rawApi.runtime.sendMessage({type: "aynayn-host-session"}) === true;
      } else {
        resultWindowAllowed = await AynAyn.isResultWindowAllowedForSession();
      }
    } catch (error) {
      resultWindowAllowed = false;
    }

    if (self.disposed) return;
    if (!resultWindowAllowed) {
      await self.closeCurrentView();
      return;
    }

    if (self.disposed) return;
    self.mountComponents();
    await Promise.all([self.lockChromiumResultWindowZoom(), self.bindProviderLinkFallback()]);
    if (self.disposed) return;
    self.lockChromiumResultWindowZoomGestures();

    const preferences = await AynAyn.loadPreferences();
    if (self.disposed) return;
    self.setPreferences(preferences);
    if (self.historyTransliterations) {
      try {
        const stored = await AynAyn.rawApi.storage.local.get("historyIncludeTransliterations");
        self.historyTransliterations.checked = stored.historyIncludeTransliterations === true;
      } catch (error) {
        console.warn("Unable to load history search setting:", error);
      }
    }
    await self.refreshHistory();
    if (self.disposed) return;

    self.bindTabs();
    bindManualLookup({
      document: self.document,
      normalizeText: AynAyn.normalizeText,
      getLookupText: () => self.pendingLookup?.lookup?.text || self.activeLookup?.input ||
        self.historyEntries[0]?.text || "",
      onLookup: async function (text) {
        self.activateTab("main", "lookup-panel");
        await self.saveAndApplyLookup(text, "Manually entered text");
      }
    });
    self.layout.bindPaneSplitter();
    self.bindUserNotes();
    self.renderHistory();
    self.browser.resetBrowserPane("Run a lookup to populate the source strip and browser pane.");
    toggleHidden(self.notes, true);
    toggleHidden(self.variantsPanel, true);
    self.browser.syncBrowserButtons();

    const dismissHistory = function (event) {
      if (!self.disposed && self.preferences.closeHistoryOnOutsideClick !== false &&
          !self.historyDeleteDialog?.open &&
          !self.historyList.hidden && !self.historyToggle.contains(event.target) &&
          !self.historyList.contains(event.target) && !self.historyCurrentSource.contains(event.target) &&
          !self.historyCurrentStar?.contains(event.target) &&
          !self.historyTooltip.element.contains(event.target)) {
        self.setHistoryOpen(false);
      }
    };
    self.listen(self.document, "pointerdown", dismissHistory);
    self.listen(self.document, "focusin", dismissHistory);
    // Focus can enter a provider frame without a pointer event reaching this document.
    self.listen(self.window, "blur", function () {
      if (self.historyList.hidden || self.preferences.closeHistoryOnOutsideClick === false) return;
      self.window.requestAnimationFrame(() => {
        const target = self.document.activeElement;
        if (target?.tagName === "IFRAME" && self.lookupPanel.contains(target)) dismissHistory({ target });
      });
    });
    self.translit.frameDocument()?.addEventListener("pointerdown", dismissHistory, true);
    self.resultFrame.addEventListener("load", function () {
      self.translit.frameDocument()?.addEventListener("pointerdown", dismissHistory, true);
      self.translit.setResultContent(self.translit.pendingMarkup);
      self.layout.scheduleServiceStripLayout();
    });

    self.listen(self.window, "message", self.browser.handleEmbeddedServiceMessage);
    self.listen(self.window, "message", self.browser.handleServiceFrameLocationMessage);
    self.listen(self.window, "message", self.browser.handleServiceFrameLoadingMessage);
    self.listen(self.window, "message", self.browser.handleEmbeddedSelectionMessage);

    self.openSelectedServiceButton.addEventListener("click", function () {
      if (self.browser.selectedService) {
        const service = self.browser.selectedService;
        const openFailedPreview = service.frame?.aynaynOpenFailedPreview;
        if (openFailedPreview) {
          openFailedPreview();
          return;
        }
        openServiceInBrowserTab(
          service,
          self.browser.providerTabUrl(service, currentFrameUrl(service.frame)),
          {
            createTab: details => self.browser.createProviderTab(details,
              service.cdslArticleHtml ? AynAyn.createTabInNormalWindow : AynAyn.createTab),
            document: self.document
          }
        )?.catch(() => self.setStatus("Unable to open the provider in a browser tab."));
      }
    });

    self.reloadSelectedPreviewButton.addEventListener("click", function () {
      if (!self.browser.selectedService) {
        return;
      }

      self.browser.clearBrowserStatusTimer();
      self.setStatus("Reloading " + self.browser.selectedService.title + ".");
      self.browser.openService(self.browser.selectedService, { forceReload: true });
    });

    self.browserBackButton.addEventListener("click", function () {
      if (!self.browser.selectedService) {
        return;
      }

      const frame = self.browser.selectedService.frame || self.browser.ensureServiceFrame(self.browser.selectedService);

      if (self.browser.restoreServiceBackUrl(self.browser.selectedService, frame)) {
        self.setStatus("Returned to " + self.browser.selectedService.title + ".");
        return;
      }

      self.browser.setActiveServiceChrome();
      frame.contentWindow.postMessage({
        type: "aynayn-service-frame-back"
      }, "*");
      self.setStatus("Trying to navigate back in " + self.browser.selectedService.title + ".");
    });

    self.zoomInButton.addEventListener("click", function () {
      if (!self.browser.selectedService) {
        return;
      }

      self.browser.selectedService.browserZoom = Math.min(
        MAX_BROWSER_ZOOM,
        self.browser.serviceBrowserZoom(self.browser.selectedService) + BROWSER_ZOOM_STEP
      );
      self.browser.applyBrowserZoom();
      self.setStatus("Browser zoom: " + String(Math.round(self.browser.selectedService.browserZoom * 100)) + "%.");
    });

    self.zoomOutButton.addEventListener("click", function () {
      if (!self.browser.selectedService) {
        return;
      }

      self.browser.selectedService.browserZoom = Math.max(
        MIN_BROWSER_ZOOM,
        self.browser.serviceBrowserZoom(self.browser.selectedService) - BROWSER_ZOOM_STEP
      );
      self.browser.applyBrowserZoom();
      self.setStatus("Browser zoom: " + String(Math.round(self.browser.selectedService.browserZoom * 100)) + "%.");
    });

    if (self.onlineSourcesToggle) {
      self.listen(self.onlineSourcesToggle, "click", self.toggleOnlineSources);
    }

    if (self.primaryGoogleAiToggle) {
      self.listen(self.primaryGoogleAiToggle, "click", self.togglePrimaryGoogleAi);
    }

    if (self.tashkeelToggle) {
      self.listen(self.tashkeelToggle, "click", self.toggleTashkeel);
    }
    for (const [language, button] of self.cjkLanguageButtons) {
      if (button) self.listen(button, "click", () => void self.switchCjkLanguage(language));
    }

    if (self.translitZoomInButton) {
      self.translitZoomInButton.addEventListener("click", function () {
        self.updateTranslitFontSize(TRANSLIT_FONT_SIZE_STEP);
      });
    }

    if (self.translitZoomOutButton) {
      self.translitZoomOutButton.addEventListener("click", function () {
        self.updateTranslitFontSize(-TRANSLIT_FONT_SIZE_STEP);
      });
    }

    self.listen(self.historyToggle, "click", function () {
      self.setHistoryOpen(self.historyList.hidden);
      if (!self.historyList.hidden) void self.refreshHistory();
    });
    if (self.historySearch) {
      self.listen(self.historySearch, "input", self.renderHistoryRows);
      if (self.historyTransliterations) {
        self.listen(self.historyTransliterations, "change", () => {
          self.renderHistoryRows();
          AynAyn.rawApi.storage.local.set({
            historyIncludeTransliterations: self.historyTransliterations.checked
          }).catch(error => self.setStatus("Unable to save history search setting: " + error.message));
        });
      }
      const tabs = self.historyTabs;
      for (const [index, [filter, tab]] of tabs.entries()) {
        if (!tab) continue;
        self.listen(tab, "click", () => self.setHistoryFilter(filter));
        self.listen(tab, "keydown", event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
            (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
          self.setHistoryFilter(tabs[next][0]);
          tabs[next][1].focus();
        });
      }
    }
    if (self.historyDeleteDialog) self.listen(self.historyDeleteDialog, "keydown", event => {
      if (event.key === "Escape") event.stopPropagation();
    });
    if (self.historyCurrentStar) self.listen(self.historyCurrentStar, "click", () => {
      void self.toggleCurrentHistoryStar();
    });
    self.listen(self.historyCurrentSource, "click", function () {
      self.setHistoryOpen(false);
      void self.openHistorySource(self.activeLookupRecord?.source?.url);
    });
    self.listen(self.window, "focus", function () {
      void self.syncChineseDictionary();
      self.refreshPreferencesAndHistory().catch(function () {
        return null;
      });
    });

    self.listen(self.window, "resize", function () {
      self.measureHistoryHeight();
      self.layout.scheduleServiceStripLayout();
    });

    self.listen(self.window, "load", function () {
      self.layout.scheduleServiceStripLayout();
    });

    if (typeof ResizeObserver !== "undefined" && self.tabCaptionsBox) {
      const captionsResizeObserver = new ResizeObserver(function () {
        self.layout.scheduleServiceStripLayout();
      });
      self.cleanups.push(() => captionsResizeObserver.disconnect());
      captionsResizeObserver.observe(self.tabCaptionsBox);
      if (self.lookupPanel) {
        captionsResizeObserver.observe(self.lookupPanel);
      }
      if (self.resultLayoutRoot) {
        captionsResizeObserver.observe(self.resultLayoutRoot);
      }
      if (self.translitPane) {
        captionsResizeObserver.observe(self.translitPane);
      }
      if (self.dictVBox) {
        captionsResizeObserver.observe(self.dictVBox);
      }
      if (self.dictBrowserShell) {
        captionsResizeObserver.observe(self.dictBrowserShell);
      }
      if (self.resultWindowShell) {
        captionsResizeObserver.observe(self.resultWindowShell);
      }
    }

    self.listen(self.window, "keydown", function (event) {
      if (event.key === "Escape") {
        if (event.defaultPrevented) {
          return;
        }
        event.preventDefault();
        if (self.historyTooltip.dismiss()) return;
        if (!self.historyList.hidden) {
          self.setHistoryOpen(false, true);
          return;
        }
        self.closeCurrentView();
      }
    });

    const onStorageChanged = function (changes, areaName) {
      if (areaName === "sync" && changes.preferences) {
        self.applyPreferences(AynAyn.normalizePreferences(changes.preferences.newValue));
        return;
      }

      if (areaName !== "local") {
        return;
      }

      if (changes.lookupHistoryRevision) void self.refreshHistory();
      if (changes.historyIncludeTransliterations && self.historyTransliterations) {
        const checked = changes.historyIncludeTransliterations.newValue === true;
        if (self.historyTransliterations.checked !== checked) {
          self.historyTransliterations.checked = checked;
          self.renderHistoryRows();
        }
      }

      if (!changes.currentLookup || !changes.currentLookup.newValue) {
        return;
      }

      if (changes.currentLookup.newValue.updatedAt === self.currentLookupStamp) {
        return;
      }

      self.activateTab("main", "lookup-panel");
      self.currentLookupStamp = changes.currentLookup.newValue.updatedAt || "";
      self.applyLookupRecord(changes.currentLookup.newValue, "", { remember: true }).catch(function () {
        return null;
      });
    };
    AynAyn.rawApi.storage.onChanged.addListener(onStorageChanged);
    self.cleanups.push(() => AynAyn.rawApi.storage.onChanged.removeListener?.(onStorageChanged));

    // Providers can take much longer than the host timeout. The UI is now
    // ready to receive subsequent lookups even while the first one runs.
    if (self.isHostedResult()) {
      AynAyn.rawApi.runtime.sendMessage({type: "aynayn-host-ready"}).catch(() => {});
    }
    const lookup = await AynAyn.loadLookup();
    if (self.disposed) return;
    if (lookup && lookup.text) {
      self.currentLookupStamp = lookup.updatedAt || "";
      await self.applyLookupRecord(lookup, "Last captured lookup");
      return;
    }

    self.clearLookupView("Select text in a page to begin, or use the search popup when nothing is selected.");
  }
  dispose() {
    clearInterval(this.resourceProgressTimer);
    this.clearChineseResource();
    this.resourceAnalysis?.requirement.dispose();
    this.lookupProgressRunId += 1;
    this.historyTooltip?.dispose();
    this.sandhi?.dispose();
    this.morphology?.dispose();
    this.translit?.dispose();
    this.browser?.dispose();
    this.layout?.dispose();
    super.dispose();
  }

}
