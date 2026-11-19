/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

function isPersistableFrameUrl(url) {
  const normalized = String(url || "").trim();
  if (!normalized || normalized === "about:blank") {
    return false;
  }

  return normalized.indexOf("data:") !== 0 && normalized.indexOf("about:srcdoc") !== 0;
}

function normalizeServiceNavigationUrl(service, value) {
  const original = String(value || "");
  const parameters = service && service.frameOptions && service.frameOptions.removeUrlParameters;
  if (!Array.isArray(parameters) || !parameters.length) return original;
  try {
    const url = new URL(original);
    const providerUrl = new URL(service.url);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.origin !== providerUrl.origin || url.pathname !== providerUrl.pathname
    ) return original;
    let changed = false;
    for (const name of parameters) {
      if (typeof name === "string" && name && url.searchParams.has(name)) {
        url.searchParams.delete(name);
        changed = true;
      }
    }
    return changed ? url.href : original;
  } catch (error) {
    return original;
  }
}

function applyServiceTabAction(request, action) {
  const transform = action && action.requestTransform;
  if (!transform) {
    return request;
  }
  if (transform.type !== "set-query-parameters") {
    throw new Error("Unsupported service tab action transform: " + transform.type);
  }

  const url = new URL(String(request && request.url || ""));
  const parameters = transform.parameters || {};
  for (const [name, value] of Object.entries(parameters)) {
    url.searchParams.set(name, String(value));
  }
  return Object.assign({}, request, { url: url.href });
}

function buildServiceTabRequest(service, frameUrl, action) {
  let request;
  if (service?.cdslArticleHtml && service.sourceUrl) {
    request = { method: "GET", url: service.cdslScanUrl || service.sourceUrl };
  } else if (isPersistableFrameUrl(frameUrl)) {
    request = {
      method: "GET",
      url: frameUrl
    };
  } else if (
    service &&
    service.probe &&
    typeof service.probe.requestFactory === "function"
  ) {
    request = service.probe.requestFactory(
      service.resolvedQuery || service.note || ""
    );
  } else if (service && service.request && service.request.url) {
    request = service.request;
  } else {
    request = {
      method: "GET",
      url: service && (service.sourceUrl || service.url) || ""
    };
  }

  const transformed = applyServiceTabAction(request, action);
  return Object.assign({}, transformed, {
    url: normalizeServiceNavigationUrl(service, transformed.url)
  });
}

function submitFormEncodedPost(request, documentObject) {
  const form = documentObject.createElement("form");
  form.action = request.url;
  form.enctype = "application/x-www-form-urlencoded";
  form.method = "post";
  form.target = "_blank";
  form.hidden = true;
  form.setAttribute("rel", "noopener");

  const fields = new URLSearchParams(String(request.body || ""));
  for (const [name, value] of fields) {
    const input = documentObject.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  documentObject.body.appendChild(form);
  try {
    form.submit();
  } finally {
    form.remove();
  }
}

function openServiceInBrowserTab(service, frameUrl, options, action) {
  const request = buildServiceTabRequest(service, frameUrl, action);
  const method = String(request && request.method || "GET").toUpperCase();
  const contentType = String(request && request.contentType || "").toLowerCase();

  if (
    method === "POST" &&
    contentType.indexOf("application/x-www-form-urlencoded") === 0
  ) {
    submitFormEncodedPost(request, options.document);
    return;
  }

  return options.createTab({ url: request.url });
}

export {
  normalizeServiceNavigationUrl,
  buildServiceTabRequest,
  openServiceInBrowserTab
};
