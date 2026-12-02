/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { bindSearchTermForm } from "./search-term-form.js";

export function bindManualLookup({ document, normalizeText, getLookupText, onLookup }) {
  const button = document.getElementById("new-lookup");
  const dialog = document.getElementById("manual-lookup-dialog");
  if (!button || !dialog) {
    return;
  }

  const form = document.getElementById("manual-lookup-form");
  const textarea = document.getElementById("manual-lookup-text");
  const submitButton = document.getElementById("manual-lookup-submit");
  const cancelButton = document.getElementById("manual-lookup-cancel");
  const clearButton = document.getElementById("manual-lookup-clear");
  const errorMessage = document.getElementById("manual-lookup-error");
  const controller = bindSearchTermForm({
    form: form,
    textarea: textarea,
    submitButton: submitButton,
    cancelButton: cancelButton,
    clearButton: clearButton,
    errorMessage: errorMessage,
    normalizeText: normalizeText,
    onSubmit: async function (text) {
      await onLookup(text);
      dialog.close();
    }
  });

  button.addEventListener("click", function () {
    controller.reset(getLookupText());
    dialog.showModal();
    textarea.focus();
  });

  form.addEventListener("keydown", function (event) {
    if (event.key !== "Tab") {
      return;
    }
    const controls = [textarea, clearButton, cancelButton, submitButton].filter(control => !control.disabled);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  cancelButton.addEventListener("click", function () {
    dialog.close();
  });

  dialog.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.stopPropagation();
    }
  });

  dialog.addEventListener("cancel", function (event) {
    if (controller.isSubmitting()) {
      event.preventDefault();
    }
  });
}
