(function () {
  const rawApi = typeof browser !== "undefined" ? browser : chrome;
  const form = document.getElementById("search-term-form");
  const textarea = document.getElementById("search-terms");

  function sendSearchTerms(text) {
    try {
      const result = rawApi.runtime.sendMessage({
        type: "aynayn-search-terms",
        text: text
      });

      if (result && typeof result.then === "function") {
        return result.catch(function () {
          return null;
        });
      }
    } catch (error) {
      return Promise.resolve(null);
    }

    return Promise.resolve(null);
  }

  textarea.focus();

  window.addEventListener("blur", function () {
    window.close();
  });

  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.preventDefault();
      window.close();
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const text = AynAyn.normalizeText(textarea.value);
    if (!text) {
      window.close();
      return;
    }

    sendSearchTerms(text).finally(function () {
      window.close();
    });
  });
})();
