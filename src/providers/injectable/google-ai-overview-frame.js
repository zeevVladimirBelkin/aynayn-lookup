/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
(function (global) {
  const AI_ROOT_SELECTOR = 'div[data-subtree="aimc"]';
  const SHOW_MORE_SELECTOR = '[aria-label="Show more AI Overview"]';
  const EXPANDED_MARKER = "data-aynayn-ai-overview-expanded";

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

  let observer = null;

  function expandOverview() {
    const root = global.document.querySelector(AI_ROOT_SELECTOR);
    if (!root) {
      return false;
    }
    if (
      typeof root.getAttribute === "function" &&
      root.getAttribute(EXPANDED_MARKER) === "true"
    ) {
      return true;
    }

    const control = global.document.querySelector(SHOW_MORE_SELECTOR);
    if (
      !control ||
      control.disabled ||
      control.closest("a[href]") ||
      control.getAttribute("href") !== null
    ) {
      return false;
    }

    control.click();
    root.setAttribute(EXPANDED_MARKER, "true");
    if (observer) {
      observer.disconnect();
    }
    return true;
  }

  if (expandOverview()) {
    return;
  }

  observer = new MutationObserver(expandOverview);
  observer.observe(global.document.documentElement, {
    childList: true,
    subtree: true
  });
  if (typeof global.setTimeout === "function") {
    global.setTimeout(function () {
      observer.disconnect();
    }, 30000);
  }
})(window);
