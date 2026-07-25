(function (global) {
  const INITIALIZED_KEY = "__aynaynAbyssinicaFrameInitialized";
  const MAX_ATTEMPTS = 40;
  const PRESENCE_ATTRIBUTE =
    "data-aynayn-abyssinica-presence";
  let attempts = 0;

  function lookupFromPath() {
    const path = decodeURIComponent(
      String(global.location.pathname || "")
    );
    const segments = path.split("/").filter(Boolean);
    let sourceLanguage = "";
    const routeLanguage = String(segments[0] || "").toLowerCase();

    if (routeLanguage === "ge") {
      sourceLanguage = "Geez";
      segments.shift();
    } else if (routeLanguage === "am") {
      sourceLanguage = "Amharic";
      segments.shift();
    } else if (routeLanguage === "en") {
      sourceLanguage = "English";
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
