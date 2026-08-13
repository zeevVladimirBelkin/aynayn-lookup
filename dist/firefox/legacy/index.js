/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
