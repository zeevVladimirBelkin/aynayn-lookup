// JavaScript adaptation of Gomanize 1.2.1, revision 3e519d5cfb689c2444545396e4cfab24d3a2d84a.
// Copyright (c) 2023-2026 Budhaditya (budhash@gmail.com)
// SPDX-License-Identifier: MIT. See LICENSE-MIT.txt.
// Ported directly from the original Go parser, Hindi rules, schwa model and
// reranker. Fixed profile: Lexicon=true, Rerank=true; other options default.
// No FluentRead code, WASM or Go runtime. See NOTICE.md for adaptations/data.
import { symbols, multiCharacters } from './symbols.js';

const modelConsonants = new Set('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ');
const modelMatras = new Set('ािीुूृेैोौंःँॉ');
const consonant = unit => unit?.kind === 'consonant' || unit?.kind === 'conjunct';
const pending = unit => consonant(unit) && unit.schwa === null;
const letter = (unit, value) => unit?.source === value;

function parse(source) {
  const runes = Array.from(source), units = [];
  let afterHalant = false;
  for (let offset = 0; offset < runes.length;) {
    let text = multiCharacters.find(value => runes.slice(offset, offset + Array.from(value).length).join('') === value);
    if (!text) {
      text = runes[offset];
      if (runes[offset + 1] === '़' && symbols.has(text + '़')) text += '़';
    }
    const info = symbols.get(text), length = Array.from(text).length;
    if (info?.kind === 'halant') {
      afterHalant = true;
    } else {
      const unit = { source: text, first: runes[offset], offset, kind: info?.kind || 'symbol',
        roman: info?.roman ?? text, matra: info?.matra === true, afterHalant, schwa: null };
      units.push(unit);
      afterHalant = false;
    }
    offset += length;
  }
  let run;
  for (const unit of units) {
    if (consonant(unit)) {
      if (!run) run = { deleted: false };
      unit.run = run;
    } else run = null;
  }
  return { source, runes, units };
}

function markSchwa(unit, deleted) {
  unit.schwa = deleted;
  if (deleted && unit.run) unit.run.deleted = true;
}

function treeFromJson(json) {
  const root = JSON.parse(json)?.tree;
  let count = 0;
  function check(node, depth) {
    if (!node || typeof node !== 'object' || ++count > 4096 || depth > 64) throw new Error('Invalid Hindi schwa tree');
    if (node.leaf === 0 || node.leaf === 1) return;
    if (!['cons', 'prev', 'next', 'next2', 'first', 'last'].includes(node.f) || typeof node.v !== 'string') {
      throw new Error('Invalid Hindi schwa feature');
    }
    check(node.yes, depth + 1);
    check(node.no, depth + 1);
  }
  check(root, 0);
  return root;
}

function learnedSchwas(word, tree) {
  const { runes, units } = word;
  const positions = runes.flatMap((rune, i) => modelConsonants.has(rune) ? [i] : []);
  for (const unit of units) {
    const i = unit.offset;
    if (!consonant(unit) || !modelConsonants.has(runes[i])) continue;
    const next = i + (runes[i + 1] === '़' ? 2 : 1);
    if (runes[next] === '्' || modelMatras.has(runes[next])) continue;
    const features = {
      cons: runes[i] + (runes[i + 1] === '़' ? '़' : ''),
      prev: runes[i - 1] ?? '^', next: runes[i + 1] ?? '$', next2: runes[i + 2] ?? '$',
      first: positions[0] < i ? '0' : '1', last: positions.at(-1) >= next ? '0' : '1'
    };
    let node = tree;
    while (node.leaf === undefined) node = features[node.f] === node.v ? node.yes : node.no;
    markSchwa(unit, node.leaf === 1);
  }
}

