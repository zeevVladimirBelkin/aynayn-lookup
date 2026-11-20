/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import * as AynAynProviders from "../providers/providers.js";
import { sanskritSandhiSuggestions } from "../lex/devanagari/devanagari-lookup.js";
import { normalizeTranslitDisplayMode, prepareTransliteratedContent } from "./translit-markup.js";
import { ResultComponent } from "./component.js";

const VISARGA_BEFORE_STOP = { च: "श्", छ: "श्", ट: "ष्", ठ: "ष्", त: "स्", थ: "स्" };
const DEVANAGARI_CONSONANT = /^[क-हक़-य़]$/u;

function splitComparisonKey(forms) {
  return forms.map((form, index) => {
    const onset = forms[index + 1]?.[0] ?? "";
    if (form.endsWith("म्") && DEVANAGARI_CONSONANT.test(onset)) {
      return form.slice(0, -2) + "ं";
    }
    const ending = VISARGA_BEFORE_STOP[onset];
    return ending && form.endsWith("ः") ? form.slice(0, -1) + ending : form;
  }).join(" ");
}

export class SandhiPanel extends ResultComponent {
  constructor({ document = globalThis.document, getPreferences, onWordLookup, isLookupCurrent,
    suggest = sanskritSandhiSuggestions, buildModel = AynAynProviders.buildModel,
    panelId = "sanskrit-sandhi", label = "Sanskrit sandhi", onSuggestionsReady } = {}) {
    super(document);
    const self = this;
    self.sandhiPanel = self.document.getElementById(panelId);
    self.sandhiSplits = self.document.getElementById(panelId + "-splits");
    self.models = [];
    self.activePart = null;
    self.revision = 0;
    Object.assign(self, { getPreferences, onWordLookup, isLookupCurrent, suggest, buildModel, label });
    self.onSuggestionsReady = onSuggestionsReady ?? self.renderSandhiSuggestions;
  }

  clearSandhiSuggestions() {
    const self = this;
    self.revision += 1;
    self.models = [];
    self.activePart = null;
    if (self.sandhiPanel) self.sandhiPanel.hidden = true;
    self.sandhiSplits?.replaceChildren();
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
    const items = visibleModels.map(({ model: split, lookupForms, comparisonKey }, splitIndex) => {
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
          self.activePart = { splitIndex, partId };
          self.updateActiveSandhiPart();
          self.onWordLookup(part, split, self.label, {
            contextLanguageInfo: split.contextLanguageInfo,
            lookupForm,
            preserveSandhiSuggestions: true
          });
        };
        const activatePart = () => activate(lookupForms.get(part.src));
        node.tabIndex = 0;
        node.setAttribute("role", "button");
        node.addEventListener("click", activatePart);
        node.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activatePart();
          }
        });
        const lemma = lemmas?.[positions.get(partId)];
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
    self.sandhiSplits.replaceChildren(...items);
    self.updateActiveSandhiPart();
    self.sandhiPanel.hidden = !items.length;
  }

  async showSandhiSuggestions(model, progressRunId, attestedOnly = false) {
    const self = this;
    if (!self.sandhiPanel || !self.sandhiSplits || !self.isLookupCurrent(model, progressRunId)) return;
    const revision = ++self.revision;
    const suggestions = await self.suggest(model.sanskritSandhiInput, {
      attestedOnly,
      contextText: model.wordContext?.text ?? model.input ?? ""
    });
    if (revision !== self.revision || !self.isLookupCurrent(model, progressRunId) || !suggestions.length) return;

    const displayPreferences = { ...self.getPreferences(), translate: false, showUnicode: false };
    const context = model.contextLanguageInfo || model.languageInfo;
    self.models = suggestions.map(words => {
      const forms = words.map(word => word.form ?? word);
      return {
        model: self.buildModel(forms.join(" "), displayPreferences, null, context),
        forms, comparisonKey: splitComparisonKey(forms),
        lookupForms: new Map(words.filter(word => word.lookupForm).map(word => [word.form, word.lookupForm]))
      };
    });
    self.onSuggestionsReady();
    return true;
  }
  dispose() { this.clearSandhiSuggestions(); super.dispose(); }

}
