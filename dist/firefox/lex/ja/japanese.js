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
import { TokenizerBuilder } from "./vendor/kuromoji/src/TokenizerBuilder.js";
import { toRomaji, toHiragana, toRomajiWithOffsets } from "./vendor/wanakana/wanakana.js";

const JAPANESE_TEXT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const KANA_TEXT = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const CHINESE_PHONETIC_TEXT = /\p{Script=Bopomofo}/u;
const isChinesePhoneticContext = text => CHINESE_PHONETIC_TEXT.test(text) && !KANA_TEXT.test(text);
const SEGMENT_RUNS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+/gu;
const JAPANESE_RUNS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+/gu;
const JAPANESE_CHARACTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]/u;
const HAN_CHARACTER = /[\p{Script=Han}\u3005\u3006]/u;
const JAPANESE_WORD = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+$/u;
const PARTICLE_READINGS = { "は": "わ", "へ": "え", "を": "お" };
let tokenizer = null;
let tokenizerPromise = null;
let cachedAnalysis = null;

// Only dictionary data is loaded lazily. Static local imports also work in
// Chromium's module service worker, which does not support dynamic import().
export async function prepareJapaneseTransliteration(text, preferences = {}) {
  if (preferences.translitJapanese === false || !JAPANESE_TEXT.test(text) || (preferences.cjkLanguage !== "ja" && isChinesePhoneticContext(text)) || tokenizer) return true;
  if (!tokenizerPromise) {
    tokenizerPromise = new Promise((resolve, reject) => {
      const dicPath = new URL("./vendor/kuromoji/dict/", import.meta.url).href;
      new TokenizerBuilder({ dicPath }).build((error, result) => {
        if (error) reject(error);
        else resolve(result);
      });
    });
  }
  try {
    tokenizer = await tokenizerPromise;
    return true;
  } catch {
    // Preserve kanji on failure and allow a later lookup to retry. Kana can
    // still be converted by the locally bundled WanaKana module.
    tokenizerPromise = null;
    return false;
  }
}

export function transliterateJapanese(text, preferences = {}) {
  return transliterateJapaneseParts([{ src: text, trans: text }], preferences)[0].trans;
}

// Word boundaries are needed even in original-only mode or with romaji off.
// Han-only input is ambiguous; leave Chinese segmentation on its existing path.
export async function prepareJapaneseSegmentation(text) {
  return !KANA_TEXT.test(text) || prepareJapaneseTransliteration(text);
}

function sentenceTokens(text) {
  if (!tokenizer) return [{ surface_form: text }];
  const tokens = tokenizer.tokenize(text), result = [];
  for (let index = 0; index < tokens.length; index++) {
    let token = tokens[index];
    // Prefer the ordinary country-name reading without changing compounds
    // such as 日本橋, or an explicitly written ニッポン.
    if (token.surface_form === "日本" && token.reading === "ニッポン") {
      token = { ...token, reading: "ニホン", pronunciation: "ニホン" };
    }
    // IPADIC lacks 最北/最南/最東/最西 and otherwise reads the direction
    // as an isolated noun (さいきた, etc.). Correct these lexical compounds
    // before deriving either clickable boundaries or readings.
    const direction = tokens[index + 1]?.surface_form.match(/^([北南東西])(端)?$/u);
    if (token.surface_form === "最" && token.pos === "接頭詞" && direction) {
      const surface = "最" + direction[0];
      const reading = "サイ" + ({ 北: "ホク", 南: "ナン", 東: "トウ", 西: "セイ" })[direction[1]] +
        (direction[2] ? "タン" : "");
      token = { ...token, surface_form: surface, basic_form: surface, pos: "名詞", pos_detail_1: "一般",
        reading, pronunciation: reading };
      index++;
    }
    result.push(token);
  }
  return result;
}

// IPADIC provides an independent Japanese lexical segmentation. Count only
// multi-Han lexical tokens; single-character fallbacks are not evidence.
export function getJapaneseLexicalEvidence(source) {
  if (!tokenizer) return { hanCharacters: 0, wordCharacters: 0, wordCoverage: 0, available: false };
  let hanCharacters = 0, wordCharacters = 0;
  for (const match of source.matchAll(/\p{Script=Han}+/gu)) {
    hanCharacters += Array.from(match[0]).length;
    for (const token of sentenceTokens(match[0])) {
      const han = Array.from(token.surface_form.matchAll(/\p{Script=Han}/gu)).length;
      if (han < 2 || token.pos === "未知語" || token.pos === "記号") continue;
      wordCharacters += han;
    }
  }
  return {
    hanCharacters,
    wordCharacters: Math.min(hanCharacters, wordCharacters),
    wordCoverage: hanCharacters ? Math.min(1, wordCharacters / hanCharacters) : 0,
    available: true
  };
}

