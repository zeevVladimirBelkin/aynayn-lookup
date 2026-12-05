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
import { verificationOrigins } from "../provider-verification.js";
import { EMBED_FETCH_TIMEOUT_MS, DIRECT_FRAME_PROBE_GRACE_MS } from "./constants.js";
import { applyServiceFrameUrlCleanup, retryServiceFrameWithoutUrlParameters, serviceFrameSandbox } from "./frame-utils.js";
import { ResultComponent } from "./component.js";

export class DirectFrameProbe extends ResultComponent {
  constructor({ document = globalThis.document, getRunId, onVerification, onVerificationEnd } = {}) {
    super(document);
    const self = this;
    self.dictPaneStack = self.document.getElementById("dict-pane-stack");
    self.sequence = 0;
    Object.assign(self, { getRunId, onVerification, onVerificationEnd });
  }

  isVerificationChallengeUrl(service, url) {
    const self = this;
    const prefixes = service && service.verification && service.verification.challenge
      ? service.verification.challenge.urlPrefixes || []
      : [];
    const candidateUrl = String(url || "");
    return prefixes.some(function (prefix) {
      return prefix && candidateUrl.indexOf(String(prefix)) === 0;
    });
  }

  directFrameProbeWaitMs(rule) {
    const self = this;
    const waitMs = Number(rule && rule.waitMs);
    return isFinite(waitMs) && waitMs >= 0 ? waitMs : EMBED_FETCH_TIMEOUT_MS;
  }