function schwas(word, tree, learned) {
  const { units } = word, last = units.length - 1;
  if (learned) learnedSchwas(word, tree);
  // Each complete rule traverses the word before the next rule, in upstream
  // scope/priority order. Pending decisions implement Exclusive/Fallback.
  if (pending(units[last]) && last > 0 && units[last].roman === 'gy') markSchwa(units[last], false);
  if (pending(units[last]) && units[last].roman === 'y' && letter(units[last - 1], 'ी')) markSchwa(units[last], false);
  if (pending(units[last]) && units[last].afterHalant && ['र', 'य', 'व'].includes(units[last].first)) markSchwa(units[last], false);
  // Script:50 — medial C+C+vowel/modifier, one deletion per consonant run.
  for (let i = 1; i < units.length; i++) {
    const unit = units[i], next = units[i + 1], after = units[i + 2];
    if (pending(unit) && !unit.afterHalant && !unit.run.deleted && consonant(next) &&
        (after?.kind === 'vowel' || after?.kind === 'modifier')) markSchwa(unit, true);
  }
  // Script:45 — second source rune in a consonant-final CCCC sequence.
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const initialCluster = i === 1 && units[0].kind === 'consonant' ||
      i === 2 && units[0].kind === 'vowel' && units[0].source.length === 1 &&
      units[0].source >= 'अ' && units[0].source <= 'औ' && units[1].kind === 'consonant';
    if (pending(unit) && unit.offset === 1 && !(unit.afterHalant && initialCluster) && !unit.run.deleted &&
        consonant(units[i + 1]) && consonant(units[i + 2]) && !units.slice(i + 3).some(u => u.kind === 'vowel')) markSchwa(unit, true);
  }
  // Script:42 — after a written vowel other than aa, before two final consonants.
  for (let i = 1; i < units.length; i++) {
    const unit = units[i];
    if (pending(unit) && units[i - 1].kind === 'vowel' && !letter(units[i - 1], 'ा') && !unit.run.deleted &&
        consonant(units[i + 1]) && consonant(units[i + 2]) && !units[i + 2].afterHalant && i + 2 === last) markSchwa(unit, true);
  }
  if (pending(units[last])) markSchwa(units[last], true);
  for (const unit of units) if (pending(unit)) markSchwa(unit, false);
}

function sounds({ units, source }) {
  // Consonant phase: each pass corresponds to an upstream Always rule.
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.roman === 'f' && letter(u, 'फ') && letter(units[i + 1], 'ू')) u.roman = 'ph';
  }
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.roman === 'v' && u.afterHalant && ['s', 'sh', 'd', 'kh'].includes(units[i - 1]?.roman)) u.roman = 'w';
  }
  if (units[0]?.roman === 'v' && letter(units[1], 'ा') && consonant(units[2]) && ['ल', 'ळ'].includes(units[2].first)) units[0].roman = 'w';
  for (let i = 1; i < units.length; i++) {
    const u = units[i], next = units[i + 1];
    if (u.roman === 'v' && next?.kind === 'vowel' && next.source.length === 1 && !['ि', 'ी', 'े', 'ै'].includes(next.source) &&
        !(units[i - 1].kind === 'vowel' && units[i - 2]?.first === 'व')) u.roman = 'w';
  }
  // Vowel phase: independent ए after ि, and conventionally doubled closed aa.
  for (let i = 1; i < units.length; i++) if (letter(units[i], 'ए') && letter(units[i - 1], 'ि')) units[i].roman = 'ye';
  for (let i = 0; i < units.length; i++) {
    const u = units[i], next = units[i + 1], after = units[i + 2];
    if (!letter(u, 'ा')) continue;
    if (consonant(next) && i + 1 === units.length - 1 || next?.kind === 'modifier' &&
        !(letter(next, 'ं') && consonant(after) && after.first === 'व') &&
        (i + 1 === units.length - 1 || consonant(after) && i + 2 === units.length - 1)) u.roman = 'aa';
  }
  // Render phase: final nasal conventions and homorganic labials.
  const last = units.at(-1), before = units.at(-2);
  if (letter(last, 'ं') && letter(before, 'ा') && units.filter(u => u.kind === 'consonant').length <= 1) last.roman = '';
  if (letter(last, 'ँ') && source === 'माँ') last.roman = '';
  if (letter(last, 'ं') && letter(before, 'े')) last.roman = 'in';
  for (let i = 0; i < units.length; i++) {
    if (letter(units[i], 'ं') && consonant(units[i + 1]) && ['p', 'b', 'bh', 'm', 'ph'].includes(units[i + 1].roman)) units[i].roman = 'm';
  }
  if (units.length > 2 && letter(before, 'ं') && letter(units.at(-3), 'ा') && consonant(last) && last.first === 'व') {
    before.roman = 'on';
    last.roman = '';
  }
}

