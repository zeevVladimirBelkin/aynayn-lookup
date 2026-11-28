/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { transliterate2 } from "../alifAlef.js";

export function refreshTashkeelParts(model, preferences, tashkeelReadings) {
    if (typeof model.input !== "string" || !/[\p{Script=Arabic}]/u.test(model.input)) return model;

    const { textParts } = transliterate2(model.input, { ...preferences, tashkeelReadings }, model.wordContext);
    if (textParts.length !== model.parts.length ||
        textParts.some(({ src }, index) => src !== model.parts[index].src)) return model;

    return {
        ...model,
        tashkeelReadings,
        parts: model.parts.map((part, index) => {
            const { trans, recoveredVowels, sourceVocalization } = textParts[index];
            return { ...part, trans: trans || part.src, recoveredVowels, sourceVocalization };
        })
    };
}
