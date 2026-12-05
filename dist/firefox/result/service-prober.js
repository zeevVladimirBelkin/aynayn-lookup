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
import * as AynAynProviders from "../providers/providers.js";
import { verificationOrigins, isAccessStatus, createProviderRequestQueue } from "../provider-verification.js";
import { SERVICE_PROBE_CONCURRENCY, DIRECT_FRAME_QUERY_CONCURRENCY, DIRECT_FRAME_SERVICE_TIMEOUT_MS } from "./constants.js";
import { notFoundFallbackServiceFor } from "./service-labels.js";
import { createServiceKey, discardRetainedDirectFrameProbe } from "./frame-utils.js";
import { isProbeFailureStatus, isDictionarySource } from "./service-status.js";
import { ResultComponent } from "./component.js";
import { DirectFrameProbe } from "./direct-frame-probe.js";
import { ServiceState } from "./service-state.js";

export class ServiceProber extends ResultComponent {
  constructor({ document = globalThis.document, onService, onProgress, onComplete,
    onVerification, onVerificationEnd, onRetry, onCandidateComplete = () => {} } = {}) {
    super(document);
    const self = this;
    self.runId = 0;
    self.controllers = new Set();
    self.queue = null;
    Object.assign(self, { onService, onProgress, onComplete, onVerification, onVerificationEnd, onRetry, onCandidateComplete });
    self.frames = new DirectFrameProbe({ document, getRunId: () => self.runId, onVerification, onVerificationEnd });
  }

  abortActiveDirectFrameProbes() {
    const self = this;
    if (self.queue) {
      self.queue.close();
      self.queue = null;
    }
    for (const controller of self.controllers) {
      controller.abort();
    }
    self.controllers.clear();
  }

  async runBoundedDirectFrameQueries(queries, concurrency, controller, probeQuery) {
    const self = this;
    const workerCount = Math.min(concurrency, queries.length);
    let nextQueryIndex = 0;
    let hadResponse = false;
    let foundResult = null;

    async function worker() {
      while (!controller.signal.aborted) {
        const queryIndex = nextQueryIndex;
        nextQueryIndex += 1;
        if (queryIndex >= queries.length) {
          return;
        }

        const query = queries[queryIndex];
        const result = await probeQuery(query);

        if (result.status === "found") {
          foundResult = result;
          controller.abort();
          return;
        }

        if (result.status === "not_found") {
          hadResponse = true;
        }
      }
    }

    await Promise.all(
      Array.from({ length: workerCount }, function () {
        return worker();
      })
    );

    return foundResult || { status: hadResponse ? "not_found" : "probe_failed" };
  }

  async runPrioritizedDirectFrameQueries(queries, concurrency, controller, probeQuery) {
    const self = this;
    if (!queries.length) {
      return { status: "probe_failed" };
    }

    const primaryResult = await self.runBoundedDirectFrameQueries(
      queries.slice(0, 1),
      1,
      controller,
      probeQuery
    );
    if (primaryResult.status === "found" || controller.signal.aborted || queries.length === 1) {
      return primaryResult;
    }

    const fallbackResult = await self.runBoundedDirectFrameQueries(
      queries.slice(1),
      concurrency,
      controller,
      probeQuery
    );
    if (fallbackResult.status === "found") {
      return fallbackResult;
    }

    return {
      status: primaryResult.status === "not_found" || fallbackResult.status === "not_found"
        ? "not_found"
        : "probe_failed"
    };
  }