export function segmentJapaneseText(source, originalSegments) {
  if (!tokenizer || !KANA_TEXT.test(source)) return originalSegments;
  // The legacy fallback can omit annotation marks or invisible separators.
  // Its offsets no longer refer to this source; retain that fallback intact.
  if (originalSegments.map(part => part.text).join("") !== source) return originalSegments;
  // Replace only contiguous runs that contain kana. Unrelated script runs,
  // including Chinese mixed into the same selection, keep their boundaries.
  const runs = Array.from(source.matchAll(SEGMENT_RUNS)).filter(match => KANA_TEXT.test(match[0]));
  const boundaries = Array.from(analyzeSource(source).spaces);
  const result = [];
  let cursor = 0, originalIndex = 0, originalStart = 0, boundaryIndex = 0;
  function advanceOriginal(end, emit) {
    while (cursor < end) {
      const part = originalSegments[originalIndex];
      const partEnd = originalStart + part.text.length;
      const next = Math.min(end, partEnd);
      if (emit) result.push({ text: source.slice(cursor, next), isword: part.isword });
      cursor = next;
      if (cursor === partEnd) { originalStart = partEnd; originalIndex++; }
    }
  }
  for (const match of runs) {
    advanceOriginal(match.index, true);
    const end = match.index + match[0].length;
    let start = match.index;
    while (boundaryIndex < boundaries.length && boundaries[boundaryIndex] <= start) boundaryIndex++;
    while (boundaryIndex < boundaries.length && boundaries[boundaryIndex] < end) {
      const boundary = boundaries[boundaryIndex++];
      result.push({ text: source.slice(start, boundary), isword: true });
      start = boundary;
    }
    result.push({ text: source.slice(start, end), isword: true });
    advanceOriginal(end, false);
  }
  advanceOriginal(source.length, true);
  return result;
}

function tokenReadings(token) {
  const spelling = token.reading && token.reading !== "*" ? token.reading : token.surface_form;
  const kana = hiragana(spelling), pronunciation = hiragana(token.pronunciation || "");
  // IPADIC keeps orthographic ハ in マタハ but records マタワ as its
  // pronunciation. Use only the particle sound changes; long-vowel spelling
  // and all other reading conventions retain their existing romanization.
  const reading = kana.length === pronunciation.length ? Array.from(spelling, (character, index) =>
    PARTICLE_READINGS[kana[index]] === pronunciation[index] ? pronunciation[index] : character).join("") : spelling;
  // IPADIC's ヲ pronunciation still needs the grammatical-particle rule.
  const particle = token.pos === "助詞" ? PARTICLE_READINGS[token.surface_form] : undefined;
  return { spelling, reading: particle || reading };
}

function hiragana(text) {
  return toHiragana(text, { passRomaji: true, convertLongVowelMark: false });
}

function normalizeSource(source) {
  let text = "";
  const starts = [], ends = [];
  // Keep normalization offsets, including halfwidth dakuten and combining
  // marks. Existing Latin, punctuation and supplementary characters survive.
  for (const match of source.matchAll(/.[\p{M}\uFF9E\uFF9F]*/gsu)) {
    const value = JAPANESE_CHARACTER.test(String.fromCodePoint(match[0].codePointAt(0))) ? match[0].normalize("NFKC") : match[0];
    text += value;
    for (let i = 0; i < value.length; i++) {
      starts.push(match.index);
      ends.push(match.index + match[0].length);
    }
  }
  return { text, starts, ends };
}

