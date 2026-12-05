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
// ISO 259:1984, tables 1/2 and notes; ISO 233:1984, tables 1-4 and notes.
// These are written-character equivalents, not pronunciation rules. See
// docs/latin-transliteration.md for sources and the non-ISO script extensions.
const alphabet = "ʾ b g d h w z ḥ ṭ y k l m n s ʿ p ṣ q r š t".split(" ");
const letters = {};
function addAlphabet(source, equivalents) {
  Array.from(source).forEach((character, index) => { letters[character] = equivalents[index]; });
}
addAlphabet("אבגדהוזחטיכלמנסעפצקרשת", alphabet);
Object.assign(letters, { "ש": "s\u0300", "ך": "k", "ם": "m", "ן": "n", "ף": "p", "ץ": "ṣ", "װ": "ww", "ױ": "wy", "ײ": "yy" });
addAlphabet("ابتثجحخدذرزسشصضطظعغفقكلمنهوي", "ʾ b t ṯ ǧ ḥ ẖ d ḏ r z s š ṣ ḍ ṭ ẓ ʿ ġ f q k l m n h w y".split(" "));
Object.assign(letters, {
  "ء": "ˌ", "ة": "ẗ", "ى": "ỳ", "ٱ": "ʾ", "ٮ": "b", "ٯ": "q",
  "ٲ": "ˈ", "ٳ": "ˈ", "ٴ": "ˈ", "ٵ": "ˈ", "ٶ": "ˈ", "ٷ": "ˈ", "ٸ": "ˈ",
  // Additional Arabic-based alphabets: retain written consonants/vowels,
  // without guessing Persian/Urdu/Pashto/Sindhi/Kurdish/Uyghur pronunciation.
  "ػ": "ng", "پ": "p", "چ": "č", "ژ": "ž", "ڤ": "v",
  "ٹ": "ṭ", "ٺ": "ṭh", "ٻ": "ɓ", "ټ": "ṭ", "ٽ": "t", "ٿ": "th", "ڀ": "bh",
  "ځ": "dz", "ڂ": "dz", "ڃ": "ñ", "ڄ": "ʄ", "څ": "ts", "ڇ": "čh",
  "ڈ": "ḍ", "ډ": "ḍ", "ڊ": "ḍ", "ڋ": "ḍ", "ڌ": "dh", "ڍ": "ḍh", "ڎ": "ḏ", "ڏ": "ɗ", "ڐ": "ḍ",
  "ڑ": "ṛ", "ڒ": "ř", "ړ": "ṛ", "ڔ": "ṛ", "ڕ": "ṛ", "ږ": "ẓ̌", "ڗ": "r̈", "ڙ": "ṛ", "ښ": "ṣ̌",
  "ڛ": "š", "ڜ": "š", "ڟ": "ṭ", "ڠ": "ŋ", "ڡ": "f", "ڢ": "f", "ڣ": "f", "ڥ": "v", "ڦ": "ph", "ڧ": "q", "ڨ": "g",
  "ک": "k", "ڪ": "k", "ګ": "g", "ڬ": "g", "ڭ": "ŋ", "ڮ": "g", "گ": "g", "ڰ": "g", "ڱ": "ŋ", "ڲ": "g", "ڳ": "ɠ", "ڴ": "g",
  "ڵ": "ł", "ڶ": "l̇", "ڷ": "l̇", "ڸ": "ḷ", "ڹ": "ṇ", "ں": "ñ", "ڻ": "ṇ", "ڼ": "ṇ", "ڽ": "ñ", "ھ": "h", "ڿ": "č",
  "ہ": "h", "ۃ": "ẗ", "ۄ": "ẘ", "ۅ": "ö", "ۆ": "ö", "ۇ": "u", "ۈ": "ü", "ۉ": "ü", "ۊ": "ü", "ۋ": "v",
  "ی": "y", "ۍ": "ay", "ێ": "ē", "ۏ": "v", "ې": "e", "ۑ": "y", "ے": "ē", "ۓ": "ˈ", "ە": "e",
  "ۥ": "w", "ۦ": "y", "ۮ": "ḏ", "ۯ": "ṛ", "ۺ": "ṣ̌", "ۻ": "ḍ̣", "ۼ": "ġ̣", "ۿ": "ȟ",
  "ݢ": "g", "ݣ": "g"
});
addAlphabet("ܐܒܓܕܗܘܙܚܛܝܟܠܡܢܣܥܦܨܩܪܫܬ", alphabet);
Object.assign(letters, {
  "ܔ": "g\u0330", "ܖ": "d", "ܜ": "ṭ\u0330", "ܞ": "yh", "ܤ": "s", "ܧ": "p\u0323",
  "ܭ": "ḇ", "ܮ": "ḡ", "ܯ": "ḏ", "ݍ": "ž", "ݎ": "ḵ", "ݏ": "f"
});
for (const start of [0x10840, 0x10900]) {
  alphabet.forEach((value, index) => { letters[String.fromCodePoint(start + index)] = value; });
}