  async probeDirectFrameService(service, runId) {
    const self = this;
    const probe = service.probe || {};
    const configuredTimeoutMs = Number(probe.timeoutMs);
    const serviceTimeoutMs = isFinite(configuredTimeoutMs) && configuredTimeoutMs > 0
      ? configuredTimeoutMs : DIRECT_FRAME_SERVICE_TIMEOUT_MS;
    const queries = probe.queries || [service.note];
    const controller = new AbortController();
    let deadlineReached = false;

    self.controllers.add(controller);
    let deadlineId = 0;
    const accessHooks = {
      skip: function () { controller.abort(); },
      pause: function () {
        clearTimeout(deadlineId);
        if (service._requestQueue) service._requestQueue.pause(service.verification.group);
      },
      resume: function () {
        clearTimeout(deadlineId);
        deadlineId = setTimeout(function () {
          deadlineReached = true;
          controller.abort();
        }, serviceTimeoutMs);
      }
    };
    accessHooks.resume();

    try {
      async function probeQueries(requestFactory) {
        return self.runPrioritizedDirectFrameQueries(
          queries,
          service.verification || probe.sequentialQueries ? 1 : DIRECT_FRAME_QUERY_CONCURRENCY,
          controller,
          async function (query) {
            try {
              const request = requestFactory(query);
              const url = probe.displayUrlFactory
                ? probe.displayUrlFactory(query, request, "")
                : request.url;
              const probeResult = await self.frames.probeDirectFrameUrl(
                service,
                url,
                probe.presenceRule || {},
                runId,
                controller.signal,
                accessHooks
              );
              const status = probeResult.status;

              return status === "found"
                ? {
                    probeFrame: probeResult.frame,
                    probePane: probeResult.pane,
                    query: query,
                    sourceUrl: url,
                    status: "found",
                    title: service.title,
                    url: probeResult.url || url
                  }
                : { status: status };
            } catch (error) {
              return { status: "probe_failed" };
            }
          }
        );
      }

      let result = await probeQueries(probe.requestFactory);
      if (
        result.status === "not_found" &&
        typeof probe.notFoundFallbackRequestFactory === "function"
      ) {
        result = await probeQueries(probe.notFoundFallbackRequestFactory);
      }

      if (result.status === "found" && !deadlineReached && runId === self.runId) {
        return result;
      }
      discardRetainedDirectFrameProbe(result);
      if (deadlineReached || runId !== self.runId) {
        return { status: "probe_failed" };
      }
      return result;
    } finally {
      clearTimeout(deadlineId);
      controller.abort();
      self.controllers.delete(controller);
      if (service._requestQueue && service.verification) {
        service._requestQueue.resume(service.verification.group);
      }
    }
  }

  async resolveServiceCandidate(candidate, runId) {
    const self = this;
    if (
      candidate.notFoundFallbackService && candidate.notFoundFallbackService.googleAiMode &&
      candidate._aiModeInputs && candidate._aiModeInputs.has(candidate.note)
    ) {
      candidate = Object.assign({}, notFoundFallbackServiceFor(candidate), {
        probeOrder: candidate.probeOrder,
        _requestQueue: candidate._requestQueue,
        _aiModeInputs: candidate._aiModeInputs
      });
    }
    let activeCandidate = candidate;
    let resolution;

    try {
      resolution = candidate.probe && candidate.probe.type === "direct-frame"
        ? await self.probeDirectFrameService(candidate, runId)
        : await AynAynProviders.resolveService(candidate);
    } catch (error) {
      resolution = {
        query: candidate.note || "",
        status: "probe_failed",
        url: candidate.url
      };
    }

    while (candidate.verification && isAccessStatus(resolution.status) && runId === self.runId) {
      if (resolution.status === "rate_limited") {
        if (!await self.onRetry(candidate, resolution, runId)) {
          resolution = { status: "probe_failed", url: candidate.url };
          break;
        }
        try {
          resolution = await AynAynProviders.resolveService(candidate);
        } catch (error) {
          resolution = { status: "probe_failed", url: candidate.url };
        }
      } else {
        let challengeUrl = candidate.url;
        try {
          if (verificationOrigins(candidate).includes(new URL(resolution.url).origin)) challengeUrl = resolution.url;
        } catch (error) { /* Use the original provider URL. */ }
        activeCandidate = Object.assign({}, candidate, {
          embedDirect: true,
          _verificationUrl: challengeUrl,
          frameSandbox: candidate.verification.frameSandbox || candidate.frameSandbox,
          probe: {
            type: "direct-frame",
            requiresLayout: candidate.probe && candidate.probe.requiresLayout,
            timeoutMs: candidate.probe && candidate.probe.timeoutMs,
            queries: [candidate.note || ""],
            requestFactory: function () { return { url: challengeUrl }; },
            presenceRule: candidate.verification.presenceRule || candidate.probe.presenceRule
          }
        });
        resolution = await self.probeDirectFrameService(activeCandidate, runId);
        break;
      }
    }

    if (resolution.status === "not_found" && runId === self.runId) {
      const fallbackService = notFoundFallbackServiceFor(candidate);
      if (fallbackService) {
        if (fallbackService.googleAiMode && candidate._aiModeInputs) {
          candidate._aiModeInputs.add(candidate.note);
        }
        activeCandidate = Object.assign({}, fallbackService, {
          probeOrder: candidate.probeOrder,
          _requestQueue: candidate._requestQueue,
          _aiModeInputs: candidate._aiModeInputs
        });
        try {
          const fallback = await self.resolveServiceCandidate(activeCandidate, runId);
          activeCandidate = fallback.candidate;
          resolution = fallback.resolution;
        } catch (error) {
          resolution = {
            query: fallbackService.note || "",
            status: "probe_failed",
            url: fallbackService.url
          };
        }
      }
    }

    return {
      candidate: activeCandidate,
      resolution: resolution
    };
  }