  probeDirectFrameUrl(service, url, presenceRule, runId, signal, accessHooks) {
    const self = this;
    url = normalizeServiceNavigationUrl(service, url);
    return new Promise(function (resolve) {
      let targetOrigin;
      try {
        targetOrigin = new URL(url).origin;
      } catch (error) {
        resolve({ status: "probe_failed" });
        return;
      }

      const pane = self.document.createElement("div");
      const frame = self.document.createElement("iframe");
      let requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++self.sequence);
      let settled = false;
      let presenceRequested = false;
      let bridgeReadyReceived = false;
      let requestedDocumentUrl = url;
      let timeoutId = 0;
      let challenged = false;
      let resolvedUrl = url;
      const origins = service.verification ? verificationOrigins(service) : [targetOrigin];
      // Desktop application UIs need a live viewport while their rendered probe loads.
      const requiresLayout = Boolean(service.probe && service.probe.requiresLayout);
      const probeLeft = requiresLayout ? "0" : "-10000px";
      const probeWidth = requiresLayout
        ? String(Math.max(320, self.document.documentElement.clientWidth || 800)) + "px" : "1px";
      const probeHeight = requiresLayout
        ? String(Math.max(320, self.document.documentElement.clientHeight || 600)) + "px" : "1px";

      pane.className = "direct-frame-probe-pane";
      pane.setAttribute("aria-hidden", "true");
      pane.style.position = "fixed";
      pane.style.left = probeLeft;
      pane.style.top = "0";
      pane.style.width = probeWidth;
      pane.style.height = probeHeight;
      pane.style.opacity = "0";
      pane.style.pointerEvents = "none";

      frame.className = "direct-frame-probe";
      frame.setAttribute("aria-hidden", "true");
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.tabIndex = -1;
      frame.style.position = "fixed";
      frame.style.left = probeLeft;
      frame.style.top = "0";
      frame.style.width = probeWidth;
      frame.style.height = probeHeight;
      frame.style.opacity = "0";
      frame.style.pointerEvents = "none";

      const sandbox = serviceFrameSandbox(service);
      frame.setAttribute("sandbox", sandbox);

      function finish(status) {
        if (settled) {
          return;
        }

        settled = true;
        self.window.removeEventListener("message", handleMessage);
        frame.removeEventListener("load", handleLoad);
        if (signal) {
          signal.removeEventListener("abort", handleAbort);
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        const retainFrame = status === "found";
        if (service._verificationView) self.onVerificationEnd(service);
        if (!retainFrame) {
          pane.remove();
        }
        resolve({
          frame: retainFrame ? frame : null,
          pane: retainFrame ? pane : null,
          url: resolvedUrl,
          status: status
        });
      }

      function handleAbort() {
        finish("probe_cancelled");
      }

      function requireVerification(challengeUrl) {
        challenged = true;
        clearTimeout(timeoutId);
        if (accessHooks) accessHooks.pause();
        self.onVerification(service, frame, pane, runId, challengeUrl,
          function () {
            if (settled || runId !== self.getRunId()) return;
            frame.src = service._verificationUrl ? service.url : url;
          }, function () {
            if (accessHooks) accessHooks.skip();
            else finish("probe_failed");
          });
      }

      function requestPresence() {
        if (settled || presenceRequested) {
          return;
        }
        if (runId !== self.getRunId()) {
          finish("probe_failed");
          return;
        }

        presenceRequested = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (!challenged) {
          timeoutId = setTimeout(function () {
            finish(bridgeReadyReceived && presenceRule.notFoundOnTimeout ? "not_found" : "probe_failed");
          }, self.directFrameProbeWaitMs(presenceRule) + DIRECT_FRAME_PROBE_GRACE_MS);
        }

        try {
          for (const origin of origins) frame.contentWindow.postMessage({
            frameOptions: service.frameOptions || {},
            presenceRule: presenceRule,
            verificationRule: service.verification && service.verification.challenge,
            requestId: requestId,
            type: "aynayn-direct-frame-presence"
          }, origin);
        } catch (error) {
          finish("probe_failed");
        }
      }

      function handleMessage(event) {
        const message = event.data;
        if (
          event.source !== frame.contentWindow ||
          !origins.includes(event.origin) ||
          !message
        ) {
          return;
        }

        if (![
          "aynayn-direct-frame-ready", "aynayn-service-frame-location",
          "aynayn-direct-frame-presence-result", "aynayn-google-ai-overview-unavailable"
        ].includes(message.type)) return;
        if (message.type === "aynayn-google-ai-overview-unavailable" && message.reason !== "language") return;
        if (
          message.type === "aynayn-direct-frame-presence-result" && (
            message.requestId !== requestId ||
            !["found", "not_found", "probe_failed", "verification_required", "verification_cleared"].includes(message.status)
          )
        ) return;

        const reportedUrl = String(message.url || url);
        const cleanUrl = normalizeServiceNavigationUrl(service, reportedUrl);
        if (cleanUrl !== reportedUrl) {
          resolvedUrl = cleanUrl;
          applyServiceFrameUrlCleanup(service, frame, reportedUrl);
        }
        if (
          message.type === "aynayn-google-ai-overview-unavailable" ||
          (message.type === "aynayn-direct-frame-presence-result" && message.status === "not_found")
        ) {
          if (
            service._urlParameterRemoved && !service._urlParameterRedirectRetried &&
            retryServiceFrameWithoutUrlParameters(service, frame, cleanUrl)
          ) {
            presenceRequested = false;
            bridgeReadyReceived = false;
            requestedDocumentUrl = cleanUrl;
            requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++self.sequence);
            if (timeoutId) clearTimeout(timeoutId);
            timeoutId = setTimeout(function () { finish("probe_failed"); }, self.directFrameProbeWaitMs(presenceRule));
            return;
          }
          if (message.type === "aynayn-google-ai-overview-unavailable") return;
        }
        if (message.type === "aynayn-service-frame-location") return;

        if (message.type === "aynayn-direct-frame-ready") {
          if (self.isVerificationChallengeUrl(service, message.url)) {
            requireVerification(message.url);
            return;
          }
          bridgeReadyReceived = true;
          const readyUrl = cleanUrl;
          if (readyUrl !== requestedDocumentUrl) {
            requestedDocumentUrl = readyUrl;
            if (presenceRequested) {
              presenceRequested = false;
              requestId = "direct-frame-probe-" + String(Date.now()) + "-" + String(++self.sequence);
            }
          }
          requestPresence();
          return;
        }

        if (
          message.type !== "aynayn-direct-frame-presence-result" ||
          message.requestId !== requestId ||
          !["found", "not_found", "probe_failed", "verification_required", "verification_cleared"].includes(message.status)
        ) {
          return;
        }

        if (message.status === "verification_required") {
          if (!service.verification) return;
          requireVerification(message.url);
          return;
        }
        if (message.status === "verification_cleared") {
          if (!challenged) return;
          challenged = false;
          if (accessHooks) accessHooks.resume();
          presenceRequested = false;
          requestPresence();
          return;
        }
        try {
          if (origins.includes(new URL(message.url).origin)) resolvedUrl = cleanUrl;
        } catch (error) { /* Keep the requested URL. */ }
        finish(message.status);
      }

      function handleLoad() {
        if (challenged) presenceRequested = false;
        requestPresence();
      }

      if (signal && signal.aborted) {
        finish("probe_cancelled");
        return;
      }
      if (signal) {
        signal.addEventListener("abort", handleAbort, { once: true });
      }

      self.window.addEventListener("message", handleMessage);
      frame.addEventListener("load", handleLoad);
      timeoutId = setTimeout(function () {
        finish("probe_failed");
      }, self.directFrameProbeWaitMs(presenceRule));
      frame.src = url;
      pane.appendChild(frame);
      (requiresLayout ? self.document.body : (self.dictPaneStack || self.document.body)).appendChild(pane);
      if (service._verificationUrl) requireVerification(service._verificationUrl);
    });
  }
}
