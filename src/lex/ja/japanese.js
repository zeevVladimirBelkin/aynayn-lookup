/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { TokenizerBuilder } from "./vendor/kuromoji/src/TokenizerBuilder.js";
import { toRomaji, toHiragana, toRomajiWithOffsets } from "./vendor/wanakana/wanakana.js";

const JAPANESE_TEXT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const JAPANESE_RUNS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]+/gu;
const JAPANESE_CHARACTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3005\u3006\u3099\u309A\u30FC\uFF70\uFF9E\uFF9F]/u;
const HAN_CHARACTER = /[\p{Script=Han}\u3005\u3006]/u;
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

function tokenReading(token) {
  if (token.pos === "助詞") {
    const particle = { "は": "わ", "へ": "え", "を": "お" }[token.surface_form];
    if (particle) return particle;
  }
  return token.reading && token.reading !== "*" ? token.reading : token.surface_form;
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
  const reading = tokenReading(token);
  const kana = hiragana(reading);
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
      atoms.push({ start: normalized.starts[position], end: normalized.ends[position + character.length - 1],
        reading: value.slice(offset, offset + character.length), japanese: JAPANESE_CHARACTER.test(character) });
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

function sourceOutput(parts) {
  const source = parts.map(part => part.src).join("");
  const normalized = normalizeSource(source);
  const owners = parts.flatMap((part, index) => Array(part.src.length).fill(index));
  const tokens = tokenizer ? tokenizer.tokenize(normalized.text) : [{ surface_form: normalized.text }];
  const atoms = [], candidates = new Map();
  let offset = 0;
  for (const token of tokens) {
    const start = normalized.text.indexOf(token.surface_form, offset);
    if (start < 0) continue;
    offset = start + token.surface_form.length;
    atoms.push(...readingAtoms(token, start, normalized, owners, candidates));
  }
  const output = source.split("");
  for (const atom of atoms) {
    if (atom.japanese) for (let i = atom.start; i < atom.end; i++) output[i] = "";
  }
  let run = [];
  for (const atom of atoms) {
    if (!atom.japanese || run.length && run[run.length - 1].end < atom.start) {
      if (run.length) romanizeAtoms(run, output);
      run = [];
    }
    if (atom.japanese) run.push(atom);
  }
  if (run.length) romanizeAtoms(run, output);
  return output;
}

export function transliterateJapaneseParts(parts, preferences = {}, context = undefined) {
  const sourceParts = context?.parts || parts;
  if (preferences.translitJapanese === false || !sourceParts.some(part => JAPANESE_TEXT.test(part.src))) return parts;
  const output = sourceOutput(sourceParts);
  const starts = [];
  let offset = 0;
  for (const part of sourceParts) { starts.push(offset); offset += part.src.length; }
  let changed = false;
  const display = parts.map((part, index) => {
    const sourceIndex = context ? context.partIndex : index;
    if (part.src !== sourceParts[sourceIndex]?.src) return part;
    const replacements = Array.from(part.src.matchAll(JAPANESE_RUNS), match => ({ source: match[0],
      text: output.slice(starts[sourceIndex] + match.index, starts[sourceIndex] + match.index + match[0].length).join("") }));
    let next = 0;
    const trans = part.trans.replace(JAPANESE_RUNS, source => {
      const replacement = replacements[next];
      if (replacement?.source !== source) return source;
      next++;
      return replacement.text;
    });
    if (trans === part.trans) return part;
    changed = true;
    return { ...part, trans };
  });
  return changed ? display : parts;
}
