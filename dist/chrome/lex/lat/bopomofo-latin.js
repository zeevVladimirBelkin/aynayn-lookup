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
import { appendChineseAdditionalReading } from "../zh/additional-transliteration.js";
// Standard Mandarin Zhuyin syllables: initial + medial + final.
const INITIALS = Object.fromEntries(Array.from("ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ",
  (letter, index) => [letter, "b p m f d t n l g k h j q x zh ch sh r z c s".split(" ")[index]]));
const FINALS = {
  "ㄚ": "a", "ㄛ": "o", "ㄜ": "e", "ㄝ": "ê", "ㄞ": "ai", "ㄟ": "ei", "ㄠ": "ao", "ㄡ": "ou",
  "ㄢ": "an", "ㄣ": "en", "ㄤ": "ang", "ㄥ": "eng", "ㄦ": "er",
  "ㄧ": "i", "ㄧㄚ": "ia", "ㄧㄛ": "io", "ㄧㄝ": "ie", "ㄧㄞ": "iai",
  "ㄧㄠ": "iao", "ㄧㄡ": "iu", "ㄧㄢ": "ian", "ㄧㄣ": "in", "ㄧㄤ": "iang", "ㄧㄥ": "ing",
  "ㄨ": "u", "ㄨㄚ": "ua", "ㄨㄛ": "uo", "ㄨㄞ": "uai", "ㄨㄟ": "ui",
  "ㄨㄢ": "uan", "ㄨㄣ": "un", "ㄨㄤ": "uang", "ㄨㄥ": "ong",
  "ㄩ": "ü", "ㄩㄝ": "üe", "ㄩㄢ": "üan", "ㄩㄣ": "ün", "ㄩㄥ": "iong"
};
const ZERO_INITIAL = {
  i: "yi", ia: "ya", io: "yo", ie: "ye", iai: "yai", iao: "yao", iu: "you",
  ian: "yan", in: "yin", iang: "yang", ing: "ying",
  u: "wu", ua: "wa", uo: "wo", uai: "wai", ui: "wei", uan: "wan",
  un: "wen", uang: "wang", ong: "weng",
  ü: "yu", üe: "yue", üan: "yuan", ün: "yun", iong: "yong"
};
// Reject unattested combinations rather than fabricating a Pinyin spelling.
const ALLOWED = {
  b: "a o ai ei ao an en ang eng i ie iao ian in ing u",
  p: "a o ai ei ao ou an en ang eng i ie iao ian in ing u",
  m: "a o e ai ei ao ou an en ang eng i ie iao iu ian in ing u",
  f: "a o ei ou an en ang eng u",
  d: "a e ai ei ao ou an en ang eng i ia ie iao iu ian ing u uo ui uan un ong",
  t: "a e ai ao ou an ang eng i ie iao ian ing u uo ui uan un ong",
  n: "a e ai ei ao ou an en ang eng i ie iao iu ian in iang ing u uo uan un ong ü üe",
  l: "a o e ai ei ao ou an ang eng i ia ie iao iu ian in iang ing u uo uan un ong ü üe",
  g: "a e ai ei ao ou an en ang eng u ua uo uai ui uan un uang ong",
  k: "a e ai ei ao ou an en ang eng u ua uo uai ui uan un uang ong",
  h: "a e ai ei ao ou an en ang eng u ua uo uai ui uan un uang ong",
  j: "i ia ie iao iu ian in iang ing ü üe üan ün iong",
  q: "i ia ie iao iu ian in iang ing ü üe üan ün iong",
  x: "i ia ie iao iu ian in iang ing ü üe üan ün iong",
  zh: "a e ai ei ao ou an en ang eng u ua uo uai ui uan un uang ong",
  ch: "a e ai ao ou an en ang eng u ua uo uai ui uan un uang ong",
  sh: "a e ai ei ao ou an en ang eng u ua uo uai ui uan un uang",
  r: "e ao ou an en ang eng u uo ui uan un ong",
  z: "a e ai ei ao ou an en ang eng u uo ui uan un ong",
  c: "a e ai ao ou an en ang eng u uo ui uan un ong",
  s: "a e ai ao ou an en ang eng u uo ui uan un ong"
};
const APICAL = new Set(["zh", "ch", "sh", "r", "z", "c", "s"]);
const TONES = { "ˉ": "\u0304", "ˊ": "\u0301", "ˇ": "\u030c", "ˋ": "\u0300", "˙": "" };
const BOPOMOFO = /\p{Script=Bopomofo}/u;
const MEDIAL = /[ㄧㄨㄩ]/u;
const FINAL = /[ㄚ-ㄦ]/u;

