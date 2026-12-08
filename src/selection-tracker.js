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

    const selection = AynAyn.normalizeText(window.getSelection?.()?.toString() || "");
    // The built-in PDF viewer owns the selection when the host has no readable text.
    if (document.contentType === "application/pdf" && !selection && !document.body?.innerText?.trim()) {
      return null;
    }
    return selection;
  }

  function postSelection(force) {
    const selection = readSelection();
    if (selection === null || (!force && selection === lastSelection)) {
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
