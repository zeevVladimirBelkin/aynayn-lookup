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

// Convert complete Pinyin syllables, never guess boundaries in joined Pinyin.
// Practical Mandarin transcription (Palladius), without tone marks.
const INITIALS = {
  b:"б", p:"п", m:"м", f:"ф", d:"д", t:"т", n:"н", l:"л",
  g:"г", k:"к", h:"х", j:"цз", q:"ц", x:"с",
  zh:"чж", ch:"ч", sh:"ш", r:"ж", z:"цз", c:"ц", s:"с"
};
const FINALS = {
  a:"а", o:"о", e:"э", "ê":"э", ai:"ай", ei:"эй", ao:"ао", ou:"оу",
  an:"ань", en:"энь", ang:"ан", eng:"эн", er:"эр",
  i:"и", ia:"я", io:"йо", ie:"е", iai:"яй", iao:"яо", iu:"ю",
  ian:"янь", in:"инь", iang:"ян", ing:"ин",
  u:"у", ua:"уа", uo:"о", uai:"уай", ui:"уй", uan:"уань",
  un:"унь", uang:"уан", ong:"ун",
  "ü":"юй", "üe":"юэ", "üan":"юань", "ün":"юнь", iong:"юн"
};
const ZERO_INITIAL = {
  yi:"и", ya:"я", yo:"йо", ye:"е", yai:"яй", yao:"яо", you:"ю",
  yan:"янь", yin:"инь", yang:"ян", ying:"ин",
  wu:"у", wa:"ва", wo:"во", wai:"вай", wei:"вэй",
  wan:"вань", wen:"вэнь", wang:"ван", weng:"вэн",
  yu:"юй", yue:"юэ", yuan:"юань", yun:"юнь", yong:"юн",
  // Common practical spelling; toponym-specific alternatives need a lexicon.
  hui:"хуэй", m:"м", n:"н", ng:"нг", hm:"хм", hng:"хнг", r:"р"
};

export function pinyinSyllableToPalladius(syllable) {
  if (typeof syllable !== "string") return null;
  const plain = syllable.toLowerCase().normalize("NFD")
    .replace(/[\u0300\u0301\u0304\u030c]/gu, "").normalize("NFC")
    .replace(/u:/gu, "ü").replace(/v/gu, "ü").replace(/[0-5]$/u, "");
  if (Object.hasOwn(ZERO_INITIAL, plain)) return ZERO_INITIAL[plain];
  // A genuinely marked erhua syllable is distinct from an independent er.
  if (plain !== "er" && plain.endsWith("r")) {
    const base = pinyinSyllableToPalladius(plain.slice(0, -1));
    return base ? base + "р" : null;
  }
  const initial = plain.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/u)?.[0] || "";
  let final = plain.slice(initial.length);
  if (/^[jqx]$/u.test(initial)) final = final.replace(/^u/u, "ü");
  if (final === "i" && /^[zcs]$/u.test(initial)) return INITIALS[initial] + "ы";
  if (!Object.hasOwn(FINALS, final)) return null;
  return (initial ? INITIALS[initial] : "") + FINALS[final];
}

export function pinyinSyllablesToPalladius(syllables) {
  if (!syllables?.length) return null;
  const readings = syllables.map(pinyinSyllableToPalladius);
  if (readings.some(reading => !reading)) return null;
  let result = "";
  for (let i = 0; i < readings.length; i++) {
    const reading = readings[i], previous = readings[i - 1] || "";
    // Disambiguate adjacent syllables inside one word.
    if (previous.endsWith("н") && /^[аеёиоуыэюя]/u.test(reading)) result += "ъ";
    else if (/[ую]$/u.test(previous) && /^(а|ай|ань|э)$/u.test(reading) ||
             /о$/u.test(previous) && reading === "у" && !/^(бо|во|бяо|дяо|мяо|няо|пяо|тяо)$/u.test(previous))
      result += "’";
    result += reading;
  }
  return result;
}

// Future additional scripts can register a syllable-array converter here.
const ADDITIONAL_READINGS = Object.freeze({ palladius: pinyinSyllablesToPalladius });

export function hasChineseAdditionalReading(preferences = {}) {
  return Object.hasOwn(ADDITIONAL_READINGS, preferences.chineseAdditionalTransliteration);
}

export function appendChineseAdditionalReading(pinyinText, syllables, preferences = {}) {
  if (!hasChineseAdditionalReading(preferences)) return pinyinText;
  const additional = ADDITIONAL_READINGS[preferences.chineseAdditionalTransliteration](syllables);
  return additional ? pinyinText + " " + additional : pinyinText;
}