const PINYIN_INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s"];
const ZHUYIN_INITIALS = {
  b:"\u3105", p:"\u3106", m:"\u3107", f:"\u3108", d:"\u3109", t:"\u310a", n:"\u310b", l:"\u310c",
  g:"\u310d", k:"\u310e", h:"\u310f", j:"\u3110", q:"\u3111", x:"\u3112", zh:"\u3113", ch:"\u3114",
  sh:"\u3115", r:"\u3116", z:"\u3117", c:"\u3118", s:"\u3119"
};
const ZHUYIN_FINALS = {
  a:"\u311a", o:"\u311b", e:"\u311c", "\u00ea":"\u311d", ai:"\u311e", ei:"\u311f", ao:"\u3120", ou:"\u3121",
  an:"\u3122", en:"\u3123", ang:"\u3124", eng:"\u3125", er:"\u3126", i:"\u3127",
  ia:"\u3127\u311a", io:"\u3127\u311b", ie:"\u3127\u311d", iai:"\u3127\u311e", iao:"\u3127\u3120",
  iu:"\u3127\u3121", ian:"\u3127\u3122", in:"\u3127\u3123", iang:"\u3127\u3124", ing:"\u3127\u3125",
  u:"\u3128", ua:"\u3128\u311a", uo:"\u3128\u311b", uai:"\u3128\u311e", ui:"\u3128\u311f",
  uan:"\u3128\u3122", un:"\u3128\u3123", uang:"\u3128\u3124", ong:"\u3128\u3125",
  "\u00fc":"\u3129", "\u00fce":"\u3129\u311d", "\u00fcan":"\u3129\u3122", "\u00fcn":"\u3129\u3123", iong:"\u3129\u3125"
};
const ZERO_INITIAL_ZHUYIN = {
  yi:"\u3127", ya:"\u3127\u311a", yo:"\u3127\u311b", ye:"\u3127\u311d", yai:"\u3127\u311e", yao:"\u3127\u3120",
  you:"\u3127\u3121", yan:"\u3127\u3122", yin:"\u3127\u3123", yang:"\u3127\u3124", ying:"\u3127\u3125",
  wu:"\u3128", wa:"\u3128\u311a", wo:"\u3128\u311b", wai:"\u3128\u311e", wei:"\u3128\u311f",
  wan:"\u3128\u3122", wen:"\u3128\u3123", wang:"\u3128\u3124", weng:"\u3128\u3125",
  yu:"\u3129", yue:"\u3129\u311d", yuan:"\u3129\u3122", yun:"\u3129\u3123", yong:"\u3129\u3125"
};

function pinyinSyllable(initial, final) {
  if (!initial) return final && (ZERO_INITIAL[final] || final);
  if (!final) return APICAL.has(initial) ? initial + "i" : null;
  if (!ALLOWED[initial].split(" ").includes(final)) return null;
  return initial + (/^[jqx]$/u.test(initial) ? final.replace("ü", "u") : final);
}

function withTone(syllable, tone) {
  const mark = TONES[tone];
  if (!mark) return syllable;
  let index = syllable.search(/[a]/u);
  if (index < 0) index = syllable.search(/[eê]/u);
  if (index < 0) index = syllable.indexOf("ou");
  if (index < 0) index = Math.max(...Array.from(syllable, (letter, i) => /[iouü]/u.test(letter) ? i : -1));
  if (index < 0) return syllable;
  return (syllable.slice(0, index + 1) + mark + syllable.slice(index + 1)).normalize("NFC");
}

