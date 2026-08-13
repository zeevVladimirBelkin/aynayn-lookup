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

function buildServiceTabRequest(service, frameUrl) {
  if (isPersistableFrameUrl(frameUrl)) {
    return {
      method: "GET",
      url: frameUrl
    };
  }

  const probe = service && service.probe || {};
  if (typeof probe.requestFactory === "function") {
    return probe.requestFactory(
      service.resolvedQuery || service.note || ""
    );
  }

  if (service && service.request && service.request.url) {
    return service.request;
  }

  return {
    method: "GET",
    url: service && (service.sourceUrl || service.url) || ""
  };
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

function openServiceInBrowserTab(service, frameUrl, options) {
  const request = buildServiceTabRequest(service, frameUrl);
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
  buildServiceTabRequest,
  openServiceInBrowserTab
};
