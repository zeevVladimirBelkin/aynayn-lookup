/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
export const markConfidenceThreshold = 0.86;
export const balancedMarkConfidenceThreshold = 0.84;
export const balancedVerbMarkConfidenceThreshold = 0.8;
export const endingConfidenceThreshold = 0.94;

// A contrary observation keeps sparse unanimous readings below the threshold.
export function confidenceFromSupport(supporting, total) {
    return supporting / (total + 1);
}
