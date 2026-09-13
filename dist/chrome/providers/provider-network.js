/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import * as providerUtils from "./provider-utils.js";
import { legacyUtils as legacyUtilsApi } from "../legacy/utils-module.js";
import { scrollRules } from "../scroll-rules-module.js";

  const PROBE_TIMEOUT_MS = 3500;

  function buildLegacyRequestService(config) {
    const initialRequest = config.requestFactory(config.primaryQuery);

    const service = {
      note: config.primaryQuery,
      probe: {
        charset: config.charset,
        presenceRule: config.presenceRule,
        presenceRuleFactory: config.presenceRuleFactory,
        queries: config.queries,
        requestFactory: config.requestFactory,
        reuseResponse: Boolean(config.reuseResponse),
        responseType: config.responseType || "text",
        type: config.probeInFrame ? "direct-frame" : "legacy-request"
      },
      request: initialRequest,
      title: config.title,
      url: config.displayUrlFactory
        ? config.displayUrlFactory(config.primaryQuery, initialRequest)
        : initialRequest.url
    };
    if (config.verification) service.verification = config.verification;
    return service;
  }

  function buildLegacyRequestLink(config) {
    const initialRequest = config.requestFactory(config.primaryQuery);

    const link = {
      note: config.primaryQuery,
      probe: {
        charset: config.charset,
        displayUrlFactory: config.displayUrlFactory,
        presenceRule: config.presenceRule,
        presenceRuleFactory: config.presenceRuleFactory,
        queries: config.queries,
        requestFactory: config.requestFactory,
        reuseResponse: Boolean(config.reuseResponse),
        responseType: config.responseType || "text",
        type: config.probeInFrame ? "direct-frame" : "legacy-request"
      },
      scrollRule: config.scrollRule || null,
      title: config.title,
      url: config.displayUrlFactory
        ? config.displayUrlFactory(config.primaryQuery, initialRequest, "")
        : initialRequest.url
    };

    for (const property of ["charset", "dictionaryOnly", "embedDirect", "frameSandbox", "requiresFrameHeaderSupport", "verification"]) {
      if (Object.prototype.hasOwnProperty.call(config, property)) {
        link[property] = config[property];
      }
    }

    return link;
  }

  function legacyUtils() {
    return legacyUtilsApi;
  }

  function responseMatchesLegacyRule(response, rule, query) {
    if (!rule) {
      return true;
    }

    if (rule.queryMatch) {
      return providerUtils.responseMatchesQuery(response, rule.queryMatch, query);
    }

    const utils = legacyUtils();
    const responseText = typeof response === "string" ? response : JSON.stringify(response);
    const normalizedText = utils && utils.reduceSpaces
      ? utils.reduceSpaces(responseText)
      : String(responseText || "").replace(/\s+/g, " ").trim();

    let found = rule.notFoundString || !rule.foundString;

    if (rule.notFoundString) {
      if (typeof rule.notFoundString === "string") {
        found = normalizedText.indexOf(rule.notFoundString) < 0;
      } else {
        for (let index = 0; index < rule.notFoundString.length; index += 1) {
          found = normalizedText.indexOf(rule.notFoundString[index]) < 0;
          if (!found) {
            break;
          }
        }
      }
    }

    if (!found && rule.foundString) {
      const textForFound = rule.dontHtml2text || !utils || !utils.html2text
        ? normalizedText
        : utils.html2text(normalizedText);

      found = textForFound.indexOf(rule.foundString) >= 0;
    }

    return found;
  }

  function checkAccessResponse(response, verification) {
    const responseUrl = String(response.url || "");
    const challenge = verification && verification.challenge;
    const isChallenge = Boolean(challenge && (challenge.urlPrefixes || [])
      .some(prefix => responseUrl.indexOf(prefix) === 0));
    if (!response.ok || isChallenge) {
      const error = new Error("Unexpected response status " + String(response.status));
      if (verification && (isChallenge || response.status === 429)) {
        error.providerAccess = {
          status: isChallenge ? "verification_required" : "rate_limited",
          url: responseUrl,
          retryAfter: response.headers && response.headers.get
            ? response.headers.get("retry-after") || "" : ""
        };
      }
      throw error;
    }
  }

  function accessFailure(error) {
    return error && error.providerAccess || null;
  }

  async function fetchWithTimeout(url, responseType, verification) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(function () {
          controller.abort();
        }, PROBE_TIMEOUT_MS)
      : 0;

    try {
      const response = await fetch(url, {
        credentials: verification ? "include" : "omit",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });

      checkAccessResponse(response, verification);

      if (responseType === "json") {
        return response.json();
      }

      return response.text();
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  function fetchTextRequestWithLegacyCharset(request, headers, charset, timeoutMs, verification) {
    return new Promise(function (resolve, reject) {
      const xhr = new XMLHttpRequest();
      let settled = false;

      function finish(callback, value) {
        if (settled) {
          return;
        }
        settled = true;
        callback(value);
      }

      xhr.open(request.method || "GET", request.url, true);
      if (verification) xhr.withCredentials = true;
      xhr.timeout = timeoutMs;
      for (const headerName of Object.keys(headers)) {
        xhr.setRequestHeader(headerName, headers[headerName]);
      }
      xhr.overrideMimeType("text/html; charset=" + charset);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        try {
          checkAccessResponse({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            url: xhr.responseURL,
            headers: { get: function (name) { return xhr.getResponseHeader(name); } }
          }, verification);
          finish(resolve, xhr.responseText);
        } catch (error) {
          finish(reject, error);
        }
      };
      xhr.onerror = function () {
        finish(reject, new Error("Legacy charset request failed"));
      };
      xhr.ontimeout = function () {
        finish(reject, new Error("Legacy charset request timed out"));
      };
      xhr.onabort = function () {
        finish(reject, new Error("Legacy charset request aborted"));
      };
      xhr.send(request.body);
    });
  }

  async function fetchRequestWithTimeout(request, responseType, charset, verification) {
    const normalizedRequest = Object.assign(
      {
        method: "GET"
      },
      request || {}
    );
    const effectiveTimeoutMs = Number.isFinite(normalizedRequest.timeoutMs) && normalizedRequest.timeoutMs > 0
      ? normalizedRequest.timeoutMs
      : PROBE_TIMEOUT_MS;
    const headers = Object.assign({}, normalizedRequest.headers || {});

    if (normalizedRequest.contentType && !headers["Content-Type"]) {
      headers["Content-Type"] = normalizedRequest.contentType;
    }

    if (responseType === "text" && charset) {
      return fetchTextRequestWithLegacyCharset(normalizedRequest, headers, charset, effectiveTimeoutMs, verification);
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(function () {
          controller.abort();
        }, effectiveTimeoutMs)
      : 0;

    try {
      const response = await fetch(normalizedRequest.url, {
        body: normalizedRequest.body,
        credentials: verification ? "include" : "omit",
        headers: headers,
        method: normalizedRequest.method || "GET",
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });

      checkAccessResponse(response, verification);

      if (responseType === "json") {
        return response.json();
      }

      return response.text();
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  function createEmbeddedHtmlUrl(html, baseUrl, scrollRule) {
    const baseTag = "<base href=\"" + AynAyn.escapeHtml(baseUrl) + "\">";
    const scrollScript = scrollRules.buildScrollRuleScript(scrollRule);
    const htmlText = String(html || "");
    const safeHtmlText = providerUtils.stripEmbeddedScripts(htmlText);
    const withBase = /<head[^>]*>/i.test(safeHtmlText)
      ? safeHtmlText.replace(/<head([^>]*)>/i, "<head$1>" + baseTag + scrollScript)
      : "<html><head>" + baseTag + scrollScript + "</head><body>" + safeHtmlText + "</body></html>";

    return "data:text/html;charset=utf-8," + encodeURIComponent(withBase);
  }

  function buildProbeSuccess(service, url, query, status, sourceUrl) {
    return {
      status: status || "found",
      sourceUrl: sourceUrl || service.sourceUrl || service.url,
      url: url || service.url,
      query: query || "",
      title: service.title
    };
  }

  function buildProbeFailure(status) {
    return {
      status: status
    };
  }

  async function probeLegacyRequest(service) {
    const probe = service.probe || {};
    const queries = probe.queries || [service.note];
    const responseType = probe.responseType || "text";
    const charset = probe.charset || "";
    const responseCache = new Map();
    let hadResponse = false;

    for (const query of queries) {
      const request = probe.requestFactory(query);
      const cacheKey = JSON.stringify([
        responseType,
        charset,
        request.method || "GET",
        request.url || "",
        request.body || "",
        request.contentType || "",
        request.headers || {}
      ]);

      try {
        let responsePromise = probe.reuseResponse ? responseCache.get(cacheKey) : null;
        if (!responsePromise) {
          responsePromise = fetchRequestWithTimeout(request, responseType, charset, service.verification);
          if (probe.reuseResponse) {
            responseCache.set(cacheKey, responsePromise);
          }
        }

        const response = await responsePromise;
        const text = responseType === "text" ? response : "";
        hadResponse = true;
        const presenceRule = probe.presenceRuleFactory
          ? probe.presenceRuleFactory(query, request, response)
          : probe.presenceRule;
        const queryMatch = presenceRule && presenceRule.queryMatch
          ? providerUtils.findResponseQueryMatch(response, presenceRule.queryMatch, query)
          : null;
        const found = presenceRule && presenceRule.queryMatch
          ? Boolean(queryMatch)
          : responseMatchesLegacyRule(response, presenceRule, query);

        if (found) {
          const resolvedQuery = queryMatch && presenceRule.queryMatch.resultPath
            ? providerUtils.valueAtPath(queryMatch, presenceRule.queryMatch.resultPath) || query
            : query;
          const displayUrl = probe.displayUrlFactory
            ? probe.displayUrlFactory(resolvedQuery, request, response)
            : responseType === "text"
              ? createEmbeddedHtmlUrl(text, request.url, service.scrollRule)
              : request.url;
          return buildProbeSuccess(service, displayUrl, resolvedQuery, undefined, request.url);
        }
      } catch (error) {
        if (accessFailure(error)) return accessFailure(error);
        // Probe failures mean we cannot verify this service for the tab list.
      }
    }

    if (hadResponse) {
      return buildProbeFailure("not_found");
    }

    return buildProbeFailure("probe_failed");
  }

export {
  accessFailure,
  buildLegacyRequestLink, buildLegacyRequestService, buildProbeFailure,
  buildProbeSuccess, fetchRequestWithTimeout, fetchWithTimeout, probeLegacyRequest,
  responseMatchesLegacyRule
};
