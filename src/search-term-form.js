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
export function bindSearchTermForm({
  form, textarea, submitButton, cancelButton, clearButton, errorMessage,
  normalizeText, onSubmit, onEmptySubmit
}) {
  let submitting = false;

  function clearError() {
    if (errorMessage) {
      errorMessage.hidden = true;
    }
  }

  function syncForm() {
    submitButton.disabled = submitting || (!onEmptySubmit && !normalizeText(textarea.value));
    if (cancelButton) {
      cancelButton.disabled = submitting;
    }
    if (clearButton) {
      clearButton.disabled = submitting || !textarea.value;
    }
    textarea.readOnly = submitting;
    form.setAttribute("aria-busy", String(submitting));
  }

  function reset(text = "") {
    textarea.value = text;
    clearError();
    syncForm();
  }

  clearButton?.addEventListener("click", function () {
    reset();
    textarea.focus();
  });

  textarea.addEventListener("input", function () {
    clearError();
    syncForm();
  });

  textarea.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && event.ctrlKey && !event.isComposing) {
      event.preventDefault();
      if (!submitButton.disabled) {
        form.requestSubmit();
      }
    }
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const text = normalizeText(textarea.value);
    if (!text) {
      if (onEmptySubmit) {
        onEmptySubmit();
      }
      return;
    }

    submitting = true;
    clearError();
    syncForm();
    try {
      await onSubmit(text);
    } catch (error) {
      if (errorMessage) {
        errorMessage.hidden = false;
      }
    } finally {
      submitting = false;
      syncForm();
    }
  });

  syncForm();
  return {
    reset,
    isSubmitting() {
      return submitting;
    }
  };
}
