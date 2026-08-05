import * as tables from "./tables.js";
import * as word from "./translitWord.js";
import * as wordHelpers from "./word-helpers.js";
import * as transliteration from "./alifAlef.js";
import * as stemming from "./stemming.js";

export { debug, unicodeConverter } from "../legacy-shim.js";
export { transTable, calcTextMetrics, fillMappingTable } from "./tables.js";
export { transliterate_word } from "./translitWord.js";
export { transliterate, transliterate2, heb2syr, heb2phoe } from "./alifAlef.js";
export { arStemming, hebStemming } from "./stemming.js";

export const legacyCore = Object.freeze({
  ...tables,
  ...wordHelpers,
  ...word,
  ...transliteration,
  ...stemming
});
