/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
self.window = self;
self.alert = function () {
  return null;
};

importScripts(
  "pref_defaults.js",
  "common.js",
  "legacy/utils.js",
  "legacy-shim.js",
  "legacy/tables.js",
  "legacy/translitWord.js",
  "legacy/alifAlef.js",
  "providers/wordlists/english.js",
  "providers/provider-utils.js",
  "providers/provider-network.js",
  "providers/wiki.js",
  "providers/academic.js",
  "providers/google.js",
  "providers/geez.js",
  "providers/glosbe.js",
  "providers/qamoos.js",
  "providers/phoe.js",
  "providers/syr.js",
  "providers/providers.js",
  "background.js"
);
