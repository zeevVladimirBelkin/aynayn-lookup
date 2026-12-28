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

export const arabicBaseLetter = /^[ء-غف-يٱ]$/u;
export const vowelMark = /^[\u064B-\u0650\u0652]$/u;
const arabicWord = /^(?:[ء-غف-يٱ][\u064B-\u0652\u0670]*)+$/u;
const letterWithMarks = /([ء-غف-يٱ])([\u064B-\u0652\u0670]*)/gu;

export function tashkeelWord(text) {
    const pointed = text.normalize("NFC").replace(/\u0640/gu, "");
    if (!arabicWord.test(pointed)) return null;
    const letters = [...pointed.matchAll(letterWithMarks)];
    const marks = letters.map(([, , attached]) => [...new Set(attached)]);
    if (marks.some(attached => attached.filter(mark => vowelMark.test(mark)).length > 1)) return null;
    return {
        bare: letters.map(([, letter]) => letter).join(""),
        pointed,
        marks,
        hasMarks: marks.some(attached => attached.length > 0)
    };
}