  flushResolvedServices(probeEntries, probeState) {
    const self = this;
    for (let index = 0; index < probeEntries.length; index += 1) {
      const service = probeEntries[index];
      if (typeof service === "undefined" || probeState.flushed[index]) {
        continue;
      }

      probeState.flushed[index] = true;

      if (service && !isProbeFailureStatus(service.probeStatus)) {
        self.onService(service);
      }
    }

    self.onProgress(probeState.total, probeState.completed);
  }

  async probeServices(candidates, runId, onDictionaryMiss) {
    const self = this;
    const probeEntries = new Array(candidates.length);
    const probeState = {
      completed: 0,
      flushed: new Array(candidates.length).fill(false),
      total: candidates.length
    };
    const queue = createProviderRequestQueue(SERVICE_PROBE_CONCURRENCY);
    const aiModeInputs = new Set();
    self.queue = queue;
    let remainingDictionaries = onDictionaryMiss ? candidates.filter(isDictionarySource).length : 0;
    if (onDictionaryMiss && remainingDictionaries === 0) {
      onDictionaryMiss();
      onDictionaryMiss = null;
    }
    const candidateIndexes = candidates.map(function (_, index) {
      return index;
    }).sort(function (leftIndex, rightIndex) {
      const leftIsDirectFrame = candidates[leftIndex].probe && candidates[leftIndex].probe.type === "direct-frame";
      const rightIsDirectFrame = candidates[rightIndex].probe && candidates[rightIndex].probe.type === "direct-frame";
      // Check default translations before the additional forced-source requests.
      const leftIsAutomaticTranslation = candidates[leftIndex].translationSourceCode === "auto";
      const rightIsAutomaticTranslation = candidates[rightIndex].translationSourceCode === "auto";
      return Number(leftIsDirectFrame) - Number(rightIsDirectFrame) ||
        Number(rightIsAutomaticTranslation) - Number(leftIsAutomaticTranslation);
    });
    await Promise.all(candidateIndexes.map(function (candidateIndex) {
      const original = candidates[candidateIndex];
      return queue.run(original.verification && original.verification.group, async function () {
        if (runId !== self.runId) return;
        let candidate = Object.assign({}, original, {
          probeOrder: candidateIndex, _requestQueue: queue, _aiModeInputs: aiModeInputs
        });
        const resolvedCandidate = await self.resolveServiceCandidate(candidate, runId);
        candidate = resolvedCandidate.candidate;
        const resolution = resolvedCandidate.resolution;

        if (runId !== self.runId) {
          discardRetainedDirectFrameProbe(resolution);
          return;
        }

        if (onDictionaryMiss && isDictionarySource(original)) {
          remainingDictionaries -= 1;
          if (isDictionarySource(candidate) && (!resolution.status || resolution.status === "found")) {
            onDictionaryMiss = null;
          } else if (remainingDictionaries === 0) {
            onDictionaryMiss();
            onDictionaryMiss = null;
          }
        }

        if (isProbeFailureStatus(resolution.status)) {
          probeEntries[candidateIndex] = {
            key: createServiceKey(candidate, candidateIndex),
            probeStatus: resolution.status
          };
        } else {
          probeEntries[candidateIndex] = new ServiceState(candidate, {
            button: null,
            currentUrl: resolution.url || candidate.url,
            cdslArticleHtml: resolution.cdslArticleHtml,
            cdslScanUrl: resolution.cdslScanUrl,
            frame: resolution.probeFrame || null,
            key: createServiceKey(candidate, candidateIndex),
            loaded: Boolean(resolution.probeFrame),
            pane: resolution.probePane || null,
            probeOrder: candidateIndex,
            probeStatus: resolution.status || "found",
            resolvedQuery: resolution.query || candidate.note || "",
            sourceUrl: resolution.sourceUrl || candidate.sourceUrl || candidate.url
          });
        }

        probeState.completed += 1;
        self.flushResolvedServices(probeEntries, probeState);
        self.onCandidateComplete();
      });
    }));

    if (runId !== self.runId) {
      return;
    }

    probeState.completed = probeState.total;
    self.onProgress(probeState.total, probeState.completed);

    self.onComplete();
  }
  cancel() {
    this.runId += 1;
    this.abortActiveDirectFrameProbes();
    return this.runId;
  }

  dispose() { this.cancel(); super.dispose(); }

}
