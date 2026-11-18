/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
