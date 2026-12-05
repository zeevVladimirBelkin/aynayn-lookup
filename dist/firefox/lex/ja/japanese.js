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
const JAPANESE_RUNS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+/gu;
const JAPANESE_CHARACTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]/u;
const HAN_CHARACTER = /[\p{Script=Han}\u3005\u3006]/u;
const JAPANESE_WORD = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+$/u;
const PARTICLE_READINGS = { "は": "わ", "へ": "え", "を": "お" };
let tokenizer = null;
let tokenizerPromise = null;

// Only dictionary data is loaded lazily. Static local imports also work in
// Chromium's module service worker, which does not support dynamic import().
export async function prepareJapaneseTransliteration(text, preferences = {}) {
  if (preferences.translitJapanese === false || !JAPANESE_TEXT.test(text) || tokenizer) return true;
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

function sourceOutput(parts, preferences) {
  const source = parts.map(part => part.src).join("");
  const normalized = normalizeSource(source);
  const owners = parts.flatMap((part, index) => Array(part.src.length).fill(index));
  const tokens = tokenizer ? tokenizer.tokenize(normalized.text) : [{ surface_form: normalized.text }];
  const atoms = [], words = [], candidates = new Map(), spaces = new Set();
  let offset = 0;
  let previousWord = null;
  for (const token of tokens) {
    const start = normalized.text.indexOf(token.surface_form, offset);
    if (start < 0) continue;
    offset = start + token.surface_form.length;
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
    atoms.push(...readingAtoms(token, start, normalized, owners, candidates));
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

export function transliterateJapaneseParts(parts, preferences = {}, context = undefined) {
  const sourceParts = context?.parts || parts;
  if (preferences.translitJapanese === false || !sourceParts.some(part => JAPANESE_TEXT.test(part.src))) return parts;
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
    const trans = part.trans.replace(JAPANESE_RUNS, source => {
      const replacement = replacements[next];
      if (replacement?.source !== source) return source;
      next++;
      return replacement.text;
    });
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
