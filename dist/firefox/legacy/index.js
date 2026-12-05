/*
SPDX-License-Identifier: CPAL-1.0

The contents of this file are subject to the Common Public Attribution
License Version 1.0 (the “License”); you may not use this file except in
compliance with the License. You may obtain a copy of the License at
https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
Public License Version 1.1 but Sections 14 and 15 have been added to cover
use of software over a computer network and provide for limited attribution
for the Original Developer.
In addition, Exhibit A has been modified to be consistent with Exhibit B.

Software distributed under the License is distributed on an “AS IS” basis,
WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
the specific language governing rights and limitations under the License.

The Original Code is AynAyn Lookup.
The Initial Developer of the Original Code is Zeev Belkin. All portions of
the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
Zeev Belkin. All Rights Reserved.
*/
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
