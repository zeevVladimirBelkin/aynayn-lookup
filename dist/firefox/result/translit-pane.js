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
import { prepareCjkTransliteration } from "../lex/cjk.js";
import { segmentSourceParts } from "../lex/alifAlef.js";
import { prepareHindiTransliteration } from "../lex/hi/hindi.js";
import { refreshTashkeelParts } from "../lex/tashkeel/refresh.js";
import { prepareArabicReading } from "../lex/tashkeel/inference/prepare.js";
import { normalizeTranslitDisplayMode, prepareTransliteratedContent } from "./translit-markup.js";
import { normalizeTranslitFontSize, translitDisplayModeChanged } from "./preferences.js";
import { ResultComponent } from "./component.js";

export class TranslitPane extends ResultComponent {
  constructor({ document = globalThis.document, getPreferences, onWordLookup, onDisplayRefreshed } = {}) {
    super(document);
    const self = this;
    self.resultFrame = self.document.getElementById("result-frame");
    self.model = null;
    self.activePartId = null;
    self.pendingMarkup = "";
    Object.assign(self, { getPreferences, onWordLookup, onDisplayRefreshed });
  }

  frameDocument() {
    const self = this;
    if (!self.resultFrame) {
      return null;
    }
    return self.resultFrame.contentDocument || (self.resultFrame.contentWindow ? self.resultFrame.contentWindow.document : null);
  }

  getResultContainer() {
    const self = this;
    const doc = self.frameDocument();
    return doc ? doc.getElementById("container") : null;
  }

  applyTranslitFontSize() {
    const self = this;
    const container = self.getResultContainer();
    if (!container) {
      return;
    }

    container.style.fontSize = String(
      normalizeTranslitFontSize(self.getPreferences() && self.getPreferences().translitFontSize)
    ) + "px";
  }

  clearActivePartState() {
    const self = this;
    self.activePartId = null;
    const container = self.getResultContainer();
    if (!container) {
      return;
    }

    for (const element of container.querySelectorAll(".translit-word")) {
      element.classList.remove("is-active");
    }
  }

  markActivePart(partId, revealContext = false) {
    const self = this;
    self.clearActivePartState();
    self.activePartId = partId;

    const container = self.getResultContainer();
    if (!container) {
      return;
    }

    const activeNodes = container.querySelectorAll(
      "[data-part-id=\"" + String(partId) + "\"]"
    );
    for (const activeNode of activeNodes) {
      activeNode.classList.add("is-active");
    }
    if (revealContext && activeNodes[0]) self.keepWordVisible(activeNodes[0], true);
  }

  keepWordVisible(word, revealContext = false) {
    if (!word.isConnected || !word.classList.contains("is-active")) return;
    const scroller = this.frameDocument()?.scrollingElement;
    const viewportHeight = this.resultFrame?.clientHeight;
    if (!scroller || !viewportHeight) return;

    const target = revealContext ? word.closest(".translit-pair") || word : word;
    const { top, bottom } = target.getBoundingClientRect();
    if (revealContext && (top < 0 || bottom > viewportHeight)) {
      const spaceAroundWord = Math.max(0, viewportHeight - (bottom - top));
      scroller.scrollTop += Math.round(top - spaceAroundWord / 2);
    } else if (top < 0 && bottom <= viewportHeight) {
      scroller.scrollTop += Math.floor(top);
    } else if (top > 0 && bottom > viewportHeight) {
      scroller.scrollTop += Math.ceil(Math.min(top, bottom - viewportHeight));
    }
  }

  attachPartHandlers() {
    const self = this;
    const container = self.getResultContainer();
    if (!container || !self.model) {
      return;
    }

    for (const node of container.querySelectorAll(".translit-word")) {
      const partId = Number(node.getAttribute("data-part-id"));
      const part = self.model.parts.find(function (candidate) {
        return candidate.id === partId;
      });

      if (!part) {
        continue;
      }

      node.addEventListener("click", function () {
        self.markActivePart(partId);
        self.onWordLookup(part, self.model, "Derived from word breakdown", {
          onOnlineSourcesOpened: () => self.keepWordVisible(node)
        });
      });
    }
  }

