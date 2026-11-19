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

export class SandhiPanel extends ResultComponent {
  constructor({ document = globalThis.document, getPreferences, onWordLookup, isLookupCurrent, suggest = sanskritSandhiSuggestions, buildModel = AynAynProviders.buildModel } = {}) {
    super(document);
    const self = this;
    self.sandhiPanel = self.document.getElementById("sanskrit-sandhi");
    self.sandhiSplits = self.document.getElementById("sanskrit-sandhi-splits");
    self.models = [];
    self.activePart = null;
    self.revision = 0;
    Object.assign(self, { getPreferences, onWordLookup, isLookupCurrent, suggest, buildModel });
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

  renderSandhiSuggestions() {
    const self = this;
    if (!self.models.length) return;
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
    const items = self.models.map((split, splitIndex) => {
      const item = self.document.createElement("li");
      item.innerHTML = prepareTransliteratedContent(split, false, displayPreferences);
      for (const node of item.querySelectorAll(".translit-word")) {
        const partId = Number(node.getAttribute("data-part-id"));
        const part = split.parts.find(candidate => candidate.id === partId);
        if (!part) continue;

        const activate = () => {
          self.activePart = { splitIndex, partId };
          self.updateActiveSandhiPart();
          self.onWordLookup(part, split, "Sanskrit sandhi", {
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
    self.sandhiSplits.replaceChildren(...items);
    self.updateActiveSandhiPart();
    self.sandhiPanel.hidden = false;
  }

  async showSandhiSuggestions(model, progressRunId) {
    const self = this;
    if (!self.sandhiPanel || !self.sandhiSplits || !self.isLookupCurrent(model, progressRunId)) return;
    const revision = ++self.revision;
    const suggestions = await self.suggest(model.sanskritSandhiInput);
    if (revision !== self.revision || !self.isLookupCurrent(model, progressRunId) || !suggestions.length) return;

    const displayPreferences = { ...self.getPreferences(), translate: false, showUnicode: false };
    const context = model.contextLanguageInfo || model.languageInfo;
    self.models = suggestions.map(words => self.buildModel(
      words.join(" "), displayPreferences, null, context
    ));
    self.renderSandhiSuggestions();
  }
  dispose() { this.clearSandhiSuggestions(); super.dispose(); }

}
