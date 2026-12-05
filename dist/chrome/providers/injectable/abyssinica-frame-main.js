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
