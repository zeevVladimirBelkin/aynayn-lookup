/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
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
