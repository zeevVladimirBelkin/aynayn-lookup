/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the  &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
export function normalizeTashkeelMode(value) {
    return value === "coverage" || value === "statistical" ? value : "balanced";
}

export function activeTashkeelMode(preferences) {
    return preferences?.restoreArabicSourceHarakat === true
        ? normalizeTashkeelMode(preferences.arabicTashkeelMode) : null;
}
