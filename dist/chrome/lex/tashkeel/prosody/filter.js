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
import { tashkeelWord, vowelMark } from "../model.js";
import { spellingWithMarks } from "../clitics.js";
import { model } from "../model-data.js";
import { compilePartialReadings, completePartialWord } from "./partial.js";
import { matchVerse, getPackedCatalog } from "./catalog.js";

const MAX_LINES = 6, MAX_WORDS = 80, MAX_WORD_READINGS = 24, MAX_PROBES = 48;
const MAX_REQUEST_ASSIGNMENTS = 40000;
const internalVowel = /^[\u064e-\u0650\u0652]$/u;

export function poetryLines(parts) {
    // Require explicit hemistich separators and consecutive complete lines.
    // Do not guess line breaks in ordinary prose, a single word or a fragment.
    if (parts.length > 200) return null;
    const lines = [];
    let halves = [[], []], h = 0, gap = "", count = 0;
    const finish = () => {
        if (!halves[0].length && !halves[1].length) return false;
        if (h !== 1 || halves.some(a => a.length < 3 || a.length > 14)) return false;
        lines.push(halves);
        halves = [[], []]; h = 0; gap = "";
        return true;
    };
    for (const [index, part] of parts.entries()) {
        if (part.isword) {
            const word = tashkeelWord(part.src);
            if (!word || word.bare.length > 32 || ++count > MAX_WORDS) return null;
            if (halves[h].length && !gap) return null;
            if (/^(?:[ \t]*#[ \t]*|[ \t]*\|[ \t]*|[ \t]{3,}|\t+)$/u.test(gap)) {
                if (h || !halves[0].length) return null;
                h = 1;
            } else if (!/^[ \t]*$/u.test(gap)) return null;
            gap = "";
            halves[h].push({ index, word });
        } else {
            for (const piece of part.src.split(/(\r\n|\r|\n)/u)) {
                if (/^(?:\r\n|\r|\n)$/u.test(piece)) {
                    if (gap.trim() || !finish() || lines.length > MAX_LINES) return null;
                } else gap += piece;
            }
        }
    }
    if (halves[0].length || halves[1].length) {
        if (gap.trim() || !finish()) return null;
    } else if (gap.trim()) return null;
    if (!lines.length || lines.length > MAX_LINES) return null;
    for (const half of lines.flat()) {
        // Corpus tests showed that damaged/very sparse text is not a safe
        // basis for hard constraints. Keep this deliberately restrictive.
        if (half.filter(({ word }) => word.hasMarks).length < .9 * half.length) return null;
        const letters = half.reduce((n, { word }) => n + word.bare.length, 0);
        const marked = half.reduce((n, { word }) => n + word.marks.filter(m => m.length).length, 0);
        if (marked < .45 * letters) return null;
    }
    return lines;
}

function compatible(source, reading) {
    return reading?.bare === source.bare && source.marks.every((marks, i) =>
        marks.every(mark => reading.marks[i].includes(mark)));
}

function wordPool(word, dictionary, cache, budget) {
    const forms = new Map([[word.pointed, { text: word.pointed, reading: word, attested: false }]]);
    const rows = dictionary[word.bare] ?? [];
    if (rows.length > MAX_WORD_READINGS) return null;
    for (const [pointed] of rows) {
        const reading = tashkeelWord(pointed);
        if (!compatible(word, reading)) continue;
        // Unusable dictionary forms do not qualify as positive evidence.
        // The unmodified source (ID 0) independently retains unknown readings.
        const key = JSON.stringify([reading.pointed, 4096, 128]);
        const compiled = cache.get(key) ?? completePartialWord(reading.pointed, { budget });
        cache.set(key, compiled);
        if (compiled.status !== "compiled") {
            if (compiled.reason === "no-compiled-completion" || compiled.reason === "invalid-word") continue;
            return null;
        }
        forms.set(reading.pointed, { text: reading.pointed, reading, attested: true });
    }
    return [...forms.values()];
}

function buildLine(line, dictionary, cache, budget, readings) {
    let probes = 0;
    const pools = [], proposals = [];
    for (const half of line) {
        const words = [], pp = [];
        for (const { index, word } of half) {
            const pool = wordPool(word, dictionary, cache, budget);
            if (!pool) return null;
            const candidates = pool.map(a => a.text), pending = [];
            const reading = readings?.get(index);
            if (compatible(word, reading)) {
                for (let k = 1; k < word.bare.length - 1; k++) {
                    if (word.marks[k].some(m => vowelMark.test(m))) continue;
                    for (const mark of reading.marks[k]) {
                        if (!internalVowel.test(mark) || word.marks[k].includes(mark)) continue;
                        if (++probes > MAX_PROBES) return null;
                        // Test this individual proposed mark without fixing
                        // any other inferred marks. Unknown source completions
                        // remain in the lattice; dictionary absence is not a veto.
                        const marks = word.marks.map((m, i) => i === k ? [...m, mark] : m);
                        const form = spellingWithMarks(word.bare, marks);
                        let id = candidates.indexOf(form);
                        if (id < 0) { id = candidates.length; candidates.push(form); }
                        pending.push({ k, mark, id });
                    }
                }
            }
            words.push(candidates);
            pp.push({ index, word, reading, pool, pending });
        }
        pools.push(compilePartialReadings(words, { cache, budget }));
        proposals.push(pp);
    }
    if (pools.some(p => p.status !== "compiled")) return null;
    return { pools, proposals, probes };
}

export function filterProsodyReadings(parts, readings, { dictionary = model, knownMeter } = {}) {
    if (!readings?.size) return readings;
    try {
        const lines = poetryLines(parts);
        if (!lines || (!knownMeter && new Set(lines.map(line => line.flat().map(({ word }) => word.bare).join(" "))).size < 2)) return readings;
        const cache = new Map(), budget = { remaining: MAX_REQUEST_ASSIGNMENTS }, catalog = getPackedCatalog();
        const baseline = lines.map(line => buildLine(line, dictionary, cache, budget));
        if (baseline.some(line => !line)) return readings;
        let meter = knownMeter;
        if (!meter) {
            // Two or more lines must independently have the SAME unique
            // meter across all 16 families, before considering any proposals.
            for (const line of baseline) {
                const results = Object.keys(catalog).map(m => [m, matchVerse(line.pools, catalog, m)]);
                if (results.some(([, result]) => result.status === "unsupported")) return readings;
                const matches = results.filter(([, result]) => result.status === "matched").map(([m]) => m);
                if (matches.length !== 1 || meter && meter !== matches[0]) return readings;
                meter = matches[0];
            }
        }
        if (!catalog[meter] || baseline.some(line => matchVerse(line.pools, catalog, meter).status !== "matched")) return readings;
        const output = new Map(readings);
        for (const line of lines) {
            const target = buildLine(line, dictionary, cache, budget, readings);
            if (!target || !target.probes) continue;
            const result = matchVerse(target.pools, catalog, meter);
            if (result.status !== "matched") continue;
            for (let h = 0; h < 2; h++) for (const [i, p] of target.proposals[h].entries()) {
                if (!p.pending.length) continue;
                const ids = result.compatible[h][i];
                if (!ids.includes(0)) continue; // unknown completion must survive
                const rejected = p.pending.filter(({ k, mark, id }) => {
                    if (ids.includes(id)) return false;
                    // A real, source-compatible corpus reading with an
                    // explicitly different vowel must survive as well.
                    return ids.some(j => p.pool[j]?.attested &&
                        p.pool[j].reading.marks[k].some(m => vowelMark.test(m) && m !== mark));
                });
                if (!rejected.length) continue;
                const marks = p.reading.marks.map((m, k) => m.filter(mark =>
                    p.word.marks[k].includes(mark) || !rejected.some(r => r.k === k && r.mark === mark)));
                const next = tashkeelWord(spellingWithMarks(p.word.bare, marks));
                if (compatible(p.word, next)) output.set(p.index, next);
            }
        }
        return output;
    } catch {
        // Experimental evidence is optional. Never break normal restoration.
        return readings;
    }
}