function readingAtoms(token, start, normalized, owners, candidates) {
  const surface = token.surface_form;
  const pieces = [];
  for (let index = 0; index < surface.length;) {
    const character = String.fromCodePoint(surface.codePointAt(index));
    const position = start + index;
    const kind = HAN_CHARACTER.test(character) ? "han" : JAPANESE_CHARACTER.test(character) ? "kana" : "other";
    const previous = pieces[pieces.length - 1];
    const owner = owners[normalized.starts[position]];
    if (previous && previous.kind === kind && (kind !== "han" || previous.owner === owner)) {
      previous.text += character;
      previous.end = position + character.length;
    } else {
      pieces.push({ text: character, kind, owner, start: position, end: position + character.length });
    }
    index += character.length;
  }
  const { spelling, reading } = tokenReadings(token);
  // Align source kana against the written reading before applying sound
  // changes, so the は anchor in 又は still recovers the kanji's マタ.
  const kana = hiragana(spelling);
  const failed = new Set();
  function align(index, offset) {
    if (index === pieces.length) return offset === kana.length ? [] : null;
    const key = index + ":" + offset;
    if (failed.has(key)) return null;
    const piece = pieces[index];
    let endings;
    if (piece.kind !== "han") {
      const anchor = hiragana(piece.text);
      endings = kana.startsWith(anchor, offset) ? [offset + anchor.length] : [];
      // A grammatical particle can have a different one-character reading.
      if (pieces.length === 1 && piece.kind === "kana" && surface.length === reading.length) endings = [kana.length];
    } else if (index === pieces.length - 1) {
      endings = offset < kana.length ? [kana.length] : [];
    } else if (pieces[index + 1].kind === "han") {
      // At an ICU boundary inside a compound, use only dictionary readings
      // that actually fit the sentence's reading. Never divide it by length.
      if (!candidates.has(piece.text)) {
        const entry = tokenizer?.viterbi_builder.trie.commonPrefixSearch(piece.text).find(item => item.k === piece.text);
        const ids = entry ? tokenizer.token_info_dictionary.target_map[entry.v] || [] : [];
        candidates.set(piece.text, Array.from(ids, id => hiragana(tokenizer.token_info_dictionary.getFeatures(id).split(",")[8] || ""))
          .filter(value => value && value !== "*"));
      }
      endings = candidates.get(piece.text).filter(value => kana.startsWith(value, offset)).map(value => offset + value.length);
    } else {
      // Kana anchors recover okurigana boundaries: 伝 / わら is ツタ / ワラ,
      // not the isolated noun reading ツテ followed by ワラ.
      endings = Array.from({ length: kana.length - offset }, (_, i) => offset + i + 1);
    }
    for (const end of endings) {
      const rest = align(index + 1, end);
      if (rest) return [{ ...piece, reading: reading.slice(offset, end) }, ...rest];
    }
    failed.add(key);
    return null;
  }
  const aligned = tokenizer ? align(0, 0) : null;
  const atoms = [];
  for (const piece of aligned || pieces) {
    const value = aligned ? piece.reading : piece.text;
    if (piece.kind === "han" && aligned) {
      atoms.push({ start: normalized.starts[piece.start], end: normalized.ends[piece.end - 1], reading: value, japanese: true });
      continue;
    }
    for (let offset = 0; offset < piece.text.length;) {
      const character = String.fromCodePoint(piece.text.codePointAt(offset));
      const position = piece.start + offset;
      const sound = value.slice(offset, offset + character.length);
      atoms.push({ start: normalized.starts[position], end: normalized.ends[position + character.length - 1],
        reading: sound, japanese: JAPANESE_CHARACTER.test(character),
        spelling: PARTICLE_READINGS[hiragana(character)] === hiragana(sound) ? toRomaji(character) : undefined });
      offset += character.length;
    }
  }
  return atoms;
}

function romanizeAtoms(atoms, output) {
  let batch = [], length = 0;
  for (const atom of atoms) {
    const previous = batch[batch.length - 1]?.reading.slice(-1) || "";
    const next = atom.reading.charAt(0);
    const joinedSound = /[っッ]/u.test(previous) || /[ゃゅょぁぃぅぇぉャュョァィゥェォー\u3099\u309A]/u.test(next) ||
      /[んン]/u.test(previous) && /[あいうえおやゆよアイウエオヤユヨ]/u.test(next);
    // WanaKana's mapping walks recursively. Bound each conversion without
    // separating gemination, syllabic n, contracted kana or long-vowel marks.
    if (length >= 512 && !joinedSound) {
      romanizeChunk(batch, output);
      batch = [];
      length = 0;
    }
    batch.push(atom);
    length += atom.reading.length;
  }
  if (batch.length) romanizeChunk(batch, output);
}

