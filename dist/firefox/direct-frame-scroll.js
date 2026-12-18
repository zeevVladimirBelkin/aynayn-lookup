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
(function () {
  const rawApi = typeof browser !== "undefined" ? browser : chrome;
  const extensionOrigin = String(rawApi.runtime.getURL("")).replace(/\/$/, "");
  // Give the empty HTTPS shell a stable title before the worker finishes
  // checking the document. Never copy a lookup into an unverified host.
  if (window === window.top && window.location.href === "https://zeevvladimirbelkin.github.io/aynayn-helper-site/result.html" &&
      document.contentType === "text/html") {
    const setInitialTitle = () => {
      if (!document.head) return;
      observer.disconnect();
      if (!document.head.childElementCount) document.title = "Ayn Ayn";
    };
    const observer = new MutationObserver(setInitialTitle);
    observer.observe(document, { childList: true, subtree: true });
    setInitialTitle();
  }
  let activeRunId = 0;
  let activePresenceRunId = 0;
  let frameLocationIntervalId = 0;
  let lastReportedFrameLocation = String(window.location && window.location.href || "");
  let lastReportedFrameTitle = "";
  let lastReportedFrameIcon = "";
  let serviceFrameName = "";
  let latestFrameOptions = null;
  const frameOptionSubscribers = new Set();

  function normalizeFrameOptions(options) {
    const normalized = Object.create(null);
    if (!options || typeof options !== "object" || Array.isArray(options)) {
      return Object.freeze(normalized);
    }

    for (const key of Object.keys(options)) {
      const value = options[key];
      if (
        /^[A-Za-z][A-Za-z0-9]*$/.test(key) &&
        ["boolean", "number", "string"].indexOf(typeof value) >= 0
      ) {
        normalized[key] = value;
      } else if (
        /^[A-Za-z][A-Za-z0-9]*$/.test(key) && Array.isArray(value) &&
        value.every(function (entry) { return typeof entry === "string"; })
      ) {
        normalized[key] = Object.freeze(value.slice());
      }
    }
    return Object.freeze(normalized);
  }

  function publishFrameOptions(options) {
    latestFrameOptions = normalizeFrameOptions(options);
    for (const subscriber of frameOptionSubscribers) {
      subscriber(latestFrameOptions);
    }
  }

  const bridgeApi = Object.freeze({
    extensionOrigin: extensionOrigin,
    subscribeFrameOptions: function (subscriber) {
      if (typeof subscriber !== "function") {
        return function () {};
      }
      frameOptionSubscribers.add(subscriber);
      if (latestFrameOptions !== null) {
        subscriber(latestFrameOptions);
      }
      return function () {
        frameOptionSubscribers.delete(subscriber);
      };
    }
  });
  Object.defineProperty(window, "AynAynDirectFrameBridge", {
    configurable: false,
    enumerable: false,
    value: bridgeApi,
    writable: false
  });

  function finiteNumber(value, fallback) {
    const number = Number(value);
    return isFinite(number) ? number : fallback;
  }

  function arabicWords(text) {
    return String(text || "").normalize("NFKC")
      .replace(/[\p{M}\u0640\u200C-\u200F]/gu, "")
      .replace(/\u0671/gu, "ا")
      .match(/\p{Script=Arabic}+/gu) || [];
  }

  function arabicHeadword(text) {
    return arabicWords(text).join("");
  }

  function findDictionaryTarget(entries, match) {
    const forms = new Set(match.forms.map(arabicHeadword).filter(Boolean));
    const roots = new Set(match.roots.map(arabicHeadword).filter(Boolean));
    const matchesForm = word => forms.has(word) || (word.startsWith("ال") && forms.has(word.slice(2)));
    const focus = definition => Array.from(definition.querySelectorAll(match.highlightSelector))
      .find(element => matchesForm(arabicHeadword(element.textContent))) || definition;
    let matchingRoot = null;

    for (const entry of entries) {
      const heading = arabicHeadword(entry.querySelector(match.headingSelector)?.textContent);
      for (const definition of entry.querySelectorAll(match.definitionSelector)) {
        if (!definition.textContent?.trim()) continue;
        const subheading = Array.from(definition.querySelectorAll(match.subheadingSelector))
          .find(element => matchesForm(arabicHeadword(element.textContent)));
        if (subheading) return subheading;
        if (matchesForm(heading)) return focus(definition);
        if (!matchingRoot && roots.has(heading) &&
            arabicWords(definition.innerText || definition.textContent).some(matchesForm)) {
          matchingRoot = definition;
        }
      }
    }
    return matchingRoot && focus(matchingRoot);
  }

  function findSelectorTarget(selector, entryMatch) {
    if (!selector) return null;
    try {
      return entryMatch ? findDictionaryTarget(document.querySelectorAll(selector), entryMatch)
        : document.querySelector(selector);
    } catch (error) {
      return null;
    }
  }

  function scrollTarget(rule) {
    const selector = rule.toSelector || rule.scrollToSelector;
    if (selector) {
      return findSelectorTarget(selector, rule.entryMatch);
    }

    const elementId = rule.toElementId || rule.scrollToElement;
    if (elementId) {
      return document.getElementById(elementId);
    }

    const className = rule.toClassName || rule.scrollToClass;
    if (className) {
      const matches = document.getElementsByClassName(className);
      return matches && matches.length ? matches[0] : null;
    }

    const tagName = rule.toTagName || rule.scrolltoTag;
    if (tagName) {
      const matches = document.getElementsByTagName(tagName);
      return matches && matches.length ? matches[0] : null;
    }

    return document.documentElement || document.body;
  }

  function applyZoom(rule) {
    if (!rule.zoom) {
      return;
    }

    const zoom = Math.max(0.5, 1 + finiteNumber(rule.zoom, 0));
    const root = document.documentElement || document.body;
    if (root && root.style) {
      root.style.zoom = String(zoom);
    }
    if (document.body && document.body.style) {
      document.body.style.zoom = String(zoom);
    }
  }

  function maximumScrollX() {
    const root = document.documentElement || document.body;
    const body = document.body;
    const viewportWidth = window.innerWidth || (root ? root.clientWidth : 0) || 0;
    const scrollWidth = Math.max(root ? root.scrollWidth || 0 : 0, body ? body.scrollWidth || 0 : 0);
    return Math.max(0, scrollWidth - viewportWidth);
  }

  function targetPageY(target, rule) {
    const rect = target.getBoundingClientRect();
    const pageY = window.pageYOffset ||
      (document.documentElement ? document.documentElement.scrollTop || 0 : 0) ||
      (document.body ? document.body.scrollTop || 0 : 0);
    const topMargin = Math.max(0, finiteNumber(rule.targetTopMargin, 0));
    return Math.max(0, rect.top + pageY - topMargin);
  }

  function scrollTargetText(target) {
    return target
      ? String(target.textContent || "").replace(/\s+/g, " ").trim()
      : "";
  }

  function scrollTargetIsReady(target, rule) {
    return Boolean(target) && (
      !rule.targetTextRequired ||
      Boolean(scrollTargetText(target))
    );
  }

  function pollForScrollTarget(rule) {
    const runId = ++activeRunId;
    const startedAt = Date.now();
    const retryIntervalMs = Math.max(10, finiteNumber(rule.targetRetryIntervalMs, 200));
    const targetTextStableMs = Math.max(0, finiteNumber(rule.targetTextStableMs, 0));
    const waitMs = Math.max(0, finiteNumber(rule.targetWaitMs, 2000));
    let lastTargetText = "";
    let targetTextStableSince = 0;

    function poll() {
      if (runId !== activeRunId) {
        return;
      }

      const target = scrollTarget(rule);
      if (scrollTargetIsReady(target, rule)) {
        const elapsedMs = Date.now() - startedAt;
        if (rule.targetTextRequired && targetTextStableMs > 0) {
          const currentTargetText = scrollTargetText(target);
          if (currentTargetText !== lastTargetText) {
            lastTargetText = currentTargetText;
            targetTextStableSince = Date.now();
          }

          if (Date.now() - targetTextStableSince < targetTextStableMs && elapsedMs < waitMs) {
            setTimeout(poll, Math.min(retryIntervalMs, waitMs - elapsedMs));
            return;
          }
        }

        applyZoom(rule);
        if (rule.scrollNested) {
          const topMargin = Math.max(0, finiteNumber(rule.targetTopMargin, 0));
          if (topMargin && target.style) {
            target.style.scrollMarginTop = String(topMargin) + "px";
          }
          target.scrollIntoView({ behavior: "instant", block: "start", inline: "nearest" });
        }
        const maximumX = rule.right || rule.scrollRight || rule.scrollCenter ? maximumScrollX() : 0;
        const x = rule.scrollCenter ? maximumX / 2 : maximumX;
        window.scrollTo(x, targetPageY(target, rule));
        return;
      }

      lastTargetText = "";
      targetTextStableSince = 0;

      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs < waitMs) {
        setTimeout(poll, Math.min(retryIntervalMs, waitMs - elapsedMs));
      }
    }

    poll();
  }

  function matchesSelector(selector) {
    return Boolean(findSelectorTarget(selector));
  }

  function matchesText(text, expected) {
    const candidates = Array.isArray(expected) ? expected : [expected];

    for (const candidate of candidates) {
      if (candidate && text.indexOf(String(candidate)) >= 0) {
        return true;
      }
    }

    return false;
  }

  function renderedPresenceStatus(rule) {
    const root = document.documentElement || document.body;
    const text = String((document.body && document.body.textContent) || (root && root.textContent) || "")
      .replace(/\s+/g, " ")
      .trim();

    if (matchesSelector(rule.failureSelector) || matchesText(text, rule.failureString)) {
      return "probe_failed";
    }
    if (matchesSelector(rule.notFoundSelector) || matchesText(text, rule.notFoundString)) {
      return "not_found";
    }
    const ready = matchesSelector(rule.readySelector);
    if (rule.entryMatch && rule.readySelector && !ready) {
      // Finish receiving the entries before choosing between an exact headword and a root.
      return "";
    }
    if (findSelectorTarget(rule.foundSelector, rule.entryMatch) || matchesText(text, rule.foundString)) {
      return "found";
    }
    if (ready) {
      return "not_found";
    }

    return "";
  }

  function verificationRequired(rule) {
    if (!rule) return false;
    const url = String(window.location.href || "");
    return (rule.urlPrefixes || []).some(prefix => url.indexOf(prefix) === 0) ||
      matchesSelector(rule.selector);
  }

  function reportPresence(requestId, status) {
    window.parent.postMessage({
      requestId: requestId,
      status: status,
      url: window.location.href,
      type: "aynayn-direct-frame-presence-result"
    }, extensionOrigin);
  }

  function hasExtensionParent() {
    const ancestorOrigins = window.location && window.location.ancestorOrigins;
    if (ancestorOrigins && ancestorOrigins.length) {
      return String(ancestorOrigins[0]) === extensionOrigin;
    }

    const referrer = String(document.referrer || "");
    return referrer === extensionOrigin || referrer.indexOf(extensionOrigin + "/") === 0;
  }

  function hasExtensionAncestor() {
    const ancestorOrigins = window.location && window.location.ancestorOrigins;
    if (ancestorOrigins && ancestorOrigins.length) {
      for (let index = 0; index < ancestorOrigins.length; index += 1) {
        if (String(ancestorOrigins[index]) === extensionOrigin) {
          return true;
        }
      }
    }

    return hasExtensionParent();
  }

  function preventResultWindowZoomGesture(event) {
    if (event.ctrlKey && event.cancelable) {
      event.preventDefault();
    }
  }

  if (extensionOrigin.indexOf("chrome-extension://") === 0 && hasExtensionAncestor()) {
    window.addEventListener("wheel", preventResultWindowZoomGesture, {
      capture: true,
      passive: false
    });
  }

  function reportBridgeReady() {
    if (
      window.parent === window ||
      !window.parent ||
      typeof window.parent.postMessage !== "function" ||
      !hasExtensionParent()
    ) {
      return;
    }

    window.parent.postMessage({
      url: window.location.href,
      type: "aynayn-direct-frame-ready"
    }, extensionOrigin);
  }

  function reportFrameLocation(force) {
    if (
      window.parent === window ||
      !window.parent ||
      typeof window.parent.postMessage !== "function"
    ) {
      return;
    }

    const url = String(window.location && window.location.href || "");
    const title = document.title.slice(0, 512);
    const icon = document.head?.querySelector('link[rel~="icon" i][href]')?.href || "";
    if (!url || (force !== true && url === lastReportedFrameLocation &&
        title === lastReportedFrameTitle && icon === lastReportedFrameIcon)) {
      return;
    }
    lastReportedFrameLocation = url;
    lastReportedFrameTitle = title;
    lastReportedFrameIcon = icon;

    window.parent.postMessage({
      type: "aynayn-service-frame-location",
      url: url,
      title: title,
      icon: icon
    }, extensionOrigin);
  }

  function startFrameLocationTracking() {
    if (frameLocationIntervalId) {
      return;
    }
    frameLocationIntervalId = setInterval(reportFrameLocation, 250);
  }

  async function reportServiceLinkClick(event) {
    if (!event.isTrusted || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    const path = event.composedPath();
    const link = path.find(node => node.matches?.("a[href], area[href]"));
    const { origin, pathname } = window.location;
    if (origin === "https://chatgpt.com") {
      const loginPage = /^\/auth\/login\/?$/.test(pathname);
      let control = loginPage ? path.find(node => node.matches?.('button[type="button"]')) : null;
      if (link?.origin === origin && link.pathname === "/auth/login_with" &&
          (loginPage || link.closest('dialog, [role="dialog"]'))) {
        control = link;
      }
      const label = control?.getAttribute("aria-label") || control?.textContent || "";
      if (/\bGoogle\b/i.test(label)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        try {
          await rawApi.runtime.sendMessage({
            type: "aynayn-provider-sign-in",
            sourceUrl: origin + (loginPage ? pathname : "/"),
            frameName: serviceFrameName
          });
        } catch {
          // The results page may have closed before sign-in opened.
        }
        return;
      }
    }

    if (!link || link.hasAttribute("download")) return;
    const target = link.getAttribute("target") ?? document.querySelector("base[target]")?.target;
    if (target && target.toLowerCase() !== "_self" && target !== window.name) return;

    try {
      const url = new URL(link.getAttribute("href"), link.baseURI);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
      await rawApi.runtime.sendMessage({
        type: "aynayn-service-link-click",
        url: url.href,
        sourceUrl: window.location.href,
        frameName: serviceFrameName
      });
    } catch {
      // The lookup window or extension may have closed.
    }
  }

  function pollForRenderedPresence(rule, requestId, verificationRule) {
    const runId = ++activePresenceRunId;
    let startedAt = Date.now();
    let challenged = false;
    const retryIntervalMs = Math.max(10, finiteNumber(rule.retryIntervalMs, 100));
    const waitMs = Math.max(0, finiteNumber(rule.waitMs, 7000));

    function poll() {
      if (runId !== activePresenceRunId) {
        return;
      }

      if (verificationRequired(verificationRule)) {
        if (!challenged) reportPresence(requestId, "verification_required");
        challenged = true;
        startedAt = Date.now();
        setTimeout(poll, 500);
        return;
      }
      if (challenged) {
        challenged = false;
        startedAt = Date.now();
        reportPresence(requestId, "verification_cleared");
      }
      const status = renderedPresenceStatus(rule);
      if (status) {
        reportPresence(requestId, status);
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs < waitMs) {
        setTimeout(poll, Math.min(retryIntervalMs, waitMs - elapsedMs));
        return;
      }

      reportPresence(requestId, rule.notFoundOnTimeout ? "not_found" : "probe_failed");
    }

    poll();
  }

  window.addEventListener("message", function (event) {
    const message = event.data;
    if (
      event.source !== window.parent ||
      event.origin !== extensionOrigin ||
      !message
    ) {
      return;
    }

    if (message.type === "aynayn-direct-frame-scroll") {
      publishFrameOptions(message.frameOptions);
      if (message.scrollRule) {
        pollForScrollTarget(message.scrollRule);
      }
      return;
    }

    if (message.type === "aynayn-service-frame-clean-url") {
      try {
        const url = new URL(String(message.url || ""));
        const current = new URL(window.location.href);
        if (url.origin !== current.origin || url.pathname !== current.pathname) return;
        window.history.replaceState(window.history.state, "", url.href);
        reportFrameLocation(true);
      } catch (error) { /* Ignore invalid or cross-origin cleanup requests. */ }
      return;
    }

    if (message.type === "aynayn-service-frame-back") {
      window.history.back();
      return;
    }

    if (message.type === "aynayn-service-frame-location-request") {
      serviceFrameName = message.frameName || "";
      reportFrameLocation(true);
      startFrameLocationTracking();
      window.addEventListener("click", reportServiceLinkClick, true);
      return;
    }

    if (
      message.type === "aynayn-direct-frame-presence" &&
      message.presenceRule &&
      message.requestId
    ) {
      publishFrameOptions(message.frameOptions);
      if (
        message.frameOptions && Array.isArray(message.frameOptions.removeUrlParameters) &&
        message.frameOptions.removeUrlParameters.length
      ) {
        reportFrameLocation(true);
        startFrameLocationTracking();
      }
      pollForRenderedPresence(message.presenceRule, message.requestId, message.verificationRule);
    }
  }, false);

  let documentContentReady = document.readyState === "interactive" || document.readyState === "complete";
  let contentReadinessRunId = 0;
  let reportedContentKey = null;

  function loadingResultIsVisible(selector) {
    try {
      return Array.from(document.querySelectorAll(selector)).some(function (target) {
        if (!String(target.textContent || "").trim() || !target.getClientRects().length) return false;
        const rect = target.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        for (let node = target; node && node.nodeType === 1; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.display === "none" || style.visibility === "hidden" ||
              style.visibility === "collapse" || Number(style.opacity) === 0) return false;
        }
        return true;
      });
    } catch (error) {
      return false;
    }
  }

  function reportFrameContentReady(renderedReady, readinessTimedOut) {
    if (window.parent === window || !window.parent ||
        typeof window.parent.postMessage !== "function" || !hasExtensionParent()) {
      return;
    }
    window.parent.postMessage({
      type: "aynayn-service-frame-content-ready",
      url: window.location.href,
      renderedReady: Boolean(renderedReady),
      readinessTimedOut: Boolean(readinessTimedOut)
    }, extensionOrigin);
  }

  function checkFrameContentReady() {
    if (!documentContentReady) return;
    const selectors = latestFrameOptions && Array.isArray(latestFrameOptions.loadingReadySelectors)
      ? latestFrameOptions.loadingReadySelectors : [];
    const key = JSON.stringify(selectors);
    if (reportedContentKey === key) return;
    const runId = ++contentReadinessRunId;
    if (!selectors.length) {
      reportedContentKey = key;
      reportFrameContentReady(false, false);
      return;
    }
    const startedAt = Date.now();
    const waitMs = Math.max(0, finiteNumber(latestFrameOptions.loadingReadyWaitMs, 45000));
    let visibleSince = null;
    function poll() {
      if (runId !== contentReadinessRunId) return;
      const visible = selectors.every(loadingResultIsVisible);
      if (!visible) visibleSince = null;
      else if (visibleSince === null) visibleSince = Date.now();
      const ready = visible && Date.now() - visibleSince >= 200;
      const timedOut = Date.now() - startedAt >= waitMs;
      if (ready || timedOut) {
        reportedContentKey = key;
        reportFrameContentReady(ready, !ready && timedOut);
        return;
      }
      setTimeout(poll, 100);
    }
    poll();
  }

  function watchChatGptTemporaryDraft() {
    if (window.parent === window || window.location?.origin !== "https://chatgpt.com") return;

    const initialParameters = new URLSearchParams(window.location.search);
    const initialPath = window.location.pathname;
    const prompt = initialParameters.get("q");
    const temporary = initialParameters.get("temporary-chat") === "true";
    const events = ["input", "keydown", "pointerdown"];
    let handled = false;
    let started = false;
    let interruptedBy;
    let timer;
    function log(message, details) {
      console.info("[AynAyn ChatGPT] " + message, JSON.stringify(details));
    }
    function stop() {
      handled = true;
      clearTimeout(timer);
      frameOptionSubscribers.delete(start);
      for (const type of events) document.removeEventListener(type, onInteraction, true);
    }
    function onInteraction(event) {
      if (!event.isTrusted) return;
      interruptedBy ??= event.type;
      if (started) {
        log("Auto-send cancelled", { reason: "user-interaction", event: interruptedBy });
        stop();
      }
    }
    function normalize(text) {
      return String(text || "").replace(/\s+/gu, " ").trim();
    }
    function controlIsAvailable(control) {
      if (!control?.getClientRects().length || control.matches(":disabled") ||
          control.closest('[aria-busy="true"], [aria-disabled="true"], [inert]')) return false;
      const style = getComputedStyle(control);
      return style.visibility === "visible" && style.pointerEvents !== "none";
    }
    function start(options) {
      if (handled || typeof options.chatGptLookupPrompt !== "string") return;
      if (initialPath !== "/" || !temporary || !prompt || options.chatGptLookupPrompt !== prompt || interruptedBy) {
        log("Auto-send skipped", {
          initialHome: initialPath === "/",
          temporary,
          queryPresent: Boolean(prompt),
          queryMatchesLookup: options.chatGptLookupPrompt === prompt,
          interruptedBy
        });
        stop();
        return;
      }
      started = true;
      frameOptionSubscribers.delete(start);
      const deadline = Date.now() + 45000;
      const draft = normalize(prompt);
      let readySince = null;
      let lastState;
      log("Watching form", { readyDelayMs: 1000, timeoutMs: 45000 });
      function checkReady() {
        if (Date.now() >= deadline || window.location.pathname !== "/") {
          log("Auto-send stopped", { reason: Date.now() >= deadline ? "timeout" : "navigation" });
          stop();
          return;
        }
        const composer = document.querySelector('form[data-chatgpt-composer] [data-composer-markdown][role="textbox"]') ??
          document.querySelector("#prompt-textarea");
        const text = normalize(composer?.value ?? composer?.innerText);
        const editable = composer?.isContentEditable || composer?.matches("textarea:not([readonly]), input:not([readonly])");
        const form = composer?.closest("form");
        const send = form?.querySelector('button[data-testid="send-button"]') ??
          form?.querySelector('button[type="submit"][aria-label="Send"]');
        const conversationActive = document.querySelector('[data-message-author-role="user"], [data-testid="stop-button"]');
        const progressVisible = form && Array.from(form.querySelectorAll('progress, [role="progressbar"]'))
          .some(indicator => indicator.getClientRects().length);
        const state = {
          conversationActive: Boolean(conversationActive),
          progressVisible: Boolean(progressVisible),
          draftMatches: text === draft,
          editable: Boolean(editable),
          composerAvailable: controlIsAvailable(composer),
          sendAvailable: controlIsAvailable(send),
          sendFound: Boolean(send),
          sendBackground: send ? getComputedStyle(send).backgroundColor : null
        };
        const ready = !state.conversationActive && !state.progressVisible && state.draftMatches &&
          state.editable && state.composerAvailable && state.sendAvailable;
        const stateKey = JSON.stringify(state);
        if (stateKey !== lastState) {
          let message = "Waiting for form";
          if (ready) message = readySince === null ? "Form ready" : "Ready form changed";
          log(message, { ...state, timerReset: !ready && readySince !== null });
          lastState = stateKey;
        }
        // ChatGPT can remove and restore the draft and submit button while initializing.
        if (!ready) {
          readySince = null;
        } else {
          readySince ??= Date.now();
          const readyMs = Date.now() - readySince;
          if (readyMs >= 1000) {
            stop();
            log("Calling Send.click()", { readyMs, sendBackground: state.sendBackground });
            let clickTrusted = null;
            let submitObserved = false;
            const observeClick = event => { clickTrusted = event.isTrusted; };
            const observeSubmit = () => { submitObserved = true; };
            send.addEventListener("click", observeClick, true);
            form.addEventListener("submit", observeSubmit, true);
            try {
              send.click();
            } finally {
              send.removeEventListener("click", observeClick, true);
              form.removeEventListener("submit", observeSubmit, true);
              log("Send.click() events", { clickObserved: clickTrusted !== null, clickTrusted, submitObserved });
            }
            return;
          }
        }
        timer = setTimeout(checkReady, 150);
      }
      checkReady();
    }

    // Start only after the parent results page supplies the exact lookup prompt.
    frameOptionSubscribers.add(start);
    if (initialPath === "/" && temporary && prompt) {
      for (const type of events) document.addEventListener(type, onInteraction, true);
    }
  }

  function watchChatGptLookupFailure() {
    if (window.parent === window || window.location?.origin !== "https://chatgpt.com") return;
    const recoveryCard = '[data-conversation-recovery-status], ' +
      '[data-composer-submission-status]:has(button[data-composer-submission-retry])';
    let activeAttempt;
    frameOptionSubscribers.add(options => {
      const attempt = options.chatGptRecoveryAttempt;
      if (activeAttempt === attempt) return;
      activeAttempt = attempt;
      if (!Number.isInteger(attempt)) return;

      const deadline = Date.now() + 90000;
      function checkFailure() {
        if (attempt !== activeAttempt || Date.now() >= deadline) return;
        if (loadingResultIsVisible(recoveryCard)) {
          window.parent.postMessage({ type: "aynayn-chatgpt-lookup-failure", attempt }, extensionOrigin);
          return;
        }
        setTimeout(checkFailure, 250);
      }
      checkFailure();
    });
  }

  function closeChatGptSidebar() {
    if (window.parent === window || window.location?.origin !== "https://chatgpt.com") return;
    function start(options) {
      if (typeof options.chatGptLookupPrompt !== "string") return;
      frameOptionSubscribers.delete(start);
      const deadline = Date.now() + 30000;
      let stopped = false;
      let timer;
      let lastClick = 0;
      function stop(event) {
        if (event && !event.isTrusted) return;
        stopped = true;
        clearTimeout(timer);
        document.removeEventListener("pointerdown", stop, true);
        document.removeEventListener("keydown", stop, true);
      }
      document.addEventListener("pointerdown", stop, true);
      document.addEventListener("keydown", stop, true);
      function check() {
        if (stopped || Date.now() >= deadline) { stop(); return; }
        const close = Array.from(document.querySelectorAll(
          '[data-testid="close-sidebar-button"], [data-testid="close-sidebar"], ' +
          'button[aria-label="Close sidebar" i], button[aria-label="Close sidebar menu" i], ' +
          'button[aria-label="Collapse sidebar" i], button[title="Close sidebar" i], ' +
          'button[data-state="open"][aria-controls*="sidebar" i], ' +
          'button[aria-expanded="true"][aria-controls*="sidebar" i]'
        )).find(button => button.getClientRects().length && !button.disabled &&
          getComputedStyle(button).visibility === "visible");
        if (close && Date.now() - lastClick >= 1000) {
          lastClick = Date.now();
          close.click();
        }
        timer = setTimeout(check, 250);
      }
      check();
    }
    frameOptionSubscribers.add(start);
  }

  closeChatGptSidebar();
  watchChatGptTemporaryDraft();
  watchChatGptLookupFailure();
  frameOptionSubscribers.add(checkFrameContentReady);
  reportBridgeReady();
  if (documentContentReady) {
    checkFrameContentReady();
  } else {
    window.addEventListener("DOMContentLoaded", function () {
      documentContentReady = true;
      checkFrameContentReady();
    }, { once: true });
  }
  window.addEventListener("hashchange", reportFrameLocation);
  window.addEventListener("popstate", reportFrameLocation);
})();
