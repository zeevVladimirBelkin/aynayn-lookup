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
// Phonetic equivalents for Brahmi and Gupta text encoded in the Brahmi block.
// Unicode Brahmi model: https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-14/
// Adapt only working copies; callers retain the original input and word IDs.
const equivalents = new Map();
for (const [start, text] of [
  [0x11000, 'ँंः\u1cf5\u1cf6'],
  [0x11005, 'अआइईउऊऋॠऌॡएऐओऔ'],
  [0x11013, 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळऴऱऩ'],
  [0x11038, 'ाािीुूृॄॢॣेैोौ्'],
  [0x11047, '।॥'],
  [0x11066, '०१२३४५६७८९'],
  [0x11070, '्ऎऒॆॊळ']
]) {
  Array.from(text).forEach((character, offset) => equivalents.set(String.fromCodePoint(start + offset), character));
}

export function brahmiToDevanagari(text) {
  // Preserve unrelated scripts, unassigned characters, decorative punctuation
  // and historic number signs that have no one-character Devanagari equivalent.
  return String(text ?? '').replace(/[\u{11000}-\u{1107f}]/gu, character => equivalents.get(character) ?? character);
}
