/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { preprocessInputText } from "../../input-preprocessor.js";
import { transliterateIndic, indicNumeralValue, isIndicNumeralText } from "./indic-latin.js";
import { transliterateEuropean, greekNumeralValue, isGreekNumeralText } from "./european-latin.js";
import { transliterateThai } from "./thai-latin.js";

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
  "፡": " ", "።": ".", "፣": ",", "፤": ";", "፥": ":", "፦": "::", "፧": "?", "፨": "¶",
  "𐡗": "|", "𐤟": " "
};
for (let digit = 0; digit < 10; digit++) {
  signs[String.fromCodePoint(0x660 + digit)] = String(digit);
  signs[String.fromCodePoint(0x6f0 + digit)] = String(digit);
}
for (const [start, values] of [[0x10858, [1, 2, 3, 10, 20, 100, 1000, 10000]], [0x10916, [1, 10, 20, 100, 2, 3]]]) {
  values.forEach((value, index) => { signs[String.fromCodePoint(start + index)] = String(value); });
}

// Ethiopic is a syllabary, outside ISO 259/233. Keep each written vowel order
// explicit; superscript w/y identify labialized/palatalized extensions.
const ethiopic = {};
const syllableRows = [
  [0x1200, "h"], [0x1208, "l"], [0x1210, "ḥ"], [0x1218, "m"], [0x1220, "ś"], [0x1228, "r"], [0x1230, "s"], [0x1238, "š"],
  [0x1240, "q"], [0x1250, "qʰ"], [0x1260, "b"], [0x1268, "v"], [0x1270, "t"], [0x1278, "č"], [0x1280, "ḫ"],
  [0x1290, "n"], [0x1298, "ñ"], [0x12a0, "ʾ"], [0x12a8, "k"], [0x12b8, "ḵ"], [0x12c8, "w"], [0x12d0, "ʿ"],
  [0x12d8, "z"], [0x12e0, "ž"], [0x12e8, "y"], [0x12f0, "d"], [0x12f8, "ḍ"], [0x1300, "ǧ"], [0x1308, "g"],
  [0x1318, "gʰ"], [0x1320, "ṭ"], [0x1328, "č̣"], [0x1330, "p̣"], [0x1338, "ṣ"], [0x1340, "ṣ́"], [0x1348, "f"], [0x1350, "p"],
  [0x2da0, "sʰ"], [0x2da8, "čʰ"], [0x2db0, "zʰ"], [0x2db8, "č̣ʰ"], [0x2dc0, "qʸ"], [0x2dc8, "kʸ"], [0x2dd0, "ḫʸ"], [0x2dd8, "gʸ"]
];
for (const [start, consonant] of syllableRows) {
  ["ä", "u", "i", "a", "e", "ə", "o", "ʷa"].forEach((vowel, index) => {
    const character = String.fromCodePoint(start + index);
    if (/\p{L}/u.test(character)) ethiopic[character] = consonant + vowel;
  });
}
for (const [start, consonant] of [[0x1248, "q"], [0x1258, "qʰ"], [0x1288, "ḫ"], [0x12b0, "k"], [0x12c0, "ḵ"], [0x1310, "g"]]) {
  for (const [offset, vowel] of [[0, "ä"], [2, "i"], [3, "a"], [4, "e"], [5, "ə"]]) {
    ethiopic[String.fromCodePoint(start + offset)] = consonant + "ʷ" + vowel;
  }
}
for (const [start, consonant] of [[0x1380, "m"], [0x1384, "b"], [0x1388, "f"], [0x138c, "p"], [0x2d93, "gʰ"]]) {
  ["ä", "i", "e", "ə"].forEach((vowel, index) => { ethiopic[String.fromCodePoint(start + index)] = consonant + "ʷ" + vowel; });
}
["r", "m", "f"].forEach((consonant, index) => { ethiopic[String.fromCodePoint(0x1358 + index)] = consonant + "yä"; });
["l", "m", "r", "s", "š", "b", "t", "č", "n", "ñ", "ʾ", "z", "d", "ḍ", "ǧ", "ṭ", "č̣", "p̣", "p"].forEach((consonant, index) => {
  ethiopic[String.fromCodePoint(0x2d80 + index)] = consonant + "ʷa";
});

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

export function transliterateLatin(text) {
  // Normalize only source-script forms, never the user's existing Latin text.
  const extended = transliterateEuropean(transliterateIndic(transliterateThai(text)));
  const source = preprocessInputText(extended).replace(/[\uFB1D-\uFB4F]/gu, character => character.normalize("NFKC"))
    .replace(/[\u0590-\u06FF]/gu, character => character.normalize("NFD"));
  const characters = Array.from(source);
  let result = "";
  let previousShortA = false;
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    if (/[\u1369-\u137C]/u.test(character)) {
      // Numerals belong to the existing converter, not the Latin alphabet map.
      result += character;
      previousShortA = false;
    } else if (Object.hasOwn(letters, character)) {
      const marks = [];
      while (index + 1 < characters.length && /\p{M}/u.test(characters[index + 1])) marks.push(characters[++index]);
      if (character === "ى" && marks.includes("ٰ") && previousShortA) {
        // The preceding written fatha belongs to this table-2 vowel unit.
        // Track its source marks rather than inferring vowels from Latin text.
        result = result.slice(0, -1);
      }
      result += convertCluster(character, marks);
      previousShortA = /\p{Script=Arabic}/u.test(character) &&
        marks.filter(mark => Object.hasOwn(arabicVowels, mark)).join("") === "َ";
    } else {
      const mapped = ethiopic[character]?.normalize("NFC") ?? signs[character] ?? hebrewVowels[character] ?? arabicVowels[character] ?? syriacVowels[character];
      // The user requested omission where these source scripts have no Latin
      // equivalent. Preserve text from unrelated scripts and ordinary symbols.
      const sourceSign = /[\u0590-\u077F\u1200-\u139F\u2D80-\u2DDF\u{10840}-\u{1085F}\u{10900}-\u{1091F}]/u.test(character);
      result += mapped ?? (sourceSign ? "" : character);
      previousShortA = false;
    }
  }
  return result;
}

export function transliterateForTarget(source, hebrewResult, target) {
  if (target !== "latin") return hebrewResult;
  if (/[\u1369-\u137C]/u.test(source) && !/\p{L}/u.test(source)) return hebrewResult;
  return transliterateLatin(source);
}

export function transliteratePartsForTarget(parts, target) {
  if (target !== "latin") return parts;
  const display = [];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    let consumed = false;
    for (const [matches, convert] of [[isIndicNumeralText, indicNumeralValue], [isGreekNumeralText, greekNumeralValue]]) {
      if (!matches(part.src)) continue;
      let end = index, source = part.src, match = null;
      while (end + 1 < parts.length && matches(parts[end + 1].src)) {
        source += parts[++end].src;
        const value = convert(source);
        if (value !== null) match = { end, source, value };
      }
      if (match) {
        display.push({ ...part, isword: false, src: match.source, trans: match.value });
        index = match.end; consumed = true; break;
      }
    }
    if (consumed) continue;
    // Existing Ethiopic numeral results and all source word IDs are preserved.
    display.push({ ...part, trans: transliterateForTarget(part.src, part.trans, target) });
  }
  return display;
}
