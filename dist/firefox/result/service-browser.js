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
import { AynAyn } from "../common-module.js";
import * as AynAynProviders from "../providers/providers.js";
import { CHATGPT_ORIGIN, CHATGPT_SIGN_IN_URL, guestLookupUrl, isChatGptLookupUrl, isHomeUrl, isLoginUrl, prepareChatGptPreview } from "../providers/chatgpt.js";
import { mountCdslArticle } from "../providers/cdsl-article.js";
import { openServiceInBrowserTab, normalizeServiceNavigationUrl } from "../service-tab-open.js";
import { verificationOrigins } from "../provider-verification.js";
import { DEFAULT_BROWSER_ZOOM, MIN_BROWSER_ZOOM, MAX_BROWSER_ZOOM, GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS, GOOGLE_AI_UNAVAILABLE_RETRY_DELAY_MS } from "./constants.js";
import { notFoundFallbackServiceFor } from "./service-labels.js";
import { serviceFrameOrigin, applyServiceFrameUrlCleanup, retryServiceFrameWithoutUrlParameters, createServiceKey, currentFrameUrl, requestServiceFrameLocation, requestDirectFrameScroll, discardRetainedDirectFrameProbe, isUsableFrameUrl, isPersistableFrameUrl, serviceFrameSandbox, serviceDisplayRequest } from "./frame-utils.js";
import { toggleHidden } from "./dom.js";
import { isProbeFailureStatus } from "./service-status.js";
import { ResultComponent } from "./component.js";
import { ServiceProber } from "./service-prober.js";
import { ServiceState } from "./service-state.js";
import { ServiceStrip } from "./service-strip.js";

