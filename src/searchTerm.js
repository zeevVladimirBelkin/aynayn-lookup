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
  const form = document.getElementById("search-term-form");
  const textarea = document.getElementById("search-terms");
  const submitButton = document.getElementById("do-search");
  const reopenButton = document.getElementById("reopen-last-lookup");
  const sourceWindowIdText = new URLSearchParams(window.location.search).get("sourceWindowId");
  const sourceWindowId = sourceWindowIdText === null ? null : Number(sourceWindowIdText);

  function sendLookupRequest(message) {
    if (Number.isInteger(sourceWindowId)) {
      message.sourceWindowId = sourceWindowId;
    }
    return AynAyn.sendMessage(message);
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
    submitButton: submitButton,
    normalizeText: AynAyn.normalizeText,
    onEmptySubmit: function () {
      window.close();
    },
    onSubmit: async function (text) {
      reopenButton.disabled = true;
      try {
        await sendLookupRequest({ type: "aynayn-search-terms", text });
      } finally {
        window.close();
      }
    }
  });

  reopenButton.addEventListener("click", async function () {
    reopenButton.disabled = true;
    submitButton.disabled = true;
    textarea.readOnly = true;
    try {
      const opened = await sendLookupRequest({ type: "aynayn-reopen-last-lookup" });
      if (opened === true) {
        window.close();
      } else if (opened === false) {
        reopenButton.hidden = true;
        textarea.focus();
      }
    } catch {
      // Keep the dialog open if the request fails.
    } finally {
      reopenButton.disabled = false;
      submitButton.disabled = false;
      textarea.readOnly = false;
    }
  });

  AynAyn.loadLookupHistory().then(function (history) {
    reopenButton.hidden = history.length === 0;
  }).catch(function () {
    return null;
  });
})();
