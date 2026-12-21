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
import * as AynAynProviders from "../providers/providers.js";
import { sanskritSandhiSuggestions, sanskritSplitComparisonKey } from "../lex/devanagari/devanagari-lookup.js";
import { normalizeTranslitDisplayMode, prepareTransliteratedContent } from "./translit-markup.js";
import { ResultComponent } from "./component.js";
import { ResourceDownloadPrompt } from "../resource-download.js";

export class SandhiPanel extends ResultComponent {
  constructor({ document = globalThis.document, getPreferences, onWordLookup, isLookupCurrent,
    suggest = sanskritSandhiSuggestions, expand, buildModel = AynAynProviders.buildModel,
    panelId = "sanskrit-sandhi", label = "Sanskrit sandhi", onSuggestionsReady } = {}) {
    super(document);
    const self = this;
    self.sandhiPanel = self.document.getElementById(panelId);
    self.sandhiSplits = self.document.getElementById(panelId + "-splits");
    self.models = [];
    self.activePart = null;
    self.selectedComponent = null;
    self.restoredQuery = null;
    self.panelId = panelId;
    self.revision = 0;
    self.downloadPrompt = new ResourceDownloadPrompt({
      document, container:self.sandhiSplits, itemTag:"li",
      resourceName:"Sanskrit sandhi dataset", resourceType:"dataset", downloadLabel:"Download the index of Sanskrit word forms",
      onVisibility: visible => { if (self.sandhiPanel) self.sandhiPanel.hidden = !visible; }
    });
    Object.assign(self, { getPreferences, onWordLookup, isLookupCurrent, suggest, expand, buildModel, label });
    self.onSuggestionsReady = onSuggestionsReady ?? self.renderSandhiSuggestions;
  }

  clearSandhiSuggestions() {
    const self = this;
    self.revision += 1;
    self.models = [];
    self.activePart = null;
    self.selectedComponent = null;
    self.restoredQuery = null;
    self.downloadPrompt.reset();
    if (self.sandhiPanel) self.sandhiPanel.hidden = true;
    self.sandhiSplits?.replaceChildren();
  }

  renderDownloadPrompt(state, onDownload) {
    if (!this.models.length) this.downloadPrompt.render(state,onDownload);
  }

  clearComponentSelection() {
    this.activePart = null;
    this.selectedComponent = null;
    this.restoredQuery = null;
    this.updateActiveSandhiPart();
  }

  restoreActiveComponent(visibleModels, supplementalLemmas) {
    const selection = this.selectedComponent;
    this.activePart = null;
    if (selection && selection.panelId !== this.panelId) return;
    const exact = [], fallback = [];
    for (const [splitIndex, {model, displayWords, comparisonKey}] of visibleModels.entries()) {
      const parts = model.parts.filter(part => part.isword);
      for (const [position, entry] of displayWords.entries()) {
        const part = parts[position];
        if (!part) continue;
        const active = {splitIndex, partId: part.id};
        if (selection && selection.comparisonKey === comparisonKey &&
            selection.position === position && selection.form === entry.form) exact.push(active);
        if (this.restoredQuery && [entry.lookupForm ?? entry.form,
            supplementalLemmas.get(comparisonKey)?.[entry.rootIndex]].includes(this.restoredQuery)) fallback.push(active);
      }
    }
    this.activePart = exact.length === 1 ? exact[0] : fallback.length === 1 ? fallback[0] : null;
  }

  updateActiveSandhiPart() {
    const self = this;
    const selectedSplit = self.activePart && self.sandhiSplits.children[self.activePart.splitIndex];
    for (const node of self.sandhiSplits.querySelectorAll(".translit-word")) {
      const active = Boolean(selectedSplit?.contains(node) &&
        Number(node.getAttribute("data-part-id")) === self.activePart.partId);
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-pressed", String(active));
    }
  }

