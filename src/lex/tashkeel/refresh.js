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
import { transliterate2 } from "../alifAlef.js";

export function refreshTashkeelParts(model, preferences, tashkeelReadings, palestinianPhonetics) {
    if (typeof model.input !== "string" || !/[\p{Script=Arabic}]/u.test(model.input)) return model;

    const { textParts } = transliterate2(model.input, { ...preferences, tashkeelReadings, palestinianPhonetics }, model.wordContext);
    if (textParts.length !== model.parts.length ||
        textParts.some(({ src }, index) => src !== model.parts[index].src)) return model;

    return {
        ...model,
        tashkeelReadings,
        palestinianPhonetics,
        parts: model.parts.map((part, index) => {
            const { trans, recoveredModifiers, sourceVocalization } = textParts[index];
            return { ...part, trans: trans || part.src, recoveredModifiers, sourceVocalization };
        })
    };
}
