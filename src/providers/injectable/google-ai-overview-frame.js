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
(function (global) {
  const AI_ROOT_SELECTOR = 'div[data-subtree="aimc"]';
  const SHOW_MORE_SELECTOR =
    '[aria-label="Show more AI Overview"], ' +
    '[role="button"][aria-expanded="false"][aria-controls="m-x-content"]';
  const READY_MARKER = "data-aynayn-ai-overview-ready";
  const UNAVAILABLE_MARKER = "data-aynayn-ai-overview-unavailable";
  const UNAVAILABLE_MESSAGE_SELECTOR = '[jsname="L1sC6e"]';
  const CLICK_RETRY_MS = 500;
  const CONTENT_SETTLE_MS = 2000;
  const MAX_CLICK_ATTEMPTS = 5;

  if (
    global.top === global ||
    global.location.hostname !== "www.google.com" ||
    global.location.pathname !== "/search"
  ) {
    return;
  }

  const parameters = new URLSearchParams(global.location.search);
  const query = String(parameters.get("q") || "").trim();
  const isEnglishTranslationQuery =
    /^translate\s+"/i.test(query) ||
    /^translate\s+.+\s+with extended dictionary(?: and etymology)?,\s*reply in\s+.+$/i.test(query);
  const isRussianTranslationQuery =
    /^Перевод\s+.+\s+(?:со словарём и этимологией|на русский с расширенным словарём,\s*ответь по-русски)$/iu.test(query);
  const isHebrewTranslationQuery =
    /^תרגם\s+.+\s+לעברית עם מילון מורחב(?: ואטימולוגיה)?,\s*והשב בעברית$/u.test(query);
  const isArabicTranslationQuery =
    /^(?:اكتب المقدمة والترجمة والشرح المعجمي بالكامل باللغة العربية\.\s*)?ترجم\s+.+\s+إلى العربية مع قاموس موسع(?: وشرح أصل الكلمة)?،\s*(?:وأجب بالعربية|واكتب الإجابة والشرح بالكامل باللغة العربية)$/u.test(query);
  if (!isEnglishTranslationQuery && !isRussianTranslationQuery &&
      !isHebrewTranslationQuery && !isArabicTranslationQuery) {
    return;
  }

  let clickAttempts = 0;
  let controlSettleGeneration = 0;
  let controlSettleScheduled = false;
  let observer = null;
  let pendingControl = null;
  let pendingRootText = "";
  let ready = false;
  let unavailableReported = false;
  let scrollReady = false;
  let retryGeneration = 0;
  let retryScheduled = false;
  let settleGeneration = 0;
  let settleScheduled = false;
  let expandedGoogleAiSearch = false;
  let started = false;
  let monitorPublishedAnswer = false;
  let monitorMissingPublishedAnswer = false;
  let publishedAnswer = false;
  let missingCheckScheduled = false;
  let missingGeneration = 0;

  function recoverStalledOverview(root, control) {
    // Some Google layouts finish the answer but leave their truncation controller inert.
    // Only reveal an already loaded answer in the known in-page expansion container.
    if (
      !root || !control ||
      root.getAttribute("data-complete") !== "true" ||
      control.getAttribute("aria-expanded") !== "false" ||
      control.getAttribute("aria-controls") !== "m-x-content"
    ) {
      return false;
    }
    const content = global.document.getElementById("m-x-content");
    const wrapper = content && content.parentElement;
    const controller = wrapper && wrapper.parentElement;
    const controls = control.closest(".lACQkd");
    if (
      !content || !wrapper || !controller || !content.contains(root) ||
      !wrapper.classList.contains("h7Tj7e") ||
      wrapper.classList.contains("zc75bb") ||
      controller.getAttribute("jscontroller") !== "AkrxPe" ||
      controller.getAttribute("data-trnct") !== "true" ||
      !controls || controls.parentElement !== wrapper
    ) {
      return false;
    }

    wrapper.classList.add("zc75bb");
    wrapper.style.setProperty("max-height", "none");
    wrapper.style.setProperty("min-height", "0px");
    wrapper.style.setProperty("overflow-y", "visible");
    wrapper.setAttribute("data-aynayn-ai-overview-recovered", "true");
    for (const child of wrapper.children) {
      if (child.classList.contains("RDmXvc") && child.hasAttribute("data-lhoverlay")) {
        child.style.setProperty("display", "none");
      }
    }
    controls.style.setProperty("display", "none");
    control.setAttribute("aria-expanded", "true");
    return true;
  }

  function observeManualExpansion(event) {
    if (!event.isTrusted) {
      return;
    }
    const root = global.document.querySelector(AI_ROOT_SELECTOR);
    const control = showMoreControl(root);
    if (!control || !control.contains(event.target)) {
      return;
    }
    // Give Google's own handler time to expand before attempting recovery.
    global.setTimeout(function () {
      if (
        global.document.querySelector(AI_ROOT_SELECTOR) === root &&
        showMoreControl(root) === control &&
        recoverStalledOverview(root, control)
      ) {
        markReady(root);
      }
    }, CLICK_RETRY_MS);
  }

  function showMoreControl(root) {
    if (!root || typeof root.querySelector !== "function") {
      return null;
    }
    const control = global.document.querySelector(SHOW_MORE_SELECTOR);
    if (
      !control ||
      control.disabled ||
      (typeof control.closest === "function" && control.closest("a[href]")) ||
      (typeof control.getAttribute === "function" &&
        (control.getAttribute("href") !== null ||
          control.getAttribute("aria-expanded") === "true"))
    ) {
      return null;
    }
    return control;
  }

  function elementIsVisible(element) {
    if (!element) {
      return false;
    }
    if (typeof global.getComputedStyle !== "function") {
      return true;
    }
    const style = global.getComputedStyle(element);
    return !style || (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      style.visibility !== "collapse"
    );
  }

  function normalizedUnavailableText(text) {
    let normalized = String(text || "");
    if (typeof normalized.normalize === "function") {
      normalized = normalized.normalize("NFKC");
    }
    return normalized
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function renderedTextReportsUnavailableOverview(text) {
    const normalized = normalizedUnavailableText(text);
    const overviewPhrase = "ai overview";
    let overviewIndex = normalized.indexOf(overviewPhrase);
    while (overviewIndex >= 0) {
      const context = normalized.slice(
        Math.max(0, overviewIndex - 96),
        overviewIndex + overviewPhrase.length + 192
      );
      const generationFailed =
        /\b(?:can(?:not|'t)|could(?: not|n't)|unable to|not able to|failed to)\s+(?:generate|create)\b/.test(context) ||
        /\b(?:can(?:not|'t)|could(?: not|n't)|was(?: not|n't)|failed to)\s+be\s+(?:generated|created)\b/.test(context);
      const unavailable = /\b(?:unavailable|not available)\b/.test(context);
      const temporaryOrRetryable =
        /\b(?:right now|at this time|at the moment|temporarily|currently|try again|retry(?: again)?(?: later)?)\b/.test(context);
      if ((generationFailed || unavailable) && temporaryOrRetryable) {
        return true;
      }
      overviewIndex = normalized.indexOf(
        overviewPhrase,
        overviewIndex + overviewPhrase.length
      );
    }
    return false;
  }

  function overviewHasLanguageRefusal(root) {
    if (!overviewHasRenderedText(root)) return false;
    const text = normalizedUnavailableText(root.innerText || root.textContent || "");
    return /^ai mode (?:isn't|is not) available in this language yet[,.!]/.test(text) ||
      /^עדיין אי אפשר להשתמש במצב ai בשפה הזו[,.!]/u.test(text);
  }

  function overviewIsUnavailable(root) {
    if (!root || typeof root.querySelector !== "function") {
      return false;
    }

    const knownMessage = root.querySelector(UNAVAILABLE_MESSAGE_SELECTOR);
    if (knownMessage && elementIsVisible(knownMessage)) {
      return true;
    }

    const renderedText =
      typeof root.innerText === "string" ? root.innerText : root.textContent || "";
    return renderedTextReportsUnavailableOverview(renderedText);
  }

  function reportUnavailable(reason) {
    if (
      unavailableReported ||
      !global.parent ||
      typeof global.parent.postMessage !== "function"
    ) {
      return;
    }
    const api = global.browser || global.chrome;
    const bridgeOrigin = global.AynAynDirectFrameBridge && global.AynAynDirectFrameBridge.extensionOrigin;
    const extensionOrigin = bridgeOrigin || (
      api && api.runtime && typeof api.runtime.getURL === "function"
        ? String(api.runtime.getURL("")).replace(/\/$/, "") : ""
    );
    if (!extensionOrigin) {
      return;
    }
    unavailableReported = true;
    const message = { type: "aynayn-google-ai-overview-unavailable" };
    if (reason) message.reason = reason;
    if (reason === "language") message.url = global.location.href;
    global.parent.postMessage(message, extensionOrigin);
  }

  function markUnavailable(root, reason) {
    if (!root) {
      return;
    }
    root.removeAttribute(READY_MARKER);
    root.setAttribute(UNAVAILABLE_MARKER, "true");
    reportUnavailable(reason);
    ready = true;
    controlSettleGeneration += 1;
    retryGeneration += 1;
    settleGeneration += 1;
    settleScheduled = false;
    if (observer) {
      observer.disconnect();
    }
  }

  function showMoreIsExpanded(root) {
    if (!root || typeof root.querySelector !== "function") {
      return false;
    }
    const control = global.document.querySelector(SHOW_MORE_SELECTOR);
    return Boolean(
      control &&
      typeof control.getAttribute === "function" &&
      control.getAttribute("aria-expanded") === "true"
    );
  }

  function overviewHasRenderedText(root) {
    if (!root || !elementIsVisible(root)) return false;
    // innerText can expose a hidden Google template, including its script text.
    if (typeof root.getBoundingClientRect === "function") {
      const bounds = root.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return false;
    }
    const text = typeof root.innerText === "string"
      ? root.innerText : root.textContent || "";
    return Boolean(String(text).trim());
  }

  function markReady(root, final = true) {
    if (!overviewHasRenderedText(root)) {
      return;
    }
    publishedAnswer = true;
    if (!scrollReady) {
      scrollReady = true;
      root.setAttribute(READY_MARKER, "true");
    }
    if (!final || ready) {
      return;
    }

    ready = true;
    controlSettleGeneration += 1;
    retryGeneration += 1;
    settleGeneration += 1;
    settleScheduled = false;
    if (observer && !monitorPublishedAnswer) {
      observer.disconnect();
    }
  }

  function monitorMissingAnswer(root) {
    if (!monitorMissingPublishedAnswer || !publishedAnswer || unavailableReported) return;
    const text = root && (typeof root.innerText === "string" ? root.innerText : root.textContent);
    if (root && String(text || "").trim()) {
      missingGeneration += 1;
      missingCheckScheduled = false;
      return;
    }
    if (missingCheckScheduled) return;
    missingCheckScheduled = true;
    const generation = ++missingGeneration;
    global.setTimeout(function () {
      if (generation !== missingGeneration || unavailableReported) return;
      missingCheckScheduled = false;
      const currentRoot = global.document.querySelector(AI_ROOT_SELECTOR);
      const currentText = currentRoot && (
        typeof currentRoot.innerText === "string" ? currentRoot.innerText : currentRoot.textContent
      );
      // Google sometimes replaces a container while rendering the same answer.
      if (currentRoot && String(currentText || "").trim()) return;
      reportUnavailable("missing");
      if (observer) observer.disconnect();
    }, CONTENT_SETTLE_MS);
  }

  function scheduleSettledControlClick(root, control) {
    const rootText = String(root.textContent || "");
    if (
      controlSettleScheduled &&
      pendingControl === control &&
      pendingRootText === rootText
    ) {
      return;
    }

    controlSettleScheduled = true;
    pendingControl = control;
    pendingRootText = rootText;
    const generation = ++controlSettleGeneration;
    global.setTimeout(function () {
      if (ready || generation !== controlSettleGeneration) {
        return;
      }
      controlSettleScheduled = false;
      const currentRoot = global.document.querySelector(AI_ROOT_SELECTOR);
      const currentControl = showMoreControl(currentRoot);
      if (
        currentRoot !== root ||
        currentControl !== control ||
        String(currentRoot.textContent || "") !== rootText
      ) {
        inspectOverview();
        return;
      }

      clickAttempts += 1;
      currentControl.click();
      retryScheduled = true;
      const retry = ++retryGeneration;
      global.setTimeout(function () {
        if (ready || retry !== retryGeneration) {
          return;
        }
        retryScheduled = false;
        const latestRoot = global.document.querySelector(AI_ROOT_SELECTOR);
        const latestControl = showMoreControl(latestRoot);
        if (
          latestRoot === root &&
          latestControl === control &&
          recoverStalledOverview(latestRoot, latestControl)
        ) {
          markReady(latestRoot);
          return;
        }
        inspectOverview();
      }, CLICK_RETRY_MS);
    }, CONTENT_SETTLE_MS);
  }

  function scheduleSettledReadiness() {
    if (settleScheduled || (scrollReady && clickAttempts === 0)) {
      return;
    }
    settleScheduled = true;
    const generation = ++settleGeneration;
    global.setTimeout(function () {
      settleScheduled = false;
      if (ready || generation !== settleGeneration) {
        return;
      }
      const root = global.document.querySelector(AI_ROOT_SELECTOR);
      if (!root) {
        return;
      }
      if (expandedGoogleAiSearch && showMoreControl(root)) {
        inspectOverview();
        return;
      }
      markReady(root, !expandedGoogleAiSearch || clickAttempts > 0);
    }, CONTENT_SETTLE_MS);
  }

  function inspectOverview() {
    const root = global.document.querySelector(AI_ROOT_SELECTOR);
    monitorMissingAnswer(root);
    if (overviewHasLanguageRefusal(root)) {
      markUnavailable(root, "language");
      return;
    }
    if (ready) {
      return;
    }
    if (!root) {
      return;
    }
    if (!overviewHasRenderedText(root)) {
      if (root.getAttribute(READY_MARKER) === "true") root.removeAttribute(READY_MARKER);
      scrollReady = false;
      settleGeneration += 1;
      settleScheduled = false;
      return;
    }
    if (overviewIsUnavailable(root)) {
      markUnavailable(root);
      return;
    }
    if (
      typeof root.getAttribute === "function" &&
      root.getAttribute(READY_MARKER) === "true"
    ) {
      scrollReady = true;
    }

    const control = showMoreControl(root);
    if (!control) {
      controlSettleGeneration += 1;
      controlSettleScheduled = false;
      pendingControl = null;
      pendingRootText = "";
      if (retryScheduled) {
        retryGeneration += 1;
        retryScheduled = false;
      }
      if (clickAttempts > 0 && showMoreIsExpanded(root)) {
        markReady(root, false);
        return;
      }
      scheduleSettledReadiness();
      return;
    }

    if (!expandedGoogleAiSearch) {
      scheduleSettledReadiness();
      return;
    }

    settleGeneration += 1;
    settleScheduled = false;
    if (retryScheduled) {
      return;
    }
    if (clickAttempts >= MAX_CLICK_ATTEMPTS) {
      recoverStalledOverview(root, control);
      markReady(root);
      return;
    }
    scheduleSettledControlClick(root, control);
  }

  function start(frameOptions) {
    if (started) {
      return;
    }
    started = true;
    expandedGoogleAiSearch = Boolean(
      frameOptions && frameOptions.expandedGoogleAiSearch
    );
    monitorMissingPublishedAnswer = Boolean(
      frameOptions && frameOptions.aiModeFallback && parameters.get("udm") !== "50"
    );
    monitorPublishedAnswer = Boolean(frameOptions && (
      frameOptions.aiModeFallback ||
      (Array.isArray(frameOptions.removeUrlParameters) && frameOptions.removeUrlParameters.length)
    ));
    global.document.addEventListener("click", observeManualExpansion, true);
    observer = new MutationObserver(inspectOverview);
    observer.observe(global.document.documentElement, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true
    });
    inspectOverview();
    global.setTimeout(function () {
      if (!ready) {
        const root = global.document.querySelector(AI_ROOT_SELECTOR);
        if (root) {
          if (expandedGoogleAiSearch && clickAttempts > 0) {
            recoverStalledOverview(root, showMoreControl(root));
          }
          markReady(root);
        } else {
          ready = true;
          observer.disconnect();
        }
      }
    }, 30000);
  }

  const bridge = global.AynAynDirectFrameBridge;
  if (!bridge || typeof bridge.subscribeFrameOptions !== "function") {
    return;
  }
  bridge.subscribeFrameOptions(start);
})(window);
