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
