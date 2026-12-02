/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
