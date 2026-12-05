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
// Ethiopic numerals are additive within a coefficient, with multiplicative
// hundred/myriad signs. Leading multipliers imply one. References:
// https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-19/
// https://www.geez.org/Numerals/NumberSamples.html
export function isGeezNumeralText(text) {
  return typeof text === 'string' && /^[\u1369-\u137c]+$/u.test(text);
}

export function convertGeezNumber(text) {
  if (!isGeezNumeralText(text)) return null;
  // Accept digit-by-digit notation (e.g. ፩፰፰፪ = 1882) when a whole run
  // contains only units. Traditional tens/hundred/myriad forms keep their rules.
  if (/^[\u1369-\u1371]{2,}$/u.test(text)) {
    return Array.from(text, character => String(character.codePointAt(0) - 0x1368)).join('');
  }
  let total = 0n, group = 0n;
  for (const character of text) {
    const cp = character.codePointAt(0);
    if (cp === 0x137c) {
      const coefficient = total + group;
      total = (coefficient || 1n) * 10000n;
      group = 0n;
    } else if (cp === 0x137b) {
      group = (group || 1n) * 100n;
    } else {
      group += BigInt(cp <= 0x1371 ? cp - 0x1368 : (cp - 0x1371) * 10);
    }
  }
  return String(total + group);
}

export function convertGeezNumerals(text) {
  return String(text ?? '').replace(/[\u1369-\u137c]+/gu, convertGeezNumber);
}
