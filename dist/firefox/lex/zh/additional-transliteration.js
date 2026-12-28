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

function normalizePinyinSyllable(syllable) {
  return syllable.toLowerCase().normalize("NFD")
    .replace(/[\u0300\u0301\u0304\u030c]/gu, "").normalize("NFC")
    .replace(/u:/gu, "ü").replace(/v/gu, "ü").replace(/[0-5]$/u, "");
}

export function pinyinSyllableToPalladius(syllable) {
  if (typeof syllable !== "string") return null;
  const plain = normalizePinyinSyllable(syllable);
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


// Hangul transcriptions: Choe–Kim (1985) and the original Korean
// Ministry of Education notice 85-11 (1986), table 5 and section 7.
// Use rule-based syllable composition rather than an imported lexicon.
const HANGUL_INITIALS = {
  b:7, p:17, m:6, f:17, d:3, t:16, n:2, l:5, g:0, k:15, h:18,
  j:12, q:14, x:9, zh:12, ch:14, sh:9, r:5, z:13, c:14, s:10
};
const CK_INITIALS = {...HANGUL_INITIALS, b:8, d:4, g:1};
const HANGUL_ZERO_FINALS = {
  yi:"i", ya:"ia", yo:"io", ye:"ie", yai:"iai", yao:"iao", you:"iu",
  yan:"ian", yin:"in", yang:"iang", ying:"ing", yong:"iong",
  wu:"u", wa:"ua", wo:"uo", wai:"uai", wei:"ui", wan:"uan", wen:"un",
  wang:"uang", weng:"ueng", yu:"ü", yue:"üe", yuan:"üan", yun:"ün"
};

function hangulOnset(text, onset, simplifyPalatal = false) {
  const index = text.charCodeAt(0) - 0xac00;
  // The first block of a final starts with silent ㅇ.
  let vowel = Math.floor(index % 588 / 28);
  if (simplifyPalatal) vowel = ({2:0,7:5,12:8,17:13})[vowel] ?? vowel;
  return String.fromCharCode(0xac00 + onset * 588 + vowel * 28 + index % 28) + text.slice(1);
}

const KOREAN_1986_FINALS = {
  a:"아", o:"오", e:"어", "ê":"에", ai:"아이", ei:"에이", ao:"아오", ou:"어우",
  an:"안", en:"언", ang:"앙", eng:"엉", er:"얼",
  i:"이", ia:"야", io:"요", ie:"예", iai:"야이", iao:"야오", iu:"유",
  ian:"옌", in:"인", iang:"양", ing:"잉", iong:"융",
  u:"우", ua:"와", uo:"워", uai:"와이", ui:"웨이", uan:"완", un:"원",
  uang:"왕", ueng:"웡", ong:"웅", "ü":"위", "üe":"웨", "üan":"위안", "ün":"윈"
};
const CK_FINALS = {
  ...KOREAN_1986_FINALS, o:"워", ia:"이아", ie:"이에", iu:"이우", ian:"이엔",
  iang:"이앙", iong:"이옹", ua:"우아", uo:"우어", uan:"우안", un:"운",
  uang:"우앙", ong:"옹", "üe":"위에", "üan":"위앤"
};
const CK_ZERO_OVERRIDES = {
  ia:"야", ie:"예", iu:"여우", ian:"옌", iang:"양", iong:"용",
  ua:"와", uo:"워", uan:"완", un:"원", uang:"왕"
};

function splitHangulPinyin(plain) {
  if (Object.hasOwn(HANGUL_ZERO_FINALS, plain)) return ["", HANGUL_ZERO_FINALS[plain]];
  const initial = plain.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/u)?.[0] || "";
  let final = plain.slice(initial.length);
  if (/^[jqx]$/u.test(initial)) final = final.replace(/^u/u, "ü");
  else if (/^[nl]$/u.test(initial) && final === "ue") final = "üe";
  final = ({iou:"iu", uei:"ui", uen:"un"})[final] ?? final;
  return [initial, final];
}

function hangulReading(syllable, ck) {
  if (typeof syllable !== "string") return null;
  const plain = normalizePinyinSyllable(syllable);
  // Rare syllabic interjections and explicit erhua are practical extensions,
  // not part of the productive standard Mandarin syllable tables.
  const extensions = {m:"음", n:"은", ng:"응", hm:"흠", hng:"흥", r:"얼"};
  if (Object.hasOwn(extensions, plain)) return extensions[plain];
  if (plain !== "er" && plain.endsWith("r")) {
    const base = hangulReading(plain.slice(0,-1), ck);
    return base ? base + "얼" : null;
  }
  const [initial, final] = splitHangulPinyin(plain);
  if (final === "i" && /^(zh|ch|sh|r|z|c|s)$/u.test(initial)) {
    if (ck && (initial === "ch" || initial === "r")) return (initial === "ch" ? "츠" : "르") + "으";
    return hangulOnset("으", HANGUL_INITIALS[initial]);
  }
  const finals = ck ? CK_FINALS : KOREAN_1986_FINALS;
  if (!Object.hasOwn(finals, final)) return null;
  if (!initial) return ck ? CK_ZERO_OVERRIDES[final] ?? finals[final] : finals[final];
  if (!ck) {
    const reading = final === "ui" ? "우이" : final === "un" ? "운" : finals[final];
    return hangulOnset(reading, HANGUL_INITIALS[initial], /^(j|q|zh|ch|z|c)$/u.test(initial));
  }
  // Retroflex ch/r use a separate block; zh/sh use ordinary onset blocks.
  if (initial === "ch" || initial === "r") return (initial === "ch" ? "츠" : "르") + finals[final];
  // C-K distinguishes f from h by adding a labial glide.
  if (initial === "f") {
    const labial = {a:"와", o:"워", ei:"웨이", ou:"워우", an:"완", en:"원", ang:"왕", eng:"웡", u:"우우"};
    return Object.hasOwn(labial, final) ? hangulOnset(labial[final], 18) : null;
  }
  const reading = initial === "h" && final === "ui" ? "우에이" : finals[final];
  return hangulOnset(reading, CK_INITIALS[initial]);
}

export function pinyinSyllableToHangulCK(syllable) { return hangulReading(syllable, true); }
export function pinyinSyllableToHangul1986(syllable) { return hangulReading(syllable, false); }

function joinHangul(syllables, convert) {
  if (!syllables?.length) return null;
  const readings = syllables.map(convert);
  return readings.every(Boolean) ? readings.join("") : null;
}

export function pinyinSyllablesToHangulCK(syllables) { return joinHangul(syllables, pinyinSyllableToHangulCK); }
export function pinyinSyllablesToHangul1986(syllables) { return joinHangul(syllables, pinyinSyllableToHangul1986); }

const ADDITIONAL_READINGS = Object.freeze({
  palladius: pinyinSyllablesToPalladius, hangulCK: pinyinSyllablesToHangulCK, hangul1986: pinyinSyllablesToHangul1986
});

export function hasChineseAdditionalReading(preferences = {}) {
  return Object.hasOwn(ADDITIONAL_READINGS, preferences.chineseAdditionalTransliteration);
}

export function formatChineseReading(pinyinText, syllables, preferences = {}) {
  if (!hasChineseAdditionalReading(preferences)) return pinyinText;
  const additional = ADDITIONAL_READINGS[preferences.chineseAdditionalTransliteration](syllables);
  if (!additional) return pinyinText;
  return preferences.chineseSingleReading ? additional : pinyinText + " " + additional;
}
