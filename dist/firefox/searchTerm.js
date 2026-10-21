/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "./common-module.js";
import { bindSearchTermForm } from "./search-term-form.js";

(function () {
  const rawApi = typeof browser !== "undefined" ? browser : chrome;
  const form = document.getElementById("search-term-form");
  const textarea = document.getElementById("search-terms");
  const sourceWindowIdText = new URLSearchParams(window.location.search).get("sourceWindowId");
  const sourceWindowId = sourceWindowIdText === null ? null : Number(sourceWindowIdText);

  function sendSearchTerms(text) {
    try {
      const message = {
        type: "aynayn-search-terms",
        text: text
      };
      if (Number.isInteger(sourceWindowId)) {
        message.sourceWindowId = sourceWindowId;
      }
      const result = rawApi.runtime.sendMessage(message);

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

  bindSearchTermForm({
    form: form,
    textarea: textarea,
    submitButton: document.getElementById("do-search"),
    normalizeText: AynAyn.normalizeText,
    onEmptySubmit: function () {
      window.close();
    },
    onSubmit: async function (text) {
      try {
        await sendSearchTerms(text);
      } finally {
        window.close();
      }
    }
  });
})();
