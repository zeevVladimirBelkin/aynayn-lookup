/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