export class ServiceBrowser extends ResultComponent {
  constructor({ document = globalThis.document, onStatus, onLayout, onLookupSettled, getTranslitModel, switchToLocal, onStickyChange } = {}) {
    super(document);
    const self = this;
    self.lookupProgress = self.document.getElementById("lookup-progress");
    self.browserLoading = self.document.getElementById("browser-loading");
    self.serviceStrip = self.document.getElementById("service-strip");
    self.previewEmpty = self.document.getElementById("preview-empty");
    self.dictPaneStack = self.document.getElementById("dict-pane-stack");
    self.providerTitleBar = document.getElementById("provider-title-bar");
    self.providerPageTitle = document.getElementById("provider-page-title");
    if (self.providerPageTitle) {
      self.listen(self.providerPageTitle, "click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const url = self.providerPageTitle.getAttribute("href");
        if (!url) return;
        event.preventDefault();
        self.createProviderTab({ url, active: true }).catch(() => {
          self.onStatus("Unable to open the provider in a browser tab.");
        });
      });
    }
    self.providerPageIcon = document.getElementById("provider-page-icon");
    if (self.providerPageIcon) {
      self.listen(self.providerPageIcon, "load", () => {
        self.providerPageIcon.hidden = !self.providerPageIcon.naturalWidth;
      });
      self.listen(self.providerPageIcon, "error", () => { self.providerPageIcon.hidden = true; });
    }
    document.getElementById("hide-provider-title")?.addEventListener("click", () => {
      if (self.selectedService) self.selectedService.pageTitleHidden = true;
      self.syncProviderTitle();
    });
    self.openSelectedServiceButton = self.document.getElementById("open-selected-service");
    self.reloadSelectedPreviewButton = self.document.getElementById("reload-selected-preview");
    self.browserBackButton = self.document.getElementById("browser-back");
    self.zoomInButton = self.document.getElementById("zoom-in");
    self.zoomOutButton = self.document.getElementById("zoom-out");
    self.services = [];
    self.selectedService = null;
    self.hasManualServiceSelection = false;
    self.isProbing = false;
    self.hiddenSelectedService = null;
    self.onlineSourcesVisible = true;
    self.browserTabActionButtons = [];
    self.browserStatusTimer = 0;
    self.sequence = 0;
    Object.assign(self, { onStatus, onLayout, onLookupSettled, getTranslitModel, switchToLocal, onStickyChange });
    self.strip = new ServiceStrip({ document, onSelect: self.openServiceByKey });
    self.prober = new ServiceProber({ document,
      onService: self.appendResolvedService, onProgress: self.updateProbeProgress,
      onCandidateComplete: self.selectFirstAvailable,
      onComplete: self.probingComplete, onVerification: self.showServiceVerification,
      onVerificationEnd: self.endServiceVerification, onRetry: self.waitForProviderRetry });
  }

  getVisibleServices() {
    return this.onlineSourcesVisible ? this.services : this.services.filter(service => service.groupTitle === "Tools");
  }

  hasOnlineResults() {
    return this.services.some(service =>
      service.groupTitle !== "Tools" && service.probeStatus !== "verification_required");
  }

  setOnlineSourcesVisible(visible) {
    if (this.onlineSourcesVisible === visible) return;
    this.onlineSourcesVisible = visible;
    if (!visible) {
      this.hiddenSelectedService = this.selectedService;
      this.prober.cancel();
      this.isProbing = false;
      this.clearBrowserStatusTimer();
      for (const service of this.services) this.clearGoogleAiUnavailableRetry(service);
    }

    const available = this.getVisibleServices();
    const preferred = (visible && this.hiddenSelectedService) || this.selectedService;
    if (visible) this.hiddenSelectedService = null;
    this.selectedService = available.includes(preferred) ? preferred : available[0] || null;
    if (this.selectedService && !this.selectedService.frame?.aynaynServiceLoadBound) {
      this.openService(this.selectedService);
    } else {
      this.setActiveServiceChrome();
      this.syncBrowserButtons();
    }
    this.onLayout();
  }

  syncBrowserLoadingOverlay() {
    const self = this;
    if (!self.browserLoading) {
      return;
    }
    const loading = self.selectedService
      ? Boolean(self.selectedService.loading || !self.selectedService.loaded || (
          self.selectedService.frameOptions &&
          Array.isArray(self.selectedService.frameOptions.loadingReadySelectors) &&
          self.selectedService.frameOptions.loadingReadySelectors.length &&
          !self.selectedService.renderedReady
        ))
      : Boolean(self.lookupProgress && !self.lookupProgress.hidden);
    self.browserLoading.hidden = !loading;
    if (self.dictPaneStack) {
      self.dictPaneStack.setAttribute("aria-busy", loading ? "true" : "false");
    }
  }

  serviceForFrameSource(source) {
    const self = this;
    for (const service of self.services) {
      if (service.frame && service.frame.contentWindow === source) {
        return service;
      }
    }
    return null;
  }

  isEmbeddedServiceFrameSource(source) {
    const self = this;
    const service = self.serviceForFrameSource(source);
    return Boolean(service && (self.onlineSourcesVisible !== false || service.groupTitle === "Tools"));
  }

  removeUnavailableGoogleAiService(service) {
    const self = this;
    self.clearGoogleAiUnavailableRetry(service);
    const serviceIndex = self.services.indexOf(service);
    if (serviceIndex < 0) {
      return;
    }

    const wasSelected = self.selectedService === service;
    if (service.button) {
      service.button.remove();
    }
    if (service.pane) {
      service.pane.remove();
    } else if (service.frame) {
      service.frame.remove();
    }
    self.services.splice(serviceIndex, 1);

    if (wasSelected) {
      self.selectedService = null;
      if (self.services.length) {
        self.openService(self.services[0]);
      }
    }

    if (!self.selectedService) {
      toggleHidden(self.previewEmpty, false);
      toggleHidden(self.dictPaneStack, true);
      self.previewEmpty.textContent = "No enabled online sources reported results for this lookup.";
      self.onStatus(self.lookupReadyStatus() + " No enabled online sources reported results for this lookup.");
    }
    self.setActiveServiceChrome();
    self.syncBrowserButtons();
    self.onLayout();
  }

  async replaceUnavailableGoogleAiService(service) {
    const self = this;
    if (!service || service.notFoundFallbackPending) {
      return;
    }

    self.clearGoogleAiUnavailableRetry(service);
    let fallbackService = notFoundFallbackServiceFor(service);
    if (!fallbackService) {
      self.removeUnavailableGoogleAiService(service);
      return;
    }

    if (fallbackService.googleAiMode && service._aiModeInputs) {
      service._aiModeInputs.add(service.note);
    }
    service.notFoundFallbackPending = true;
    const runId = self.prober.runId;
    let resolution;
    try {
      if (fallbackService.verification) {
        fallbackService = Object.assign({}, fallbackService, {
          probeOrder: service.probeOrder, _requestQueue: service._requestQueue,
          _aiModeInputs: service._aiModeInputs
        });
        const resolveFallback = async function () {
          const result = await self.prober.resolveServiceCandidate(fallbackService, runId);
          fallbackService = result.candidate;
          return result.resolution;
        };
        resolution = service._requestQueue
          ? await service._requestQueue.run(fallbackService.verification.group, resolveFallback)
          : await resolveFallback();
        resolution = resolution || { status: "probe_failed" };
      } else {
        resolution = await AynAynProviders.resolveService(fallbackService);
      }
    } catch (error) {
      resolution = { status: "probe_failed" };
    }

    if (self.services.indexOf(service) < 0 || runId !== self.prober.runId) {
      service.notFoundFallbackPending = false;
      discardRetainedDirectFrameProbe(resolution);
      return;
    }
    if (isProbeFailureStatus(resolution.status)) {
      self.removeUnavailableGoogleAiService(service);
      return;
    }

    const wasSelected = self.selectedService === service;
    if (service.pane) {
      service.pane.remove();
    } else if (service.frame) {
      service.frame.remove();
    }

    service.replaceDefinition(fallbackService);
    Object.assign(service, {
      browserTabActions: [],
      currentUrl: resolution.url || fallbackService.url,
      embedDirect: Boolean(resolution.probeFrame),
      frame: resolution.probeFrame || null,
      frameCredentialless: false,
      frameSandbox: resolution.probeFrame ? fallbackService.frameSandbox : "",
      googleAiTranslation: Boolean(fallbackService.googleAiTranslation),
      loaded: Boolean(resolution.probeFrame),
      notFoundFallbackPending: false,
      notFoundFallbackService: null,
      pane: resolution.probePane || null,
      probeStatus: resolution.status || "found",
      requiresFrameHeaderSupport: Boolean(
        fallbackService.googleAiTranslation && fallbackService.requiresFrameHeaderSupport
      ),
      resolvedQuery: resolution.query || fallbackService.note || "",
      sourceUrl: resolution.sourceUrl || fallbackService.sourceUrl || fallbackService.url
    });

    if (service.button) {
      service.button.textContent = service.chipLabel;
      service.button.title = service.groupTitle + ": " + service.title;
    }

    if (wasSelected || !self.selectedService) {
      self.openService(service);
    } else {
      self.setActiveServiceChrome();
      self.syncBrowserButtons();
    }
    self.onLayout();
  }

  clearGoogleAiUnavailableRetry(service) {
    const self = this;
    if (!service) {
      return;
    }

    if (service.googleAiUnavailableRetryTimer) {
      clearTimeout(service.googleAiUnavailableRetryTimer);
    }
    service.googleAiUnavailableRetryTimer = 0;
  }

  retryUnavailableGoogleAiService(service) {
    const self = this;
    if (
      !service ||
      !service.googleAiTranslation ||
      self.services.indexOf(service) < 0 ||
      service.googleAiUnavailableRetryTimer
    ) {
      return;
    }

    const failedAttempts = (Number(service.googleAiUnavailableAttempts) || 0) + 1;
    service.googleAiUnavailableAttempts = failedAttempts;
    if (failedAttempts >= GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS) {
      return self.replaceUnavailableGoogleAiService(service);
    }

    const nextAttempt = failedAttempts + 1;
    const retryDelayMs = GOOGLE_AI_UNAVAILABLE_RETRY_DELAY_MS * failedAttempts;
    self.onStatus(
      "Google AI is temporarily unavailable. Retrying " + service.title +
      " (attempt " + String(nextAttempt) + " of " +
      String(GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS) + ") in " +
      String(Math.ceil(retryDelayMs / 1000)) + " seconds."
    );
    service.googleAiUnavailableRetryTimer = setTimeout(function () {
      service.googleAiUnavailableRetryTimer = 0;
      if (
        self.services.indexOf(service) < 0 ||
        !service.googleAiTranslation
      ) {
        return;
      }

      if (self.selectedService === service) {
        self.openService(service, {
          forceReload: true,
          googleAiUnavailableRetry: true
        });
        return;
      }

      self.discardServiceFrame(service);
      const frame = self.ensureServiceFrame(service);
      self.loadServiceFrame(service, frame, { forceReload: true }).catch(function () {
        frame.src = service.currentUrl || service.url;
      });
    }, retryDelayMs);
  }

  handleEmbeddedServiceMessage(event) {
    const self = this;
    const message = event.data;
    if (self.onlineSourcesVisible === false || !message || ![
      "aynayn-google-ai-overview-unavailable", "aynayn-chatgpt-lookup-failure"
    ].includes(message.type)) {
      return;
    }

    const service = self.serviceForFrameSource(event.source);
    if (!service) return;
    if (message.type === "aynayn-chatgpt-lookup-failure") {
      const attempt = service.frame?.aynaynPreviewAttempt;
      if (event.origin === CHATGPT_ORIGIN && Number.isInteger(message.attempt) &&
          message.attempt === attempt?.frameOptions?.chatGptRecoveryAttempt) {
        self.showPreviewFailure(service, service.frame, attempt);
      }
      return;
    }

    if (
      service.probeStatus === "verification_required" ||
      !service.googleAiTranslation ||
      event.origin !== serviceFrameOrigin(service)
    ) {
      return;
    }

    if (message.reason === "language") {
      const url = message.url || service.currentUrl || service.url;
      applyServiceFrameUrlCleanup(service, service.frame, url);
      if (retryServiceFrameWithoutUrlParameters(service, service.frame, url)) return;
      return self.replaceUnavailableGoogleAiService(service);
    }
    if (
      message.reason === "missing" && service.notFoundFallbackService &&
      service.notFoundFallbackService.googleAiMode
    ) {
      return self.replaceUnavailableGoogleAiService(service);
    }
    return self.retryUnavailableGoogleAiService(service);
  }

  handleServiceFrameLoadingMessage(event) {
    const self = this;
    const message = event.data;
    if (!message || ![
      "aynayn-direct-frame-ready", "aynayn-service-frame-content-ready"
    ].includes(message.type)) {
      return;
    }
    const service = self.serviceForFrameSource(event.source);
    if (!service || !service.frame) {
      return;
    }
    let navigationUrl;
    try {
      const url = new URL(String(message.url || ""));
      if (!["http:", "https:"].includes(url.protocol) ||
          (event.origin !== "null" && event.origin !== url.origin)) {
        return;
      }
      navigationUrl = normalizeServiceNavigationUrl(service, url.href).split("#")[0];
    } catch (error) {
      return;
    }
    if (message.type === "aynayn-direct-frame-ready") {
      service.frameBridgeReady = true;
      service.renderedReady = false;
      service.frameLoadingUrl = navigationUrl;
      service.loading = true;
      requestServiceFrameLocation(service.frame);
      requestDirectFrameScroll(service, service.frame);
    } else {
      if (service.frameLoadingUrl && service.frameLoadingUrl !== navigationUrl) {
        return;
      }
      service.frameBridgeReady = true;
      if (message.renderedReady === true || message.readinessTimedOut === true) {
        service.renderedReady = true;
      }
      service.loading = false;
      service.loaded = true;
      requestDirectFrameScroll(service, service.frame);
      if (self.selectedService && self.selectedService.key === service.key) {
        self.clearBrowserStatusTimer();
        self.onStatus(message.readinessTimedOut ? "Source did not finish loading." : self.embeddedReadyStatus());
        self.syncBrowserButtons();
      }
    }
    self.syncBrowserLoadingOverlay();
  }

  handleServiceFrameLocationMessage(event) {
    const self = this;
    const message = event.data;
    if (
      !message ||
      ![
        "aynayn-direct-frame-ready",
        "aynayn-service-frame-location"
      ].includes(message.type)
    ) {
      return;
    }

    const service = self.serviceForFrameSource(event.source);
    if (!service || !service.frame) {
      return;
    }

    try {
      const url = new URL(String(message.url || ""));
      if (
        !["http:", "https:"].includes(url.protocol) ||
        (event.origin !== "null" && event.origin !== url.origin)
      ) {
        return;
      }

      const cleanUrl = normalizeServiceNavigationUrl(service, url.href);
      service.currentUrl = cleanUrl;
      service.frame.aynaynCurrentUrl = cleanUrl;
      if (message.type === "aynayn-service-frame-location" && typeof message.title === "string") {
        service.pageTitle = message.title.slice(0, 512).trim();
        service.pageTitleUrl = !url.username && !url.password ? url.href : "";
        const icon = typeof message.icon === "string" && URL.canParse(message.icon)
          ? new URL(message.icon) : null;
        service.pageIcon = icon?.origin === url.origin && icon.protocol === url.protocol &&
          !icon.username && !icon.password ? icon.href : "";
        if (self.selectedService === service) self.syncProviderTitle();
      }
      applyServiceFrameUrlCleanup(service, service.frame, url.href);
    } catch (error) {
      return;
    }
  }

  handleEmbeddedSelectionMessage(event) {
    const self = this;
    const message = event.data;

    if (
      event.origin !== "null" ||
      !message ||
      message.type !== "aynayn-embedded-selection" ||
      !self.isEmbeddedServiceFrameSource(event.source)
    ) {
      return;
    }

    try {
      const maybePromise = AynAyn.rawApi.runtime.sendMessage({
        type: "aynayn-selection",
        selection: AynAyn.normalizeText(message.selection)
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

  hasClickableWords() {
    const self = this;
    if (!self.getTranslitModel()) {
      return false;
    }

    return self.getTranslitModel().parts.filter(function (part) {
      return part.isword;
    }).length > 1;
  }

  lookupReadyStatus() {
    const self = this;
    if (self.hasClickableWords()) {
      return "Lookup ready. Click a word in the upper pane to rerun the search on that unit.";
    }

    return "Lookup ready.";
  }

  embeddedReadyStatus() {
    const self = this;
    if (self.selectedService?.frame?.aynaynOpenFailedPreview) return "Unable to load the provider in this window.";
    if (self.selectedService && self.selectedService.probeStatus === "verification_required") {
      return "Complete the provider verification below to continue.";
    }
    let message = "Embedded source ready.";

    if (self.hasClickableWords()) {
      message += " Click a word in the upper pane to rerun the search on that unit.";
    }

    return message;
  }

  clearBrowserStatusTimer() {
    const self = this;
    if (self.browserStatusTimer) {
      clearTimeout(self.browserStatusTimer);
      self.browserStatusTimer = 0;
    }
  }

  syncBrowserTabActionButtons() {
    const self = this;
    for (const button of self.browserTabActionButtons) {
      button.remove();
    }
    self.browserTabActionButtons = [];

    const service = self.selectedService;
    const actions = service && Array.isArray(service.browserTabActions)
      ? service.browserTabActions
      : [];
    let insertionPoint = self.openSelectedServiceButton;
    for (const action of actions) {
      if (
        !action ||
        !action.id ||
        !action.title ||
        !action.buttonClass
      ) {
        continue;
      }

      const button = self.document.createElement("button");
      button.type = "button";
      button.className =
        "browser-toolbar-button browser-toolbar-button--icon " +
        action.buttonClass;
      button.title = action.title;
      button.setAttribute("aria-label", action.title);
      button.setAttribute("data-browser-tab-action", action.id);
      button.addEventListener("click", function () {
        openServiceInBrowserTab(
          service,
          currentFrameUrl(service.frame),
          {
            createTab: AynAyn.createTab,
            document: self.document
          },
          action
        );
      });
      insertionPoint.after(button);
      insertionPoint = button;
      self.browserTabActionButtons.push(button);
    }
  }

  syncProviderTitle() {
    if (!this.providerTitleBar || !this.providerPageTitle) return;
    const service = this.selectedService;
    const failedAttempt = service?.frame?.aynaynOpenFailedPreview ? service.frame.aynaynPreviewAttempt : null;
    const title = service && !service.pageTitleHidden
      ? service.pageTitle || (failedAttempt ? service.title : "") : "";
    this.providerPageTitle.textContent = title;
    const url = title ? this.providerTabUrl(service, failedAttempt?.destination || service.pageTitleUrl || "") : "";
    this.providerPageTitle.title = url.replace(/(?:%[\da-f]{2})+/gi, encoded => {
      try {
        return decodeURI(encoded);
      } catch {
        return encoded;
      }
    });
    if (url) this.providerPageTitle.setAttribute("href", url);
    else this.providerPageTitle.removeAttribute("href");
    this.providerTitleBar.hidden = !title;
    const icon = this.providerPageIcon;
    const iconUrl = title ? service.pageIcon || "" : "";
    if (icon && iconUrl !== (icon.getAttribute("src") || "")) {
      icon.hidden = true;
      if (iconUrl) icon.src = iconUrl;
      else icon.removeAttribute("src");
    }
  }

  syncBrowserButtons() {
    const self = this;
    self.syncProviderTitle();
    const hasService = Boolean(self.selectedService);
    self.openSelectedServiceButton.disabled = !hasService;
    self.reloadSelectedPreviewButton.disabled = !hasService;
    self.zoomInButton.disabled = !hasService;
    self.zoomOutButton.disabled = !hasService;
    self.browserBackButton.disabled = !hasService || Boolean(self.selectedService?.cdslArticleHtml) ||
      Boolean(self.selectedService?.frame?.aynaynOpenFailedPreview && !self.selectedService.backUrl);
    self.syncBrowserTabActionButtons();
  }

  serviceBrowserZoom(service) {
    const self = this;
    const zoom = Number(service && service.browserZoom);
    if (!Number.isFinite(zoom)) {
      return DEFAULT_BROWSER_ZOOM;
    }

    return Math.max(MIN_BROWSER_ZOOM, Math.min(MAX_BROWSER_ZOOM, zoom));
  }

  applyZoomToFrame(service, frame) {
    const self = this;
    const zoom = self.serviceBrowserZoom(service);
    frame.style.width = "100%";
    frame.style.height = frame.parentNode && frame.parentNode.classList.contains("has-verification")
      ? "calc(100% - 74px)" : "100%";

    if ("zoom" in frame.style) {
      frame.style.zoom = zoom.toFixed(2);
      frame.style.transform = "";
      frame.style.transformOrigin = "";
      return;
    }

    frame.style.zoom = "";
    frame.style.transform = zoom === 1 ? "" : "scale(" + zoom.toFixed(2) + ")";
    frame.style.transformOrigin = zoom === 1 ? "" : "top left";
  }

  applyBrowserZoom() {
    const self = this;
    if (self.selectedService && self.selectedService.frame) {
      self.applyZoomToFrame(self.selectedService, self.selectedService.frame);
    }
  }

  resetBrowserPane(message) {
    const self = this;
    self.prober.cancel();
    self.isProbing = false;
    self.hasManualServiceSelection = false;
    for (const service of self.services) {
      self.clearGoogleAiUnavailableRetry(service);
    }
    self.services = [];
    self.selectedService = null;
    self.hiddenSelectedService = null;
    self.clearBrowserStatusTimer();
    self.serviceStrip.innerHTML = "";
    self.dictPaneStack.innerHTML = "";
    toggleHidden(self.previewEmpty, false);
    toggleHidden(self.dictPaneStack, true);
    self.previewEmpty.textContent = message || "Run a lookup to populate the source strip and browser pane.";
    self.syncBrowserLoadingOverlay();
    self.syncBrowserButtons();
    self.onLayout();
  }

  showServiceVerification(service, frame, pane, runId, challengeUrl, retry, skip) {
    const self = this;
    if (runId !== self.prober.runId || service._verificationView) return;
    const allowedOrigins = verificationOrigins(service);
    let safeUrl = service.url;
    try {
      if (allowedOrigins.includes(new URL(challengeUrl).origin)) safeUrl = challengeUrl;
    } catch (error) {
      // Keep the provider's original URL if the reported location is invalid.
    }
    const view = new ServiceState(service, {
      key: createServiceKey(service, service.probeOrder),
      chipLabel: service.chipLabel + " (verification)",
      currentUrl: safeUrl,
      embedDirect: true,
      frame: frame,
      frameCredentialless: false,
      frameSandbox: service.verification.frameSandbox || service.frameSandbox,
      pane: pane,
      loaded: true,
      scrollRule: null,
      probeStatus: "verification_required"
    });
    const verificationSandbox = serviceFrameSandbox(view);
    const shouldReloadForVerification =
      (typeof frame.getAttribute === "function" && frame.getAttribute("sandbox") !== verificationSandbox) ||
      (typeof frame.hasAttribute === "function" && frame.hasAttribute("credentialless"));
    frame.setAttribute("sandbox", verificationSandbox);
    frame.removeAttribute("credentialless");
    service._verificationView = view;
    const bar = self.document.createElement("div");
    bar.className = "provider-verification";
    bar.setAttribute("role", "status");
    const label = self.document.createElement("span");
    label.textContent = "Complete verification below to continue.";
    bar.appendChild(label);
    for (const action of [
      ["Retry lookup", retry],
      ["Open verification in browser", async function () {
        try {
          await openServiceInBrowserTab(Object.assign({}, view, {
            url: safeUrl, currentUrl: safeUrl, sourceUrl: safeUrl, request: null
          }), safeUrl, { createTab: AynAyn.createTab, document: self.document });
        } catch (error) {
          self.onStatus("Unable to open the verification page.");
        }
      }],
      ["Skip for this lookup", function () {
        if (service._requestQueue) service._requestQueue.skip(service.verification.group);
        skip();
      }]
    ]) {
      const button = self.document.createElement("button");
      button.type = "button";
      button.textContent = action[0];
      button.addEventListener("click", action[1]);
      bar.appendChild(button);
    }
    pane.insertBefore(bar, frame);
    view.verificationBar = bar;
    self.appendResolvedService(view);
    pane.classList.add("has-verification");
    if (shouldReloadForVerification && runId === self.prober.runId) {
      frame.src = safeUrl;
    }
    self.onLookupSettled(undefined);
  }

  endServiceVerification(service) {
    const self = this;
    const view = service._verificationView;
    if (!view) return;
    service._verificationView = null;
    if (view.verificationBar) view.verificationBar.remove();
    if (view.button) view.button.remove();
    if (view.pane) view.pane.classList.remove("has-verification");
    const index = self.services.indexOf(view);
    if (index >= 0) self.services.splice(index, 1);
    if (self.selectedService === view) self.selectedService = null;
  }

  restoreServiceBackUrl(service, frame) {
    const self = this;
    const backUrl = String(service && service.backUrl || "").trim();
    if (!backUrl || !frame) {
      return false;
    }

    service.currentUrl = backUrl;
    service.loaded = false;
    frame.remove();
    service.frame = null;
    const replacementFrame = self.ensureServiceFrame(service);
    replacementFrame.src = backUrl;
    self.setActiveServiceChrome();
    return true;
  }

  async restoreBlockedLinkSource(frameName, sourceUrl) {
    if (!frameName || !sourceUrl) return;
    const service = this.services.find(entry => entry.frame?.name === frameName);
    const frame = service?.frame;
    if (!frame?.isConnected) return;

    service.currentUrl = sourceUrl;
    frame.aynaynCurrentUrl = sourceUrl;
    await this.loadServiceFrame(service, frame, { forceReload: true, restorePreviousPage: true });
  }

  discardServiceFrame(service) {
    const self = this;
    if (!service || !service.frame) {
      return;
    }

    const frame = service.frame;
    frame.aynaynPreviewRecovery?.remove();
    service.frame = null;
    service.loaded = false;
    service.pageTitle = "";
    if (typeof frame.remove === "function") {
      frame.remove();
    } else if (frame.parentNode && typeof frame.parentNode.removeChild === "function") {
      frame.parentNode.removeChild(frame);
    }
  }

  findServiceByKey(key) {
    const self = this;
    return self.services.find(function (service) {
      return service.key === key;
    }) || null;
  }

  ensureServicePane(service) {
    const self = this;
    const pane = service.pane || self.document.createElement("div");
    pane.className = "dict-browser-pane" +
      (service.probeStatus === "verification_required" ? " has-verification" : "");
    pane.dataset.serviceKey = service.key;
    pane.hidden = true;
    pane.setAttribute("aria-hidden", "true");
    pane.style.position = "";
    pane.style.left = "";
    pane.style.top = "";
    pane.style.width = "";
    pane.style.height = "";
    pane.style.opacity = "";
    pane.style.display = "none";
    pane.style.visibility = "hidden";
    pane.style.pointerEvents = "none";
    if (pane.parentNode !== self.dictPaneStack) {
      if (pane.isConnected && typeof self.dictPaneStack.moveBefore === "function") {
        // Preserve the loaded iframe when adopting a probe staged outside the hidden stack.
        self.dictPaneStack.moveBefore(pane, null);
      } else {
        self.dictPaneStack.appendChild(pane);
      }
    }
    service.pane = pane;
    return pane;
  }

  ensureServiceFrame(service, options) {
    const self = this;
    const pane = self.ensureServicePane(service);
    const frame = service.frame || self.document.createElement("iframe");
    if (!frame.name) {
      frame.name = "aynayn-service-frame-" + String(Date.now()) + "-" + String(++self.sequence);
    }

    frame.className = "dict-browser-frame";
    toggleHidden(frame, Boolean(frame.aynaynOpenFailedPreview));
    frame.title = service.title;
    frame.removeAttribute("aria-hidden");
    frame.removeAttribute("tabindex");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.position = "";
    frame.style.left = "";
    frame.style.top = "";
    frame.style.opacity = "";
    frame.style.pointerEvents = "";
    const sandbox = serviceFrameSandbox(service);
    frame.setAttribute("sandbox", sandbox);
    if (service.frameCredentialless) {
      frame.setAttribute("credentialless", "");
    } else {
      frame.removeAttribute("credentialless");
    }

    if (!frame.aynaynServiceLoadBound) {
      frame.addEventListener("load", function () {
        if (service.frame !== frame) {
          return;
        }
        if (frame.aynaynOpenFailedPreview) return;
        const loadedUrl = service.cdslArticleHtml && frame.hasAttribute("srcdoc")
          ? "about:srcdoc" : currentFrameUrl(frame);
        if (!isUsableFrameUrl(loadedUrl)) {
          return;
        }
        service.loaded = true;
        service.loading = false;
        if (!service.frameBridgeReady) {
          service.renderedReady = true;
        }
        self.syncBrowserLoadingOverlay();
        if (isPersistableFrameUrl(loadedUrl)) {
          service.currentUrl = loadedUrl;
        }
        if (!service.cdslArticleHtml) {
          requestServiceFrameLocation(frame);
          requestDirectFrameScroll(service, frame);
        }

        if (self.selectedService && self.selectedService.key === service.key) {
          self.clearBrowserStatusTimer();
          self.onStatus(self.embeddedReadyStatus());
          self.syncBrowserButtons();
        }
      });
      frame.addEventListener("error", function () {
        if (service.frame !== frame) {
          return;
        }
        if (frame.aynaynPreviewAttempt && !frame.aynaynOpenFailedPreview) {
          self.showPreviewFailure(service, frame, frame.aynaynPreviewAttempt);
          return;
        }
        service.loaded = true;
        service.loading = false;
        service.renderedReady = true;
        self.syncBrowserLoadingOverlay();
        if (self.selectedService && self.selectedService.key === service.key) {
          self.onStatus("Unable to load " + service.title + ".");
        }
      });
      frame.aynaynServiceLoadBound = true;
    }

    if (frame.parentNode !== pane) {
      pane.appendChild(frame);
    }

    service.frame = frame;
    self.applyZoomToFrame(service, frame);
    if (service.loaded && !service.cdslArticleHtml) {
      requestServiceFrameLocation(frame);
      requestDirectFrameScroll(service, frame);
    }
    return frame;
  }

  providerTabUrl(service, frameUrl) {
    if (service.frame?.aynaynOpenFailedPreview && isChatGptLookupUrl(frameUrl)) return frameUrl;
    return guestLookupUrl(service.url) ? service.url : frameUrl;
  }

  async createProviderTab(details, createTab = AynAyn.createTabInNormalWindow) {
    if (!guestLookupUrl(details.url)) return createTab(details);
    try {
      const opened = await AynAyn.rawApi.runtime.sendMessage({
        type: "aynayn-open-chatgpt-lookup", url: details.url
      });
      if (opened) return;
    } catch {
      // Opening the original lookup also works without automatic guest retry.
    }
    return AynAyn.createTabInNormalWindow(details);
  }

  async openChatGptSignIn({ sourceUrl, frameName }) {
    const service = this.selectedService;
    const frame = service?.frame;
    if (!frame?.isConnected || frame.name !== frameName ||
        !(isLoginUrl(sourceUrl) || isHomeUrl(sourceUrl)) || !isChatGptLookupUrl(service.url)) return;
    await this.openChatGptSignInTab(service).catch(() => {
      this.onStatus("Unable to open ChatGPT sign-in in a browser tab.");
    });
  }

  async openChatGptSignInTab(service) {
    if (service.openingSignIn) return;
    service.openingSignIn = true;
    try {
      await AynAyn.createTabInNormalWindow({ url: CHATGPT_SIGN_IN_URL, active: true });
      service.reloadAfterSignIn = true;
    } finally {
      service.openingSignIn = false;
    }
  }

  retryChatGptAsGuest(service, frame, attempt) {
    if (!frame.isConnected || service.frame !== frame || frame.aynaynPreviewAttempt !== attempt ||
        frame.aynaynOpenFailedPreview) return false;
    const url = guestLookupUrl(attempt.destination);
    if (!url) return false;

    service.currentUrl = url;
    console.info("[AynAyn ChatGPT] Retrying lookup in guest mode");
    const reload = this.loadServiceFrame(service, frame, {
      forceReload: true, openOnFramingError: attempt.openOnFramingError
    });
    const replacement = frame.aynaynPreviewAttempt;
    reload.catch(() => this.showPreviewFailure(service, frame, replacement));
    return true;
  }

  previewNavigationHandlers(url, frameId) {
    const target = new URL(url);
    target.hash = "";
    const matches = this.services.filter(({ frame, loading }) => {
      if (!loading || !frame?.isConnected || !frame.aynaynPreviewAttempt || frame.aynaynOpenFailedPreview) return false;
      const runtime = AynAyn.rawApi.runtime;
      const knownFrameId = runtime?.getFrameId?.(frame);
      if (knownFrameId > 0 && knownFrameId !== frameId) return false;
      return frame.aynaynPreviewAttempt.url === target.href;
    });
    if (matches.length !== 1) return;
    const [service] = matches;
    const { frame } = service;
    const attempt = frame.aynaynPreviewAttempt;
    const handlers = { onFailure: framingBlocked => this.showPreviewFailure(service, frame, attempt, framingBlocked) };
    if (guestLookupUrl(attempt.destination)) {
      handlers.continuesLookup = (location, committed) => isLoginUrl(location) || (!committed && isHomeUrl(location));
      handlers.retryLogin = location => isLoginUrl(location) && this.retryChatGptAsGuest(service, frame, attempt);
    }
    return handlers;
  }

  showPreviewFailure(service, frame, attempt, framingBlocked = false) {
    if (!frame.isConnected || service.frame !== frame || frame.aynaynPreviewAttempt !== attempt ||
        frame.aynaynOpenFailedPreview) return;

    const panel = this.document.getElementById("provider-unavailable-template").content.firstElementChild.cloneNode(true);
    const chatGptLookup = isChatGptLookupUrl(service.url);
    const openButton = panel.querySelector("[data-open-provider]");
    const status = panel.querySelector('[role="status"]');
    attempt.framingBlocked = framingBlocked && !chatGptLookup;
    frame.aynaynOpenFailedPreview = async () => {
      if (openButton.disabled) return;
      openButton.disabled = true;
      status.textContent = "";
      try {
        const destination = this.providerTabUrl(service, attempt.destination);
        await openServiceInBrowserTab(service, attempt.post ? "" : destination, {
          document: this.document,
          createTab: this.createProviderTab
        });
        attempt.openedInTab = true;
        status.textContent = "Opened in a browser tab.";
      } catch {
        status.textContent = "Unable to open the provider in a browser tab.";
      } finally {
        openButton.disabled = false;
      }
    };
    openButton.addEventListener("click", frame.aynaynOpenFailedPreview);
    if (chatGptLookup) {
      panel.querySelector("[data-provider-unavailable-message]").textContent =
        "Sign in to ChatGPT to view results here, or open the lookup in a browser tab.";
      const signInButton = panel.querySelector("[data-sign-in-provider]");
      signInButton.hidden = false;
      signInButton.addEventListener("click", async () => {
        signInButton.disabled = true;
        status.textContent = "";
        try {
          await this.openChatGptSignInTab(service);
          status.textContent = "After signing in, reload this preview.";
        } catch {
          status.textContent = "Unable to open ChatGPT sign-in in a browser tab.";
        } finally {
          signInButton.disabled = false;
        }
      });
    } else if (this.switchToLocal) {
      const localButton = panel.querySelector("[data-switch-to-local]");
      localButton.hidden = false;
      localButton.addEventListener("click", async () => {
        localButton.disabled = true;
        try {
          await this.switchToLocal();
        } catch {
          localButton.disabled = false;
          status.textContent = "Unable to turn off other extensions in results.";
        }
      });
    }
    frame.aynaynPreviewRecovery = panel;
    frame.after(panel);
    toggleHidden(frame, true);
    frame.src = "about:blank";
    service.loaded = true;
    service.loading = false;
    service.renderedReady = true;
    this.syncBrowserLoadingOverlay();
    if (this.selectedService === service) {
      this.clearBrowserStatusTimer();
      this.syncBrowserButtons();
      this.onStatus(this.embeddedReadyStatus());
      if (attempt.framingBlocked && attempt.openOnFramingError) frame.aynaynOpenFailedPreview();
    }
  }

  submitFormEncodedPostToFrame(request, frame) {
    const self = this;
    const form = self.document.createElement("form");
    const targetName = frame.name || "aynayn-service-frame-" + String(Date.now()) + "-" + String(++self.sequence);
    frame.name = targetName;
    form.action = request.url;
    form.enctype = "application/x-www-form-urlencoded";
    form.method = "post";
    form.target = targetName;
    form.hidden = true;

    const fields = new URLSearchParams(String(request.body || ""));
    for (const [name, value] of fields) {
      const input = self.document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }

    self.document.body.appendChild(form);
    try {
      form.submit();
    } finally {
      form.remove();
    }
  }

  async loadServiceFrame(service, frame, options) {
    const self = this;
    const forceReload = Boolean(options && options.forceReload);
    const restorePreviousPage = Boolean(options?.restorePreviousPage);
    if (service.cdslArticleHtml) {
      if (!forceReload && service.loaded) return;
      service.loading = true;
      service.renderedReady = false;
      self.syncBrowserLoadingOverlay();
      mountCdslArticle(frame, service.cdslArticleHtml);
      return;
    }

    const nextUrl = service.frameOptions && service.frameOptions.removeUrlParameters
      ? normalizeServiceNavigationUrl(service, service.currentUrl || service.url)
      : service.currentUrl || service.url;
    if (!forceReload && frame.aynaynOpenFailedPreview) {
      const attempt = frame.aynaynPreviewAttempt;
      if (options?.openOnFramingError && attempt.framingBlocked && !attempt.openedInTab) {
        frame.aynaynOpenFailedPreview();
      }
      return;
    }
    if (frame.aynaynOpenFailedPreview) {
      frame.aynaynOpenFailedPreview = null;
      frame.aynaynPreviewRecovery.remove();
      frame.aynaynPreviewRecovery = null;
      toggleHidden(frame, false);
    }
    const activeUrl = service.loaded && !forceReload
      ? currentFrameUrl(frame)
      : "";

    if (!forceReload && isUsableFrameUrl(activeUrl)) {
      return;
    }
    if (!forceReload && service.loading && frame.aynaynPreviewAttempt?.destination === nextUrl) {
      frame.aynaynPreviewAttempt.openOnFramingError ||= options?.openOnFramingError === true;
      return;
    }

    service.loading = true;
    service.renderedReady = false;
    service.frameBridgeReady = false;
    service.frameLoadingUrl = String(nextUrl).split("#")[0];
    service.pageTitle = "";
    if (self.selectedService === service) self.syncProviderTitle();
    self.syncBrowserLoadingOverlay();
    frame.removeAttribute("srcdoc");
    const request = serviceDisplayRequest(service, nextUrl);
    const method = String(request && request.method || "GET").toUpperCase();
    const contentType = String(request && request.contentType || "").toLowerCase();
    const post =
      method === "POST" &&
      contentType.indexOf("application/x-www-form-urlencoded") === 0 &&
      (!restorePreviousPage || request.url === nextUrl);
    frame.aynaynPreviewAttempt = {
      url: new URL(post ? request.url : nextUrl, this.document.baseURI).href.split("#")[0],
      destination: nextUrl,
      post,
      openOnFramingError: options?.openOnFramingError === true
    };
    if (isChatGptLookupUrl(nextUrl)) {
      const attempt = frame.aynaynPreviewAttempt;
      attempt.frameOptions = { ...service.frameOptions, chatGptRecoveryAttempt: ++self.sequence };
      let frameRuleError;
      try {
        await prepareChatGptPreview(AynAyn.rawApi);
      } catch (error) {
        frameRuleError = error?.message || "Could not set the preview rule.";
      }
      if (!frame.isConnected || service.frame !== frame || frame.aynaynPreviewAttempt !== attempt) return;
      console.info("[AynAyn ChatGPT] Opening lookup preview", JSON.stringify({
        frameRuleReady: !frameRuleError,
        error: frameRuleError
      }));
    }
    if (post) {
      self.submitFormEncodedPostToFrame(request, frame);
      return;
    }

    if (restorePreviousPage) {
      try {
        frame.contentWindow.location.replace(nextUrl);
        return;
      } catch {
        // The browser error document may no longer expose a window.
      }
    }
    frame.src = nextUrl;
  }

  setActiveServiceChrome() {
    const self = this;
    for (const service of self.services) {
      const active = Boolean(self.selectedService && service.key === self.selectedService.key);

      if (service.button) {
        toggleHidden(service.button, self.onlineSourcesVisible === false && service.groupTitle !== "Tools");
        service.button.classList.toggle("is-active", active);
        const sticky = self.preferredGoogleAiLanguage ? self.isPreferredGoogleAiService(service) : service.title === self.stickyServiceTitle;
        service.button.classList.toggle("is-sticky", sticky);
        service.button.title = service.groupTitle + ": " + service.title + (sticky ? " (Sticky tab)" : "");
        service.button.setAttribute("aria-selected", active ? "true" : "false");
      }
      if (service.pane) {
        if (service.pane.parentNode !== self.dictPaneStack) {
          if (service.pane.isConnected && typeof self.dictPaneStack.moveBefore === "function") {
            self.dictPaneStack.moveBefore(service.pane, null);
          } else {
            self.dictPaneStack.appendChild(service.pane);
          }
        }
        service.pane.hidden = !active;
        service.pane.setAttribute("aria-hidden", active ? "false" : "true");
        service.pane.classList.toggle("is-active", active);
        service.pane.style.display = active ? "block" : "none";
        service.pane.style.visibility = active ? "visible" : "hidden";
        service.pane.style.pointerEvents = active ? "auto" : "none";
        service.pane.style.zIndex = active ? "2" : "1";
      }
    }

    toggleHidden(self.previewEmpty, Boolean(self.selectedService));
    toggleHidden(self.dictPaneStack, !self.selectedService);
    self.syncBrowserLoadingOverlay();
  }

  openService(service, options) {
    const self = this;
    if (!service || (self.onlineSourcesVisible === false && service.groupTitle !== "Tools")) {
      return;
    }

    if (options && options.forceReload) {
      if (!options.googleAiUnavailableRetry) {
        self.clearGoogleAiUnavailableRetry(service);
        service.googleAiUnavailableAttempts = 0;
      }
      if (service.reloadAfterSignIn || isChatGptLookupUrl(service.url)) {
        service.currentUrl = service.url;
        service.reloadAfterSignIn = false;
      }
      self.discardServiceFrame(service);
    }
    self.selectedService = service;
    self.clearBrowserStatusTimer();
    const frame = self.ensureServiceFrame(service, options);
    self.setActiveServiceChrome();
    if (service.loaded) {
      requestDirectFrameScroll(service, frame);
    }
    self.applyBrowserZoom();
    self.syncBrowserButtons();
    self.onStatus(service.loaded ? self.embeddedReadyStatus() : "Loading " + service.title + ".");
    self.loadServiceFrame(service, frame, options).catch(function () {
      if (service.cdslArticleHtml) {
        service.loading = false;
        service.renderedReady = true;
        self.syncBrowserLoadingOverlay();
        self.onStatus("Unable to display " + service.title + ".");
        return;
      }
      frame.src = service.currentUrl || service.url;
    });
  }

  openServiceByKey(key, options) {
    const self = this;
    const service = self.findServiceByKey(key);
    if (!service) return;
    self.hasManualServiceSelection = true;
    const keepGoogleAi = self.isPreferredGoogleAiService(service);
    if (!keepGoogleAi) self.preferredGoogleAiLanguage = null;
    self.stickyServiceTitle = service.title;
    self.onStickyChange?.(service.title, keepGoogleAi);
    self.openService(service, { ...options, openOnFramingError: true });
  }

  isPreferredGoogleAiService(service) {
    return Boolean(this.preferredGoogleAiLanguage &&
      service?.googleAiTranslation && service.probeStatus !== "verification_required" &&
      service.translationTargetCode === this.preferredGoogleAiLanguage);
  }

  selectPreferredGoogleAiService() {
    this.hasManualServiceSelection = false;
    if (this.isPreferredGoogleAiService(this.selectedService)) return;
    const preferred = this.getVisibleServices().find(this.isPreferredGoogleAiService);
    if (preferred) this.openService(preferred);
  }

  handleServiceStripActivation(target) {
    const self = this;
    const button = target && target.closest ? target.closest(".service-chip") : null;
    if (!button || !self.serviceStrip.contains(button)) {
      return false;
    }

    const serviceKey = button.dataset.serviceKey;
    if (!serviceKey) {
      return false;
    }

    self.openServiceByKey(serviceKey);
    return true;
  }

  appendResolvedService(service) {
    const self = this;
    const button = self.strip.append(service);
    service.button = button;
    const insertionIndex = self.services.findIndex(function (existingService) {
      return existingService.probeOrder > service.probeOrder;
    });
    if (insertionIndex < 0) {
      self.services.push(service);
    } else {
      self.services.splice(insertionIndex, 0, service);
    }

    self.onLayout();

    if (!self.selectedService ||
        (!self.hasManualServiceSelection &&
          ((self.isPreferredGoogleAiService(service) && !self.isPreferredGoogleAiService(self.selectedService)) ||
           (!self.preferredGoogleAiLanguage && service.title === self.stickyServiceTitle)))) {
      self.openService(service);
      return;
    }

    self.setActiveServiceChrome();
    self.syncBrowserButtons();
  }

  updateProbeProgress(total, completed) {
    const self = this;
    if (self.selectedService) {
      return;
    }

    if (completed < total) {
      self.previewEmpty.textContent =
        "Checking classic sources using the old result logic (" +
        String(completed) + "/" + String(total) + ").";
      self.onStatus("Checking enabled online sources using the legacy result checks...");
      return;
    }

    if (!self.services.length) {
      self.previewEmpty.textContent = "No enabled online sources reported results for this lookup.";
      self.onStatus(self.lookupReadyStatus() + " No enabled online sources reported results for this lookup.");
      return;
    }

    self.onStatus(self.lookupReadyStatus());
  }

  waitForProviderRetry(service, resolution, runId) {
    const self = this;
    return new Promise(function (resolve) {
      const controller = new AbortController();
      self.prober.controllers.add(controller);
      const queue = service._requestQueue;
      const group = service.verification.group;
      if (queue) queue.pause(group);
      const notice = self.document.createElement("div");
      notice.className = "provider-rate-limit";
      notice.setAttribute("role", "status");
      const label = self.document.createElement("span");
      const retry = self.document.createElement("button");
      retry.type = "button";
      retry.textContent = "Retry lookup";
      const skip = self.document.createElement("button");
      skip.type = "button";
      skip.textContent = "Skip for this lookup";
      const header = String(resolution.retryAfter || "");
      const seconds = /^\d+$/.test(header) ? Number(header) : NaN;
      const parsedDate = Date.parse(header);
      const until = Number.isFinite(seconds) ? Date.now() + seconds * 1000
        : Number.isFinite(parsedDate) ? parsedDate : Date.now() + 60000;
      function refresh() {
        const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        retry.disabled = remaining > 0;
        label.textContent = (service.verification.label || service.groupTitle) +
          " is limiting requests. " + (remaining ? "Retry available in " + remaining + "s. " : "You can retry or skip. ");
      }
      const timer = setInterval(refresh, 1000);
      function finish(shouldRetry) {
        clearInterval(timer);
        notice.remove();
        self.prober.controllers.delete(controller);
        if (queue) queue.resume(group);
        resolve(shouldRetry && runId === self.prober.runId);
      }
      retry.addEventListener("click", function () { if (!retry.disabled) finish(true); });
      skip.addEventListener("click", function () { if (queue) queue.skip(group); finish(false); });
      controller.signal.addEventListener("abort", function () { finish(false); }, { once: true });
      notice.append(label, retry, skip);
      // The strip is rebuilt during layout, so keep this notice beside it.
      self.serviceStrip.parentNode.insertBefore(notice, self.serviceStrip.nextSibling);
      refresh();
      self.onLookupSettled(undefined);
    });
  }

  renderServiceStrip(candidates, onDictionaryMiss, preferredLanguage = null) {
    const self = this;
    self.preferredGoogleAiLanguage = preferredLanguage;
    const runId = self.prober.cancel();
    self.hasManualServiceSelection = false;
    self.isProbing = candidates.length > 0;
    for (const service of self.services) {
      self.clearGoogleAiUnavailableRetry(service);
    }
    self.services = [];
    self.selectedService = null;
    self.hiddenSelectedService = null;
    self.clearBrowserStatusTimer();
    self.serviceStrip.innerHTML = "";
    self.dictPaneStack.innerHTML = "";
    toggleHidden(self.previewEmpty, false);
    toggleHidden(self.dictPaneStack, true);
    self.onLayout();
    self.syncBrowserLoadingOverlay();

    if (!candidates.length) {
      self.previewEmpty.textContent = "No online services are enabled for this lookup.";
      self.syncBrowserButtons();
      self.onStatus(self.lookupReadyStatus());
      onDictionaryMiss?.();
      self.clearMissingStickyService();
      return Promise.resolve();
    }

    self.previewEmpty.textContent = "Checking classic sources using the old result logic...";
    self.syncBrowserButtons();
    self.onStatus("Checking enabled online sources using the legacy result checks...");
    return self.prober.probeServices(candidates, runId, onDictionaryMiss).finally(() => {
      if (runId === self.prober.runId) {
        self.isProbing = false;
        self.clearMissingStickyService();
      }
    });
  }
  clearMissingStickyService() {
    if (!this.preferredGoogleAiLanguage && this.stickyServiceTitle &&
        !this.services.some(service => service.title === this.stickyServiceTitle)) {
      this.stickyServiceTitle = null;
      this.onStickyChange?.(null, false);
    }
  }

  selectFirstAvailable() {
    if (!this.disposed && !this.selectedService) {
      const [first] = this.getVisibleServices();
      if (first) this.openService(first);
    }
  }

  probingComplete() {
    this.selectFirstAvailable();
    if (!this.selectedService) {
      toggleHidden(this.previewEmpty, false);
      toggleHidden(this.dictPaneStack, true);
    }
    this.syncBrowserButtons();
  }

  dispose() {
    this.prober.dispose();
    for (const service of this.services) this.clearGoogleAiUnavailableRetry(service);
    this.clearBrowserStatusTimer();
    this.strip.dispose();
    super.dispose();
  }

}
