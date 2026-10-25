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
import { transliterateEthiopic } from "./ethiopic-latin.js";
import { convertGeezNumber, convertGeezNumerals, isGeezNumeralText } from "../geez-numerals.js";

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

export function transliterateOtherScripts(text, preferences = {}) {
  const thai = preferences.translitThai === false ? text : transliterateThai(text);
  return transliterateEuropean(transliterateIndic(thai, preferences), preferences);
}

function transliterateIndependentScripts(text, preferences) {
  text = convertGeezNumerals(text);
  const ethiopicText = preferences.translitEthiopic === true ?
    transliterateEthiopic(text, preferences) : text;
  return transliterateOtherScripts(ethiopicText, preferences);
}

export function transliterateLatin(text, preferences = {}) {
  // Normalize only source-script forms, never the user's existing Latin text.
  const extended = transliterateIndependentScripts(text, preferences);
  const source = preprocessInputText(extended).replace(/[\uFB1D-\uFB4F]/gu, character => character.normalize("NFKC"))
    .replace(/[\u0590-\u06FF]/gu, character => character.normalize("NFD"));
  const characters = Array.from(source);
  let result = "";
  let previousShortA = false;
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    if (/[\u1200-\u139F\u2D80-\u2DDF]/u.test(character)) {
      // Unselected Ethiopic remains intact; numerals keep their existing path.
      result += character;
      previousShortA = false;
    } else if (Object.hasOwn(letters, character)) {
      const marks = [];
      while (index + 1 < characters.length && /\p{M}/u.test(characters[index + 1]) &&
        !/[\u1200-\u139F\u2D80-\u2DDF]/u.test(characters[index + 1])) marks.push(characters[++index]);
      if (character === "ى" && marks.includes("ٰ") && previousShortA) {
        // The preceding written fatha belongs to this table-2 vowel unit.
        // Track its source marks rather than inferring vowels from Latin text.
        result = result.slice(0, -1);
      }
      result += convertCluster(character, marks);
      previousShortA = /\p{Script=Arabic}/u.test(character) &&
        marks.filter(mark => Object.hasOwn(arabicVowels, mark)).join("") === "َ";
    } else {
      const mapped = signs[character] ?? hebrewVowels[character] ?? arabicVowels[character] ?? syriacVowels[character];
      // The user requested omission where these source scripts have no Latin
      // equivalent. Preserve text from unrelated scripts and ordinary symbols.
      const sourceSign = /[\u0590-\u077F\u1200-\u139F\u2D80-\u2DDF\u{10840}-\u{1085F}\u{10900}-\u{1091F}]/u.test(character);
      result += mapped ?? (sourceSign ? "" : character);
      previousShortA = false;
    }
  }
  return result;
}

export function transliterateForTarget(source, hebrewResult, target, preferences = {}) {
  if (isGeezNumeralText(source)) return convertGeezNumber(source);
  if (target !== "latin") return transliterateIndependentScripts(hebrewResult, preferences);
  return transliterateLatin(source, preferences);
}

export function transliteratePartsForTarget(parts, target, preferences = {}) {
  const display = [];
  let changed = false;
  const numeralSystems = [
    [isGeezNumeralText, convertGeezNumber],
    [text => isIndicNumeralText(text, preferences), indicNumeralValue],
    [text => preferences.translitGreek !== false && isGreekNumeralText(text), greekNumeralValue]
  ];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    let consumed = false;
    for (const [matches, convert] of numeralSystems) {
      if (!matches(part.src)) continue;
      let end = index, source = part.src, match = null;
      while (end + 1 < parts.length && matches(parts[end + 1].src)) {
        source += parts[++end].src;
        const value = convert(source);
        if (value !== null) match = { end, source, value };
      }
      if (match) {
        display.push({ ...part, isword: false, src: match.source, trans: match.value });
        index = match.end; consumed = true; changed = true; break;
      }
    }
    if (consumed) continue;
    // Existing Ethiopic numeral results and all source word IDs are preserved.
    const trans = transliterateForTarget(part.src, part.trans, target, preferences);
    display.push(trans === part.trans ? part : { ...part, trans });
    if (trans !== part.trans) changed = true;
  }
  return changed ? display : parts;
}