function romanizeChunk(atoms, output) {
  const reading = atoms.map(atom => atom.reading).join("");
  const positions = atoms.flatMap(atom => Array(atom.reading.length).fill(atom.start));
  for (const [start, end, text] of toRomajiWithOffsets(reading)) {
    let previous = 0;
    for (let offset = start; offset < end;) {
      const owner = positions[offset];
      let next = offset + 1;
      while (next < end && positions[next] === owner) next++;
      const suffix = next === end ? "" : toRomaji(reading.slice(next, end));
      const boundary = next === end ? text.length : text.endsWith(suffix) ? text.length - suffix.length :
        Math.round(text.length * (next - start) / (end - start));
      const cut = Math.max(previous, Math.min(text.length, boundary));
      output[owner] += text.slice(previous, cut);
      previous = cut;
      offset = next;
    }
  }
}

function joinsJapaneseWord(previous, current) {
  if (previous.pos === "接頭詞" || current.pos_detail_1 === "接尾") return true;
  if (/^[ぁぃぅぇぉゃゅょっァィゥェォャュョッー]/u.test(current.surface_form) || /[っッ]$/u.test(previous.surface_form)) return true;
  if (previous.pos === "感動詞" && current.pos === "感動詞") return true;
  const predicate = ["動詞", "形容詞", "助動詞"].includes(previous.pos);
  if (current.pos === "助動詞") {
    if (current.surface_form === "な" && previous.pos_detail_1 === "形容動詞語幹") return true;
    if (["特殊・ダ", "特殊・デス"].includes(current.conjugated_type)) return previous.pos === "助動詞";
    return predicate;
  }
  const connective = previous.pos === "助詞" && previous.pos_detail_1 === "接続助詞" && /^(て|で)$/u.test(previous.surface_form);
  if (current.pos === "動詞" && current.pos_detail_1 === "非自立" && (predicate || connective)) return true;
  return current.pos === "助詞" && current.pos_detail_1 === "接続助詞" &&
    /^(て|で|ば|たり|だり)$/u.test(current.surface_form) && predicate;
}

function analyzeSource(source) {
  if (cachedAnalysis?.source === source && cachedAnalysis.tokenizer === tokenizer) return cachedAnalysis;
  const normalized = normalizeSource(source);
  const tokens = [], words = [], spaces = new Set();
  let offset = 0;
  let previousWord = null;
  for (const token of sentenceTokens(normalized.text)) {
    const start = normalized.text.indexOf(token.surface_form, offset);
    if (start < 0) continue;
    offset = start + token.surface_form.length;
    tokens.push({ token, start });
    if (/[\p{L}\p{N}]/u.test(token.surface_form)) {
      const word = { token, start: normalized.starts[start], end: normalized.ends[offset - 1],
        normalStart: start, normalEnd: offset, japanese: JAPANESE_TEXT.test(token.surface_form) };
      words.push(word);
      if (previousWord && previousWord.end === word.start && (previousWord.japanese || word.japanese) &&
          !/\s/u.test(source.charAt(word.start - 1) + source.charAt(word.start)) &&
          !joinsJapaneseWord(previousWord.token, token)) spaces.add(word.start);
      previousWord = word;
    } else {
      previousWord = null;
    }
  }
  // Kana-only words can be misread as a series of one-character stems and
  // particles (ひらがな becomes ひ / ら / が / な). Keep such uncertain runs
  // intact instead of presenting those fragments as separate words.
  let cursor = 0;
  for (const match of normalized.text.matchAll(/\p{Script=Hiragana}+/gu)) {
    if (match[0].length < 2) continue;
    const end = match.index + match[0].length;
    while (cursor < words.length && words[cursor].normalEnd <= match.index) cursor++;
    let lexical = false, completeStem = false;
    for (let i = cursor; i < words.length && words[i].normalStart < end; i++) {
      const word = words[i], token = word.token;
      if (word.normalStart < match.index || word.normalEnd > end || token.pos_detail_1 === "接尾" ||
          !["名詞", "動詞", "形容詞", "副詞"].includes(token.pos)) continue;
      lexical = true;
      if (Array.from(token.surface_form).length > 1) completeStem = true;
    }
    const before = normalized.text.charAt(match.index - 1), after = normalized.text.charAt(end);
    const separatedKanaWord = (!before || /\s/u.test(before)) && (!after || /\s/u.test(after)) &&
      (/\s/u.test(before) || /\s/u.test(after));
    if (separatedKanaWord || lexical && !completeStem) {
      for (let i = normalized.starts[match.index] + 1; i < normalized.ends[end - 1]; i++) spaces.delete(i);
    }
  }
  cachedAnalysis = { source, tokenizer, normalized, tokens, spaces };
  return cachedAnalysis;
}