function transliterateRun(run, preferences) {
  const output = [];
  let i = 0;
  while (i < run.length) {
    const start = i;
    // Neutral tone is written before the syllable; accept a trailing dot
    // at the end of a run as well.
    const neutral = run[i] === "˙" && BOPOMOFO.test(run[i + 1] || "");
    if (neutral) i++;
    // Dialect and historical letters have no standard Mandarin equivalent.
    // Keep their following rime and tone together rather than inventing a reading.
    if (BOPOMOFO.test(run[i] || "") && !Object.hasOwn(INITIALS, run[i]) &&
        !MEDIAL.test(run[i]) && !FINAL.test(run[i])) {
      i++;
      if (MEDIAL.test(run[i] || "")) i++;
      if (FINAL.test(run[i] || "")) i++;
      if (Object.hasOwn(TONES, run[i]) && (run[i] !== "˙" || !BOPOMOFO.test(run[i + 1] || ""))) i++;
      output.push({ text: run.slice(start, i), converted: false });
      continue;
    }
    const initial = INITIALS[run[i]] || "";
    if (initial) i++;
    const finalStart = i;
    if (MEDIAL.test(run[i] || "")) i++;
    if (FINAL.test(run[i] || "")) i++;
    const finalText = run.slice(finalStart, i);
    if (!initial && !finalText) {
      output.push({ text: run.slice(start, i + 1), converted: false });
      i++;
      continue;
    }
    let tone = neutral ? "˙" : "ˉ";
    if (Object.hasOwn(TONES, run[i]) && (run[i] !== "˙" || !BOPOMOFO.test(run[i + 1] || ""))) {
      if (neutral) {
        output.push({ text: run.slice(start, ++i), converted: false });
        continue;
      }
      tone = run[i++];
    }
    const syllable = pinyinSyllable(initial, FINALS[finalText]);
    const valid = syllable && (!finalText || Object.hasOwn(FINALS, finalText));
    output.push({ text: valid ? withTone(syllable, tone) : run.slice(start, i), converted: Boolean(valid) });
  }
  const pinyin = output.map((item, index) => (index && item.converted && output[index - 1].converted ? " " : "") + item.text).join("");
  return output.every(item => item.converted)
    ? appendChineseAdditionalReading(pinyin, output.map(item => item.text), preferences) : pinyin;
}

export function pinyinToBopomofo(pinyin) {
  if (typeof pinyin !== "string" || !pinyin) return null;
  const decomposed = pinyin.toLowerCase().normalize("NFD");
  const toneMark = decomposed.match(/[\u0304\u0301\u030c\u0300]/u)?.[0];
  const tone = toneMark ? ({ "\u0304": "", "\u0301": "\u02ca", "\u030c": "\u02c7", "\u0300": "\u02cb" })[toneMark] : "\u02d9";
  const plain = decomposed.replace(/[\u0304\u0301\u030c\u0300]/gu, "").normalize("NFC");
  if (Object.hasOwn(ZERO_INITIAL_ZHUYIN, plain)) return ZERO_INITIAL_ZHUYIN[plain] + tone;
  const initial = PINYIN_INITIALS.find(value => plain.startsWith(value)) || "";
  let final = plain.slice(initial.length);
  if (initial && /^[jqx]$/u.test(initial) && final.startsWith("u")) final = "\u00fc" + final.slice(1);
  const zhuyinInitial = ZHUYIN_INITIALS[initial] || "";
  const zhuyinFinal = ZHUYIN_FINALS[final];
  const apical = /^[zcsr]h?$/u.test(initial) && final === "i";
  if (!zhuyinFinal && !apical) return null;
  const syllable = zhuyinInitial + (apical ? "" : zhuyinFinal);
  return tone === "\u02d9" ? tone + syllable : syllable + tone;
}

export function transliterateBopomofo(text, preferences = {}) {
  if (preferences.translitChinese === false) return text;
  return text.replace(/[\p{Script=Bopomofo}ˉˊˇˋ˙]+/gu,
    run => BOPOMOFO.test(run) ? transliterateRun(run, preferences) : run);
}