const hebrewVowels = {
  "ְ": "°", "ֱ": "ḝ", "ֲ": "ă", "ֳ": "ŏ", "ִ": "i", "ֵ": "e", "ֶ": "ȩ",
  "ַ": "a", "ָ": "å", "ֹ": "o", "ֺ": "o", "ֻ": "u", "ׇ": "o"
};
const arabicVowels = { "ً": "á", "ٌ": "ú", "ٍ": "í", "َ": "a", "ُ": "u", "ِ": "i", "ْ": "°", "ٰ": "ā", "ؘ": "a", "ؙ": "u", "ؚ": "i", "۠": "°", "ۡ": "°" };
const syriacVowels = {};
for (const [source, value] of [["ܱܰܲ", "a"], ["ܴܳܵ", "ā"], ["ܷܸܶ", "e"], ["ܹ", "ē"], ["ܻܼܺ", "i"], ["ܾܽ", "u"], ["ܿ", "o"]]) {
  for (const character of source) syriacVowels[character] = value;
}
const signs = {
  "ّ": "\u0304", "ٓ": "\u0302", "ٔ": "ˈ", "ٕ": "ˈ", "ּ": "\u0307", "ֿ": "\u0331", "݁": "\u0307", "݂": "\u0331",
  "־": "-", "׀": "|", "׃": ":", "׳": "’", "״": "”",
  "،": ",", "؛": ";", "؟": "?", "٪": "%", "٫": ".", "٬": ",",
  "؀": "#", "؉": "(1/1000)", "؊": "(1/10000)", "؋": "AFN", "ـ": "",
  "܀": ".", "܁": ".", "܂": ".", "܃": ":", "܄": ":", "܅": ":", "܆": ":", "܇": ",", "܈": ":", "܉": ":", "܊": ":", "܋": "::",
  "𐡗": "|", "𐤟": " "
};
for (let digit = 0; digit < 10; digit++) {
  signs[String.fromCodePoint(0x660 + digit)] = String(digit);
  signs[String.fromCodePoint(0x6f0 + digit)] = String(digit);
}
for (const [start, values] of [[0x10858, [1, 2, 3, 10, 20, 100, 1000, 10000]], [0x10916, [1, 10, 20, 100, 2, 3]]]) {
  values.forEach((value, index) => { signs[String.fromCodePoint(start + index)] = String(value); });
}

function convertCluster(base, marks) {
  let consonant = letters[base], vowels, consumed = new Set(), modifiers = "";
  if (base >= "א" && base <= "ת") {
    vowels = hebrewVowels;
    if (base === "ש") {
      if (marks.includes("ׁ")) { consonant = "š"; consumed.add("ׁ"); }
      else if (marks.includes("ׂ")) { consonant = "ś"; consumed.add("ׂ"); }
    }
    if (base === "ו" && (marks.includes("ֹ") || marks.includes("ֺ"))) {
      consonant = "ŵ"; consumed.add("ֹ"); consumed.add("ֺ");
    }
    if (marks.includes("ּ")) { modifiers += "\u0307"; consumed.add("ּ"); }
    if (marks.includes("ֿ")) { modifiers += "\u0331"; consumed.add("ֿ"); }
  } else if (/\p{Script=Arabic}/u.test(base)) {
    vowels = arabicVowels;
    if (marks.includes("ٔ") || marks.includes("ٕ")) {
      consonant = "ˈ"; consumed.add("ٔ"); consumed.add("ٕ");
    } else if (base === "ا" && marks.includes("ٓ")) { consonant = "ʾâ"; consumed.add("ٓ"); }
    if (marks.includes("ّ")) { modifiers += "\u0304"; consumed.add("ّ"); }
    // ISO 233 table 2 treats dagger alif and the tanwin support letters as
    // compound written units, independently of where Unicode puts the marks.
    if (marks.includes("ٰ")) consumed.add("َ");
    if ((consonant === "ʾ" || consonant === "ỳ") && marks.includes("ً")) {
      consonant = "á" + consonant; consumed.add("ً");
    } else if (base === "ى" && marks.includes("ٰ")) {
      consonant = "āỳ"; consumed.add("ٰ");
    }
  } else if (/\p{Script=Syriac}/u.test(base)) {
    vowels = syriacVowels;
    if (marks.includes("݁")) { modifiers += "\u0307"; consumed.add("݁"); }
    if (marks.includes("݂")) { modifiers += "\u0331"; consumed.add("݂"); }
  }
  let result = consonant + modifiers;
  for (const mark of marks) {
    if (!consumed.has(mark)) result += vowels?.[mark] ?? "";
  }
  return result.normalize("NFC");
}

export { letters, hebrewVowels, arabicVowels, syriacVowels, signs, convertCluster };
