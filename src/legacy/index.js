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
import * as wordHelpers from "../lex/word-helpers.js";
import * as transliteration from "../lex/alifAlef.js";
import * as stemming from "./stemming.js";
import { analyzeArabicWord } from "../lex/arabic-morphology.js";

export { debug, unicodeConverter } from "../legacy-shim.js";
export { transTable, calcTextMetrics, fillMappingTable } from "./tables.js";
export { transliterate, transliterate2, heb2syr, heb2phoe } from "../lex/alifAlef.js";
export { transliterateWord2 } from "../lex/transliterate-word.js";
export { arStemming, hebStemming } from "./stemming.js";
export { analyzeArabicWord };

export const legacyCore = Object.freeze({
  ...tables,
  ...wordHelpers,
  ...transliteration,
  ...stemming,
  analyzeArabicWord
});