function candidate(source, tree, learned) {
  const word = parse(source);
  schwas(word, tree, learned);
  sounds(word);
  return word;
}

function render({ units, runes }, useGg = false) {
  return units.map((unit, i) => {
    if (!consonant(unit)) return unit.roman;
    const colloquialJna = useGg && letter(unit, 'ज्ञ');
    const roman = colloquialJna ? 'gg' : unit.roman;
    // The parser records a halant on the next unit, which may be absent.
    if (colloquialJna && runes[unit.offset + unit.source.length] === '्') return roman;
    const next = units[i + 1];
    if (next?.kind === 'vowel') return roman + (next.matra || ['अ', 'ऄ'].includes(next.source) ? '' : 'a');
    // Keep the inherent vowel if gg would otherwise meet another consonant.
    const keepSchwa = colloquialJna && consonant(next);
    return roman + (next?.afterHalant || (unit.schwa === true && !keepSchwa) ? '' : 'a');
  }).join('');
}

function tsv(text) {
  const pairs = [];
  for (const line of text.split('\n')) {
    const clean = line.replace(/\r+$/u, ''), tab = clean.indexOf('\t');
    if (tab > 0 && tab < clean.length - 1) pairs.push([clean.slice(0, tab), clean.slice(tab + 1)]);
  }
  return pairs;
}

export function createHindiRomanizer({ lexiconTsv, romanNgramsTsv, schwaTreeJson }) {
  const lexicon = new Map(tsv(lexiconTsv)), tree = treeFromJson(schwaTreeJson);
  const encoder = new TextEncoder();
  const bytes = text => Array.from(encoder.encode(text), byte => String.fromCharCode(byte)).join('');
  const counts = new Map();
  let total = 0;
  for (const [gram, raw] of tsv(romanNgramsTsv)) {
    const count = /^[0-9]+$/u.test(raw) ? Number(raw) : 0;
    if (!Number.isFinite(count) || count <= 0) continue;
    const key = bytes(gram);
    counts.set(key, count);
    if (key.length === 1) total += count;
  }
  if (!lexicon.size || !counts.size || !total) throw new Error('Invalid Hindi romanization data');
  function score(roman) {
    // Go uses simple Unicode lowercasing and UTF-8 byte windows.
    const text = bytes('^' + Array.from(roman, c => c === 'İ' ? 'i' : c.toLowerCase()).join('') + '$');
    let result = 0;
    for (let i = 1; i < text.length; i++) {
      let penalty = 1, found = false;
      for (let order = 4; order >= 1; order--) {
        const start = i - order + 1;
        if (start < 0) continue;
        const denominator = order === 1 ? total : counts.get(text.slice(start, i)) || 0;
        const numerator = counts.get(text.slice(start, i + 1)) || 0;
        if (denominator > 0 && numerator > 0) { result += Math.log(penalty * numerator / denominator); found = true; break; }
        penalty *= 0.4;
      }
      if (!found) result += Math.log(penalty / (total + 1));
    }
    return result / (text.length - 1);
  }
  return (input, jnaAsGg = false) => {
    const source = String(input).normalize('NFC').replace(/\p{Cf}/gu, '');
    const useGg = jnaAsGg && source.includes('ज्ञ');
    const known = lexicon.get(source);
    if (known !== undefined) {
      if (!useGg) return known;
      // Each bundled entry with ज्ञ already has a vowel after its single gy.
      // If the spelling is ambiguous, render from the parsed conjuncts.
      const offset = known.indexOf('gy');
      if (offset !== -1 && offset === known.lastIndexOf('gy') &&
          source.indexOf('ज्ञ') === source.lastIndexOf('ज्ञ') && !source.includes('ग')) {
        return known.replace('gy', 'gg');
      }
    }
    const first = candidate(source, tree, false), second = candidate(source, tree, true);
    const firstReading = render(first), secondReading = render(second);
    const useLearned = firstReading !== secondReading && score(secondReading) > score(firstReading);
    if (useGg) return render(useLearned ? second : first, true);
    return useLearned ? secondReading : firstReading;
  };
}
