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
  function runtimeApi() {
    if (typeof browser !== "undefined" && browser.runtime) {
      return browser.runtime;
    }
    if (typeof chrome !== "undefined" && chrome.runtime) {
      return chrome.runtime;
    }
    return null;
  }

  function isUrlSane(url) {
    return typeof url === "string" &&
      /^https?:\/\/[a-zA-Z]+/.test(url) &&
      !/[<>"']/.test(url) &&
      !/^https?:\/\/localhost(?:[/:]|$)/i.test(url);
  }

  function linkUrl(element) {
    if (!element || typeof element.getAttribute !== "function") {
      return null;
    }
    if (element.getAttribute("class") === "link") {
      return element.getAttribute("url");
    }
    if (String(element.tagName || "").toUpperCase() === "A") {
      return element.getAttribute("href");
    }
    return null;
  }

  function sendRedirect(event, url) {
    var runtime = runtimeApi();
    if (!isUrlSane(url) || !runtime || typeof runtime.sendMessage !== "function") {
      return false;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    var result = runtime.sendMessage({
      type: "aynayn-open-link",
      url: url
    });
    if (result && typeof result.catch === "function") {
      result.catch(function () {
        return null;
      });
    }
    return true;
  }

  function redirectLink(event) {
    if (event.button !== 0) {
      return;
    }

    var element = event.target;
    var url = null;
    while (element && element !== document) {
      url = linkUrl(element);
      if (url) {
        break;
      }
      element = element.parentNode;
    }

    sendRedirect(event, url);
  }

  function formUrl(form) {
    if (!form || typeof form.getAttribute !== "function" || form.getAttribute("data-native-tab") !== "true") {
      return null;
    }

    var action = form.getAttribute("action");
    if (!isUrlSane(action)) {
      return null;
    }

    try {
      var destination = new URL(action);
      new FormData(form).forEach(function (value, name) {
        if (typeof value === "string") {
          destination.searchParams.append(name, value);
        }
      });
      return destination.href;
    } catch (error) {
      return null;
    }
  }

  function redirectFormSubmit(event) {
    sendRedirect(event, formUrl(event.target));
  }

  document.addEventListener("click", redirectLink, true);
  document.addEventListener("submit", redirectFormSubmit, true);
})();
