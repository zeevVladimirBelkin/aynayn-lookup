/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
(function (global) {
  const AI_ROOT_SELECTOR = 'div[data-subtree="aimc"]';
  const SHOW_MORE_SELECTOR =
    '[aria-label="Show more AI Overview"], ' +
    '[role="button"][aria-expanded="false"][aria-controls="m-x-content"]';
  const READY_MARKER = "data-aynayn-ai-overview-ready";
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
  if (
    parameters.has("udm") ||
    parameters.has("aep") ||
    !/^translate\s+"/i.test(query)
  ) {
    return;
  }

  let clickAttempts = 0;
  let controlSettleGeneration = 0;
  let controlSettleScheduled = false;
  let observer = null;
  let pendingControl = null;
  let pendingRootText = "";
  let ready = false;
  let retryGeneration = 0;
  let retryScheduled = false;
  let settleGeneration = 0;
  let settleScheduled = false;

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

  function markReady(root) {
    if (ready || !root) {
      return;
    }
    ready = true;
    controlSettleGeneration += 1;
    retryGeneration += 1;
    settleGeneration += 1;
    settleScheduled = false;
    root.setAttribute(READY_MARKER, "true");
    if (observer) {
      observer.disconnect();
    }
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
        inspectOverview();
      }, CLICK_RETRY_MS);
    }, CONTENT_SETTLE_MS);
  }

  function scheduleSettledReadiness() {
    if (settleScheduled) {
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
      if (showMoreControl(root)) {
        inspectOverview();
        return;
      }
      markReady(root);
    }, CONTENT_SETTLE_MS);
  }

  function inspectOverview() {
    if (ready) {
      return;
    }
    const root = global.document.querySelector(AI_ROOT_SELECTOR);
    if (!root) {
      return;
    }
    if (
      typeof root.getAttribute === "function" &&
      root.getAttribute(READY_MARKER) === "true"
    ) {
      markReady(root);
      return;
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
        markReady(root);
        return;
      }
      scheduleSettledReadiness();
      return;
    }

    settleGeneration += 1;
    settleScheduled = false;
    if (retryScheduled) {
      return;
    }
    if (clickAttempts >= MAX_CLICK_ATTEMPTS) {
      markReady(root);
      return;
    }
    scheduleSettledControlClick(root, control);
  }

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
        markReady(root);
      } else {
        ready = true;
        observer.disconnect();
      }
    }
  }, 30000);
})(window);