  setResultContent(markup) {
    const self = this;
    self.pendingMarkup = markup || "";

    const container = self.getResultContainer();
    if (!container) {
      return;
    }

    container.innerHTML = self.pendingMarkup;
    self.applyTranslitFontSize();
    self.attachPartHandlers();
    if (self.activePartId !== null) {
      self.markActivePart(self.activePartId, true);
    }
  }

  // Rebuild only local clickable boundaries. Unchanged source spans retain
  // their existing readings and metadata (including mixed Semitic text).
  resegmentCjk(language, preferences, { preserveLanguage = false } = {}) {
    const model = this.model;
    const source = model.parts.map(part => part.src).join("");
    const segments = segmentSourceParts(source, false, { ...preferences, cjkLanguage: language });
    if (segments.map(part => part.src).join("") !== source) return false;
    const spans = new Map();
    let offset = 0;
    for (const part of model.parts) {
      spans.set(offset, part);
      offset += part.src.length;
    }
    let activePartId = null;
    const oldReadings = model.tashkeelReadings;
    const tashkeelReadings = oldReadings ? new Map() : oldReadings;
    if (oldReadings?.provenance) tashkeelReadings.provenance = new Map();
    offset = 0;
    const parts = segments.map((segment, id) => {
      const old = spans.get(offset);
      offset += segment.src.length;
      if (old?.src === segment.src && old.isword === segment.isword) {
        if (old.id === this.activePartId) activePartId = id;
        if (oldReadings?.has(old.id)) tashkeelReadings.set(id, oldReadings.get(old.id));
        if (oldReadings?.provenance?.has(old.id)) tashkeelReadings.provenance.set(id, oldReadings.provenance.get(old.id));
        return { ...old, id };
      }
      return { ...segment, id, trans: segment.src };
    });
    this.clearActivePartState();
    this.model = { ...model, cjkLanguage: preserveLanguage ? model.cjkLanguage : language,
      parts, tashkeelReadings, wordCount: parts.filter(part => part.isword).length };
    this.activePartId = activePartId;
    const scroller = this.frameDocument()?.scrollingElement;
    const top = scroller?.scrollTop, left = scroller?.scrollLeft;
    this.setResultContent(prepareTransliteratedContent(this.model, true, preferences));
    if (scroller) { scroller.scrollTop = top; scroller.scrollLeft = left; }
    return true;
  }

  async refreshTranslitPaneForDisplayMode(harakatChanged = false, readingChanged = false) {
    const self = this;
    const previousModel = self.model;
    if (!previousModel) return;
    const basePreferences = self.getPreferences();
    const selectedPreferences = previousModel.cjkLanguage ? { ...basePreferences, cjkLanguage: previousModel.cjkLanguage } : basePreferences;
    // A pronunciation change must rebuild the cached Hebrew rendition as well
    // as Smart Latin. Reuse the current MSA tashkeel predictions, if available.
    const model = harakatChanged ? refreshTashkeelParts(previousModel, selectedPreferences) :
      readingChanged ? refreshTashkeelParts(previousModel, selectedPreferences, previousModel.tashkeelReadings) :
      previousModel;
    if (model !== previousModel) {
      // Show the statistical reading while Rawi prepares the contextual reading.
      self.model = model;
      self.setResultContent(prepareTransliteratedContent(model, true, selectedPreferences));
    }
    const preparations = [prepareArabicReading(model, selectedPreferences)];
    if (normalizeTranslitDisplayMode(selectedPreferences?.translitDisplayMode) !== "original") {
      preparations.push(
        prepareCjkTransliteration(model.wordContext?.text || model.input, selectedPreferences),
        prepareHindiTransliteration(model.input, selectedPreferences)
      );
    }
    const [displayModel] = await Promise.all(preparations);
    const currentPreferences = self.getPreferences();
    if (model === self.model && !translitDisplayModeChanged(basePreferences, currentPreferences)) {
      self.model = displayModel;
      self.setResultContent(prepareTransliteratedContent(displayModel, true, currentPreferences));
      self.onDisplayRefreshed();
    }
  }
  dispose() { this.model = null; this.pendingMarkup = ""; super.dispose(); }

}
