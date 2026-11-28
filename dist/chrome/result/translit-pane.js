/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { prepareJapaneseTransliteration } from "../lex/ja/japanese.js";
import { prepareHindiTransliteration } from "../lex/hi/hindi.js";
import { refreshTashkeelParts } from "../lex/tashkeel/refresh.js";
import { prepareRawiTashkeel } from "../lex/tashkeel/rawi/prepare.js";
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

  markActivePart(partId) {
    const self = this;
    self.clearActivePartState();
    self.activePartId = partId;

    const container = self.getResultContainer();
    if (!container) {
      return;
    }

    for (const activeNode of container.querySelectorAll(
      "[data-part-id=\"" + String(partId) + "\"]"
    )) {
      activeNode.classList.add("is-active");
    }
  }

  keepWordVisible(word) {
    if (!word.isConnected || !word.classList.contains("is-active")) return;
    const scroller = this.frameDocument()?.scrollingElement;
    const viewportHeight = this.resultFrame?.clientHeight;
    if (!scroller || !viewportHeight) return;

    const { top, bottom } = word.getBoundingClientRect();
    if (top < 0 && bottom <= viewportHeight) {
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
      self.markActivePart(self.activePartId);
    }
  }

  async refreshTranslitPaneForDisplayMode(harakatChanged = false) {
    const self = this;
    const previousModel = self.model;
    if (!previousModel) return;
    const selectedPreferences = self.getPreferences();
    const model = harakatChanged ? refreshTashkeelParts(previousModel, selectedPreferences) : previousModel;
    if (model !== previousModel) {
      // Show the statistical reading while Rawi prepares the contextual reading.
      self.model = model;
      self.setResultContent(prepareTransliteratedContent(model, true, selectedPreferences));
    }
    const preparations = [prepareRawiTashkeel(model, selectedPreferences)];
    if (normalizeTranslitDisplayMode(selectedPreferences?.translitDisplayMode) !== "original") {
      preparations.push(
        prepareJapaneseTransliteration(model.input, selectedPreferences),
        prepareHindiTransliteration(model.input, selectedPreferences)
      );
    }
    const [displayModel] = await Promise.all(preparations);
    const currentPreferences = self.getPreferences();
    if (model === self.model && !translitDisplayModeChanged(selectedPreferences, currentPreferences)) {
      self.model = displayModel;
      self.setResultContent(prepareTransliteratedContent(displayModel, true, currentPreferences));
      self.onDisplayRefreshed();
    }
  }
  dispose() { this.model = null; this.pendingMarkup = ""; super.dispose(); }

}
