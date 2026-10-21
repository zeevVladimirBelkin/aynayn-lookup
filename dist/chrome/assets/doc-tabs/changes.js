/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

(function () {
  const releases = document.querySelector(".doc-copy > ul");
  if (!releases || releases.dataset.newestFirst === "true") {
    return;
  }

  // Keep the source in release order; reverse only the displayed release entries.
  for (const release of Array.from(releases.children).reverse()) {
    releases.appendChild(release);
  }
  releases.dataset.newestFirst = "true";
}());
