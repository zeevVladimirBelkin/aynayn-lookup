self.window = self;
self.alert = function () {
  return null;
};

importScripts(
  "common.js",
  "legacy/utils.js",
  "legacy-shim.js",
  "legacy/tables.js",
  "legacy/translitWord.js",
  "legacy/alifAlef.js",
  "provider-utils.js",
  "providers.js",
  "background.js"
);
