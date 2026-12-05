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
