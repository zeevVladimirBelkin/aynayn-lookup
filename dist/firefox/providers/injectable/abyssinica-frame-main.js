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
  const INITIALIZED_KEY = "__aynaynAbyssinicaFrameInitialized";
  const MAX_ATTEMPTS = 40;
  const PRESENCE_ATTRIBUTE =
    "data-aynayn-abyssinica-presence";
  const SOURCE_LANGUAGE_BY_ROUTE = {
    am: "Amharic",
    de: "German",
    en: "English",
    fr: "French",
    ge: "Geez",
    it: "Italian"
  };
  let attempts = 0;

  function lookupFromPath() {
    const path = decodeURIComponent(
      String(global.location.pathname || "")
    );
    const segments = path.split("/").filter(Boolean);
    const routeLanguage = String(segments[0] || "").toLowerCase();
    let sourceLanguage =
      SOURCE_LANGUAGE_BY_ROUTE[routeLanguage] || "";
    if (sourceLanguage) {
      segments.shift();
    }

    const word = segments.join("").replace(/-/g, " ");
    if (!sourceLanguage && word) {
      const firstCharacter = word.charCodeAt(0);
      sourceLanguage = firstCharacter >= 4608 && firstCharacter <= 4991
        ? "Amharic"
        : "English";
    }

    return {
      sourceLanguage: sourceLanguage,
      word: word
    };
  }

  function dependenciesReady() {
    return (
      typeof global.BaseWordViewModel === "function" &&
      global.ko &&
      typeof global.ko.applyBindings === "function" &&
      typeof global.jQuery === "function"
    );
  }

  function alreadyBound() {
    if (!global.document || !global.document.getElementById) {
      return false;
    }
    const definitions = global.document.getElementById(
      "definitionsContainer"
    );
    return Boolean(
      definitions &&
      global.ko &&
      typeof global.ko.dataFor === "function" &&
      global.ko.dataFor(definitions)
    );
  }

  function markPresence(response) {
    if (!global.document || !global.document.getElementById) {
      return;
    }
    const definitions = global.document.getElementById(
      "definitionsContainer"
    );
    if (!definitions || !definitions.setAttribute) {
      return;
    }
    definitions.setAttribute(
      PRESENCE_ATTRIBUTE,
      response &&
        response.d &&
        Array.isArray(response.d.Definitions) &&
        response.d.Definitions.length > 0
        ? "found"
        : "not-found"
    );
  }

  function trackSearchResult(model) {
    if (!model || typeof model.executeAjaxCall !== "function") {
      return;
    }
    const executeAjaxCall = model.executeAjaxCall;
    model.executeAjaxCall = function (
      actionName,
      payload,
      success
    ) {
      if (
        actionName !== "GetSearchResult" ||
        typeof success !== "function"
      ) {
        return executeAjaxCall.apply(model, arguments);
      }
      return executeAjaxCall.call(
        model,
        actionName,
        payload,
        function (response) {
          try {
            success(response);
          } finally {
            markPresence(response);
          }
        }
      );
    };
  }

  function initialize() {
    if (global[INITIALIZED_KEY]) {
      return true;
    }
    if (!dependenciesReady()) {
      return false;
    }
    if (alreadyBound()) {
      global[INITIALIZED_KEY] = true;
      return true;
    }

    const lookup = lookupFromPath();
    if (!lookup.word || !lookup.sourceLanguage) {
      global[INITIALIZED_KEY] = true;
      return true;
    }

    global[INITIALIZED_KEY] = true;
    const model = new global.BaseWordViewModel();
    trackSearchResult(model);
    global.ko.applyBindings(model);

    if (
      lookup.sourceLanguage === "Amharic" ||
      lookup.sourceLanguage === "Geez"
    ) {
      global.jQuery("#txtWordAmharic").val(lookup.word);
    } else {
      global.jQuery("#txtWordEnglish").val(lookup.word);
    }

    model.setFromLanguage(lookup.sourceLanguage);
    model.setToLanguage("Amharic");
    model.getSearchResults();
    return true;
  }

  function attemptInitialization() {
    attempts += 1;
    if (initialize() || attempts >= MAX_ATTEMPTS) {
      return;
    }
    global.setTimeout(attemptInitialization, 50);
  }

  attemptInitialization();
})(window);
