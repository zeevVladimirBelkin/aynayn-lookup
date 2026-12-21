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
import { AynAyn } from "../common-module.js";
import { segmentSourceParts } from "../lex/alifAlef.js";
import { prepareJapaneseSegmentation } from "../lex/ja/japanese.js";
import { ResultComponent } from "./component.js";

export class HistoryTooltip extends ResultComponent {
  constructor(document, historyList) {
    super(document);
    this.element = document.getElementById("history-tooltip");
    this.historyList = historyList;
    this.entries = new WeakMap();
    this.request = null;
    this.listen(document, "pointerover", this.onPointerOver);
    this.listen(document, "pointerout", this.onPointerOut);
    this.listen(document, "pointerdown", event => {
      if (!this.element.contains(event.target)) this.dismiss();
    });
    this.listen(document, "focusin", event => {
      if (event.target.matches(":focus-visible")) this.schedule(event.target, 0);
    });
    this.listen(document, "focusout", ({ target }) => {
      if (target === this.request?.trigger && !target.matches(":hover") && !this.element.matches(":hover")) {
        this.dismiss();
      }
    });
    this.listen(historyList, "scroll", this.position);
    this.listen(this.window, "resize", this.position);
    this.listen(this.window, "blur", this.dismiss);
  }

  registerWord(trigger, text, wordContext) {
    if (wordContext?.text && wordContext.text !== text) {
      this.entries.set(trigger, { text, wordContext });
      trigger.title = "";
    } else {
      this.entries.delete(trigger);
    }
  }

  registerSource(trigger, url, title) {
    if (url) {
      this.entries.set(trigger, { url, title });
    } else {
      this.entries.delete(trigger);
    }
  }

  onPointerOver({ target, relatedTarget, pointerType }) {
    if (pointerType === "touch") return;
    if (this.element.contains(target)) {
      this.window.clearTimeout(this.hideTimer);
      return;
    }
    const trigger = target.closest("button");
    if (trigger && !trigger.contains(relatedTarget)) this.schedule(trigger, 250);
  }

  onPointerOut({ target, relatedTarget }) {
    const trigger = this.request?.trigger;
    if (!trigger || trigger.matches(":focus-visible") ||
        !(trigger.contains(target) || this.element.contains(target)) ||
        trigger.contains(relatedTarget) || this.element.contains(relatedTarget)) return;
    if (this.element.hidden) {
      this.dismiss();
    } else {
      this.hideTimer = this.window.setTimeout(this.dismiss, 140);
    }
  }

  schedule(trigger, delay) {
    const entry = this.entries.get(trigger);
    if (!entry) return;
    this.window.clearTimeout(this.hideTimer);
    if (trigger === this.request?.trigger) return;
    this.dismiss();
    const request = { trigger, ...entry };
    this.request = request;
    this.showTimer = this.window.setTimeout(() => {
      this.show(request).catch(() => {
        if (this.request === request) this.dismiss();
      });
    }, delay);
  }

  sourceContent(url, title) {
    const name = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
    const address = this.document.createElement("bdi");
    address.dir = "ltr";
    address.textContent = url;
    if (!name) return [address];
    const heading = this.document.createElement("span");
    heading.className = "history-tooltip-title";
    heading.textContent = name;
    return [heading, this.document.createElement("br"), address];
  }

  wordContent(text, wordContext) {
    const passage = AynAyn.normalizeText(wordContext.text);
    const { partIndex } = wordContext;
    const parts = segmentSourceParts(passage);
    const selected = parts[partIndex];
    if (selected?.isword && AynAyn.normalizeText(selected.src) === (wordContext.sandhiInput ? wordContext.sourceWord : text)) {
      const highlight = this.document.createElement("mark");
      highlight.textContent = selected.src;
      const before = parts.slice(0, partIndex).map(part => part.src).join("");
      const after = parts.slice(partIndex + 1).map(part => part.src).join("");
      return [before, highlight, after];
    }
    return [passage];
  }

  async show(request) {
    const { trigger, text, wordContext, url, title } = request;
    if (wordContext) await prepareJapaneseSegmentation(wordContext.text);
    if (this.request !== request || !trigger.isConnected) return;

    const content = url ? this.sourceContent(url, title) : this.wordContent(text, wordContext);
    this.element.replaceChildren(...content);
    this.element.hidden = false;
    trigger.setAttribute("aria-describedby", this.element.id);
    this.position();
    this.element.scrollTop = 0;
    const highlight = this.element.querySelector("mark");
    if (highlight && !this.element.hidden) {
      // Scroll the preview itself so the word is visible even in a long passage.
      const { top, height } = highlight.getBoundingClientRect();
      this.element.scrollTop = top - this.element.getBoundingClientRect().top +
        (height - this.element.clientHeight) / 2;
    }
  }

  position() {
    if (this.element.hidden) return;
    const { trigger } = this.request;
    const anchor = trigger.getBoundingClientRect();
    if (!anchor.height) {
      this.dismiss();
      return;
    }
    if (this.historyList.contains(trigger)) {
      const list = this.historyList.getBoundingClientRect();
      if (anchor.bottom <= list.top || anchor.top >= list.bottom) {
        this.dismiss();
        return;
      }
    }
    const margin = 8;
    const above = anchor.top - margin;
    const below = this.window.innerHeight - anchor.bottom - margin;
    const placeAbove = above >= below;
    this.element.style.maxHeight = `min(22rem, ${placeAbove ? above : below}px)`;
    const { width, height } = this.element.getBoundingClientRect();
    this.element.style.top = (placeAbove ? anchor.top - height : anchor.bottom) + "px";
    this.element.style.left = Math.max(margin, Math.min(anchor.left, this.window.innerWidth - width - margin)) + "px";
  }

  dismiss() {
    const wasVisible = !this.element.hidden;
    this.window.clearTimeout(this.showTimer);
    this.window.clearTimeout(this.hideTimer);
    this.request?.trigger.removeAttribute("aria-describedby");
    this.request = null;
    this.element.hidden = true;
    this.element.textContent = "";
    return wasVisible;
  }

  dispose() {
    this.dismiss();
    super.dispose();
  }
}