  renderSandhiSuggestions({ exclude = [], addLemmasFrom = [] } = {}) {
    const self = this;
    if (!self.models.length) return;
    const excluded = new Set(exclude.map(({ comparisonKey }) => comparisonKey));
    const supplementalLemmas = new Map(addLemmasFrom.map(({ comparisonKey, forms, lookupForms }) =>
      [comparisonKey, forms.map(form => {
        const lemma = lookupForms.get(form);
        return lemma === form ? undefined : lemma;
      })]));
    const showIso = self.getPreferences()?.translitDevanagari !== false &&
      normalizeTranslitDisplayMode(self.getPreferences()?.translitDisplayMode) !== "original";
    const displayPreferences = {
      ...self.getPreferences(),
      translitDisplayMode: showIso ? "combined" : "original",
      translitTarget: "latin",
      smartLatin: false,
      devanagariReading: false,
      devanagariIso: true
    };
    const visibleModels = self.models.filter(({ comparisonKey }) => !excluded.has(comparisonKey));
    self.restoreActiveComponent(visibleModels, supplementalLemmas);
    const items = visibleModels.map(({ model: split, displayWords, comparisonKey, sourceContext }, splitIndex) => {
      const item = self.document.createElement("li");
      item.innerHTML = prepareTransliteratedContent(split, false, displayPreferences);
      const lemmas = supplementalLemmas.get(comparisonKey);
      const positions = new Map(split.parts.filter(part => part.isword).map((part, index) => [part.id, index]));
      const linkedParts = new Set();
      for (const node of item.querySelectorAll(".translit-word")) {
        const partId = Number(node.getAttribute("data-part-id"));
        const part = split.parts.find(candidate => candidate.id === partId);
        if (!part) continue;

        const activate = lookupForm => {
          const selection = { panelId: self.panelId, comparisonKey, position: positions.get(partId), form: part.src };
          self.selectedComponent = selection;
          self.restoredQuery = null;
          self.activePart = { splitIndex, partId };
          self.updateActiveSandhiPart();
          self.onWordLookup(part, split, self.label, {
            contextLanguageInfo: split.contextLanguageInfo,
            lookupForm,
            sandhiContext: { ...sourceContext, sandhiSelection: selection },
            preserveSandhiSuggestions: true
          });
        };
        const entry = displayWords[positions.get(partId)];
        const activatePart = () => activate(entry?.lookupForm);
        node.tabIndex = 0;
        node.setAttribute("role", "button");
        node.addEventListener("click", activatePart);
        node.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activatePart();
          }
        });
        const lemma = lemmas?.[entry?.rootIndex];
        if (lemma && lemma !== part.src && !linkedParts.has(partId)) {
          linkedParts.add(partId);
          const link = self.document.createElement("a");
          link.href = "#";
          link.textContent = lemma;
          link.title = "Lemma";
          link.addEventListener("click", event => {
            event.preventDefault();
            activate(lemma);
          });
          const anchor = node.closest(".translit-pair") ?? node;
          anchor.after(" → ", link);
        }
      }
      return item;
    });
    self.downloadPrompt.reset();
    self.sandhiSplits.replaceChildren(...items);
    self.updateActiveSandhiPart();
    self.sandhiPanel.hidden = !items.length;
  }

  async showSandhiSuggestions(model, progressRunId, attestedOnly = false, wordContext = model.wordContext) {
    const self = this;
    if (!self.sandhiPanel || !self.sandhiSplits || !self.isLookupCurrent(model, progressRunId)) return;
    const revision = ++self.revision;
    const input = wordContext?.sandhiInput ?? model.sanskritSandhiInput;
    const contextText = wordContext?.text ?? model.input ?? input ?? "";
    const sourcePart = model.parts?.find(part => part.isword);
    const sourceContext = wordContext?.sandhiInput ? wordContext : {
      text: contextText, partIndex: wordContext?.partIndex ?? sourcePart?.id ?? 0,
      sourceWord: wordContext?.word ?? sourcePart?.src ?? model.input ?? input,
      sandhiInput: input
    };
    const suggestions = await self.suggest(input, { attestedOnly, contextText });
    if (revision !== self.revision || !self.isLookupCurrent(model, progressRunId) || !suggestions.length) return;

    const displayPreferences = { ...self.getPreferences(), translate: false, showUnicode: false };
    const context = model.contextLanguageInfo || model.languageInfo;
    const isCurrent = () => revision === self.revision && self.isLookupCurrent(model, progressRunId);
    const models = [];
    for (const words of suggestions) {
      const forms = words.map(word => word.form ?? word);
      const expanded = self.expand ? await self.expand(words, {
        input, contextText, isCurrent
      }).catch(() => words) : words;
      if (!isCurrent()) return;
      const displayWords = [];
      function format(word, rootIndex) {
        const form = word.form ?? word;
        displayWords.push({ form, lookupForm: word.lookupForm, rootIndex });
        return form + (word.children?.length ? " (" + word.children.map(child => format(child)).join(" ") + ")" : "");
      }
      const display = expanded.map(format).join(" ");
      models.push({
        model: self.buildModel(display, displayPreferences, null, context),
        forms, comparisonKey: sanskritSplitComparisonKey(forms), displayWords, sourceContext,
        lookupForms: new Map(words.filter(word => word.lookupForm).map(word => [word.form, word.lookupForm]))
      });
    }
    if (!isCurrent()) return;
    self.models = models;
    self.selectedComponent = wordContext?.sandhiSelection ?? null;
    self.restoredQuery = wordContext?.sandhiInput ? model.input : null;
    self.onSuggestionsReady();
    return true;
  }
  dispose() { this.clearSandhiSuggestions(); super.dispose(); }

}
