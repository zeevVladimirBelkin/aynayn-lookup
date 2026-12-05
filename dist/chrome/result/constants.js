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
export const LANGUAGE_ABBREVIATIONS = {
    English: "En",
    Hebrew: "He",
    Russian: "Ru",
    Arabic: "Ar",
    Amharic: "Am",
    Spanish: "Es",
    Portuguese: "Pt",
    Polish: "Pl",
    Japanese: "Ja",
    Maltese: "Mt"
  };
export const DEFAULT_BROWSER_ZOOM = 1;
export const MIN_BROWSER_ZOOM = 0.5;
export const MAX_BROWSER_ZOOM = 1.5;
export const BROWSER_ZOOM_STEP = 0.12;
export const DEFAULT_TRANSLIT_FONT_SIZE = 26;
export const MIN_TRANSLIT_FONT_SIZE = 12;
export const MAX_TRANSLIT_FONT_SIZE = 72;
export const TRANSLIT_FONT_SIZE_STEP = 2;
export const SERVICE_PROBE_CONCURRENCY = 4;
export const EMBED_FETCH_TIMEOUT_MS = 7000;
export const DIRECT_FRAME_PROBE_GRACE_MS = 1500;
export const DIRECT_FRAME_QUERY_CONCURRENCY = 3;
export const DIRECT_FRAME_SERVICE_TIMEOUT_MS = 20000;
export const GOOGLE_AI_UNAVAILABLE_MAX_ATTEMPTS = 3;
export const GOOGLE_AI_UNAVAILABLE_RETRY_DELAY_MS = 5000;
export const DEFAULT_SERVICE_FRAME_SANDBOX = "allow-forms allow-scripts allow-same-origin";
export const LOCAL_DOCUMENT_FRAME_SANDBOX = "allow-forms allow-scripts";
export const MIN_TRANSLIT_PANE_HEIGHT = 96;
export const MIN_BROWSER_PANE_HEIGHT = 310;
export const SPLITTER_KEYBOARD_STEP = 16;