function sourceOutput(parts, preferences) {
  const source = parts.map(part => part.src).join("");
  const { normalized, tokens, spaces } = analyzeSource(source);
  const owners = parts.flatMap((part, index) => Array(part.src.length).fill(index));
  const candidates = new Map();
  const atoms = tokens.flatMap(({ token, start }) => readingAtoms(token, start, normalized, owners, candidates));
  const output = source.split(""), kanaOutput = source.split("");
  for (const atom of atoms) {
    if (atom.japanese) for (let i = atom.start; i < atom.end; i++) { output[i] = ""; kanaOutput[i] = ""; }
  }
  for (const atom of atoms) if (atom.japanese) kanaOutput[atom.start] += hiragana(atom.reading);
  let run = [];
  for (const atom of atoms) {
    if (!atom.japanese || run.length && (run[run.length - 1].end < atom.start ||
        spaces.has(atom.start) && run[run.length - 1].end <= atom.start)) {
      if (run.length) romanizeAtoms(run, output);
      run = [];
    }
    if (atom.japanese) run.push(atom);
  }
  if (run.length) romanizeAtoms(run, output);
  if (preferences.suppressComments !== true) {
    for (const atom of atoms) if (atom.spelling) output[atom.start] = "[" + atom.spelling + "]" + output[atom.start];
  }
  return { output, spaces, kanaOutput };
}

function phoneticRomanization(text) {
  const macrons = { a: "ā", e: "ē", i: "ī", o: "ō", u: "ū" };
  // Japanese long vowels are represented by the following vowel in the
  // orthographic output. Collapse the conventional sequences only in the
  // phonetic display, leaving the source-aligned spelling untouched.
  return text
    .replace(/([aeiou])\1/giu, (_, vowel) => macrons[vowel.toLowerCase()])
    .replace(/ei/giu, "ē")
    .replace(/ou/giu, "ō");
}

export function transliterateJapaneseParts(parts, preferences = {}, context = undefined) {
  const sourceParts = context?.parts || parts;
  if (preferences.translitJapanese === false || !sourceParts.some(part => JAPANESE_TEXT.test(part.src)) ||
      (preferences.cjkLanguage !== "ja" && isChinesePhoneticContext(sourceParts.map(part => part.src).join("")))) return parts;
  const { output, spaces, kanaOutput } = sourceOutput(sourceParts, preferences);
  const starts = [];
  let offset = 0;
  for (const part of sourceParts) { starts.push(offset); offset += part.src.length; }
  let changed = false;
  const display = parts.map((part, index) => {
    const sourceIndex = context ? context.partIndex : index;
    if (part.src !== sourceParts[sourceIndex]?.src) return part;
    const start = starts[sourceIndex], end = start + part.src.length;
    const replacements = Array.from(part.src.matchAll(JAPANESE_RUNS), match => {
      const runStart = start + match.index, runEnd = runStart + match[0].length;
      let text = runStart > start && spaces.has(runStart) ? " " : "";
      for (let i = runStart; i < runEnd; i++) {
        if (i > runStart && spaces.has(i)) text += " ";
        text += output[i];
      }
      if (runEnd < end && spaces.has(runEnd)) text += " ";
      return { source: match[0], text };
    });
    let next = 0;
    const orthographic = part.trans.replace(JAPANESE_RUNS, source => {
      const replacement = replacements[next];
      if (replacement?.source !== source) return source;
      next++;
      return replacement.text;
    });
    const mode = preferences.japaneseTransliterationMode;
    let phoneticIndex = 0;
    const phonetic = mode === "orthographic" ? undefined : part.trans.replace(JAPANESE_RUNS, source => {
      const replacement = replacements[phoneticIndex++];
      return replacement?.source === source ? phoneticRomanization(replacement.text) : source;
    });
    const trans = mode === "phonetic" ? phonetic :
      mode === "both" && phonetic !== orthographic ? orthographic + ":" + phonetic : orthographic;
    const spaceBefore = !context && index > 0 && spaces.has(start);
    const kanaText = kanaOutput.slice(start, end).join("");
    const kana = HAN_CHARACTER.test(part.src) && JAPANESE_WORD.test(part.src) &&
      !HAN_CHARACTER.test(kanaText) && /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(kanaText) ? kanaText : undefined;
    if (trans === part.trans && Boolean(part.spaceBefore) === spaceBefore && part.kana === kana) return part;
    changed = true;
    return { ...part, trans, spaceBefore, kana };
  });
  return changed ? display : parts;
}
