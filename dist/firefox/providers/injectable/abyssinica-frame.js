/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
(function (global) {
  if (global.top === global) {
    return;
  }

  const root = global.document.documentElement;
  if (!root) {
    return;
  }
  const marker = "data-aynayn-abyssinica-frame";
  if (root.getAttribute && root.getAttribute(marker)) {
    return;
  }
  if (root.setAttribute) {
    root.setAttribute(marker, "true");
  }

  const api = global.browser || global.chrome;
  if (!api || !api.runtime || !api.runtime.getURL) {
    return;
  }

  const script = global.document.createElement("script");
  script.src = api.runtime.getURL(
    "providers/injectable/abyssinica-frame-main.js"
  );
  script.async = false;
  script.onload = script.onerror = function () {
    script.remove();
  };
  root.appendChild(script);
})(window);
