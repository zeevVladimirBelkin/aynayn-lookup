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
import { normalizeServiceNavigationUrl } from "../service-tab-open.js";
import { DEFAULT_SERVICE_FRAME_SANDBOX, LOCAL_DOCUMENT_FRAME_SANDBOX } from "./constants.js";

export function serviceFrameOrigin(service) {
    try {
      return new URL(String(service && service.url || "")).origin;
    } catch (error) {
      return "";
    }
  }

export function applyServiceFrameUrlCleanup(service, frame, value) {
    const cleanUrl = normalizeServiceNavigationUrl(service, value);
    if (cleanUrl === value) return false;
    service.currentUrl = cleanUrl;
    frame.aynaynCurrentUrl = cleanUrl;
    service._urlParameterRemoved = true;
    // A soft URL update must not interrupt Google's still-loading answer.
    // Clean history now; retry the initialized context only on an explicit refusal.
    frame.contentWindow.postMessage({
      type: "aynayn-service-frame-clean-url", url: cleanUrl
    }, new URL(cleanUrl).origin);
    return false;
  }

export function retryServiceFrameWithoutUrlParameters(service, frame, value) {
    if (!service._urlParameterRemoved || service._urlParameterRedirectRetried) return false;
    const cleanUrl = normalizeServiceNavigationUrl(service, value);
    try {
      const url = new URL(cleanUrl);
      const providerUrl = new URL(service.url);
      if (url.origin !== providerUrl.origin || url.pathname !== providerUrl.pathname) return false;
    } catch (error) { return false; }
    service._urlParameterRedirectRetried = true;
    service.currentUrl = cleanUrl;
    frame.aynaynCurrentUrl = cleanUrl;
    frame.src = cleanUrl;
    return true;
  }

export function createServiceKey(service, index) {
    return "service-" + String(index) + "-" +
      service.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

export function currentFrameUrl(frame) {
    if (!frame) {
      return "";
    }

    try {
      return frame.contentWindow && frame.contentWindow.location
        ? frame.contentWindow.location.href || frame.src || ""
        : frame.src || "";
    } catch (error) {
      return frame.aynaynCurrentUrl || frame.src || "";
    }
  }

export function requestServiceFrameLocation(frame) {
    try {
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({
          type: "aynayn-service-frame-location-request",
          frameName: frame.name
        }, "*");
      }
    } catch (error) {
      return;
    }
  }

export function requestDirectFrameScroll(service, frame) {
    const frameOptions = frame?.aynaynPreviewAttempt?.frameOptions || service?.frameOptions;
    if (!service || !frame || (!service.scrollRule && !frameOptions)) {
      return;
    }

    const targetUrl = currentFrameUrl(frame) || service.currentUrl || service.url;
    const embeddedFrame =
      String(targetUrl || "").indexOf("data:") === 0 ||
      String(targetUrl || "") === "about:srcdoc" ||
      (
        typeof frame.hasAttribute === "function" &&
        frame.hasAttribute("srcdoc")
      );
    if (!embeddedFrame && !isPersistableFrameUrl(targetUrl)) {
      return;
    }

    try {
      let message = {
        type: "aynayn-embedded-frame-scroll"
      };
      let targetOrigin = "*";

      if (!embeddedFrame) {
        const urlOrigin = new URL(targetUrl).origin;
        const sandbox = typeof frame.getAttribute === "function"
          ? frame.getAttribute("sandbox")
          : null;
        targetOrigin = sandbox !== null &&
          String(sandbox).split(/\s+/).indexOf("allow-same-origin") < 0
          ? "*"
          : urlOrigin;
        message = {
          type: "aynayn-direct-frame-scroll",
          frameOptions: frameOptions || {},
          scrollRule: service.scrollRule
        };
      }

      frame.contentWindow.postMessage(message, targetOrigin);
    } catch (error) {
      return;
    }
  }

export function discardRetainedDirectFrameProbe(result) {
    if (result && result.probePane) {
      result.probePane.remove();
      result.probePane = null;
      result.probeFrame = null;
      return;
    }
    if (result && result.probeFrame) {
      result.probeFrame.remove();
      result.probeFrame = null;
    }
  }

export function isUsableFrameUrl(url) {
    const normalized = String(url || "").trim();
    return Boolean(normalized) && normalized !== "about:blank";
  }

export function isPersistableFrameUrl(url) {
    const normalized = String(url || "").trim();
    if (!normalized || normalized === "about:blank") {
      return false;
    }

    return normalized.indexOf("data:") !== 0 && normalized.indexOf("about:srcdoc") !== 0;
  }

export function serviceFrameSandbox(service) {
    if (service?.cdslArticleHtml) return "";
    if (service && typeof service.frameSandbox === "string" && service.frameSandbox.trim()) {
      return service.frameSandbox;
    }

    const url = String(service && (service.currentUrl || service.url) || "");
    if (url.indexOf("data:") === 0) {
      return LOCAL_DOCUMENT_FRAME_SANDBOX;
    }

    return DEFAULT_SERVICE_FRAME_SANDBOX;
  }

export function serviceDisplayRequest(service, nextUrl) {
    if (
      service &&
      service.probe &&
      typeof service.probe.requestFactory === "function"
    ) {
      return service.probe.requestFactory(
        service.resolvedQuery || service.note || ""
      );
    }

    if (service && service.request && service.request.url) {
      return service.request;
    }

    return { method: "GET", url: nextUrl };
  }
