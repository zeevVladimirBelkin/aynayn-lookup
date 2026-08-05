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
