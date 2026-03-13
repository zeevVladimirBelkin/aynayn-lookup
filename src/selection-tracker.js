(function () {
  const rawApi = typeof browser !== "undefined" ? browser : chrome;
  let lastSelection = null;

  function getSelectedTextFromActiveElement(element) {
    if (!element) {
      return "";
    }

    const isTextInput =
      element instanceof HTMLTextAreaElement ||
      (element instanceof HTMLInputElement &&
        /^(search|text|url|tel|password)$/i.test(element.type || ""));

    if (isTextInput && element.selectionStart !== element.selectionEnd) {
      return element.value.substring(element.selectionStart, element.selectionEnd);
    }

    return "";
  }

  function readSelection() {
    const fromActiveElement = getSelectedTextFromActiveElement(document.activeElement);
    if (fromActiveElement) {
      return AynAyn.normalizeText(fromActiveElement);
    }

    const selection = window.getSelection ? window.getSelection().toString() : "";
    return AynAyn.normalizeText(selection);
  }

  function postSelection(force) {
    const selection = readSelection();
    if (!force && selection === lastSelection) {
      return;
    }

    lastSelection = selection;
    try {
      const maybePromise = rawApi.runtime.sendMessage({
        type: "aynayn-selection",
        selection: selection
      });
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(function () {
          return null;
        });
      }
    } catch (error) {
      return;
    }
  }

  function schedulePost(force) {
    setTimeout(function () {
      postSelection(Boolean(force));
    }, 0);
  }

  document.addEventListener("selectionchange", function () {
    schedulePost(false);
  }, true);

  document.addEventListener("mouseup", function () {
    postSelection(false);
  }, true);

  document.addEventListener("keyup", function () {
    postSelection(false);
  }, true);

  document.addEventListener("mousedown", function (event) {
    if (event.button === 2) {
      postSelection(true);
    }
  }, true);

  document.addEventListener("contextmenu", function () {
    postSelection(true);
  }, true);

  window.addEventListener("focus", function () {
    schedulePost(true);
  }, true);

  postSelection(true);
})();
