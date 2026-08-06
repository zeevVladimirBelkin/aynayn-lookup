/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/

(function () {
  function runtimeApi() {
    if (typeof browser !== "undefined" && browser.runtime) {
      return browser.runtime;
    }
    if (typeof chrome !== "undefined" && chrome.runtime) {
      return chrome.runtime;
    }
    return null;
  }

  function isUrlSane(url) {
    return typeof url === "string" &&
      /^https?:\/\/[a-zA-Z]+/.test(url) &&
      !/[<>"']/.test(url) &&
      !/^https?:\/\/localhost(?:[/:]|$)/i.test(url);
  }

  function linkUrl(element) {
    if (!element || typeof element.getAttribute !== "function") {
      return null;
    }
    if (element.getAttribute("class") === "link") {
      return element.getAttribute("url");
    }
    if (String(element.tagName || "").toUpperCase() === "A") {
      return element.getAttribute("href");
    }
    return null;
  }

  function redirectLink(event) {
    if (event.button !== 0) {
      return;
    }

    var element = event.target;
    var url = null;
    while (element && element !== document) {
      url = linkUrl(element);
      if (url) {
        break;
      }
      element = element.parentNode;
    }

    var runtime = runtimeApi();
    if (!isUrlSane(url) || !runtime || typeof runtime.sendMessage !== "function") {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    var result = runtime.sendMessage({
      type: "aynayn-open-link",
      url: url
    });
    if (result && typeof result.catch === "function") {
      result.catch(function () {
        return null;
      });
    }
  }

  document.addEventListener("click", redirectLink, true);
})();
