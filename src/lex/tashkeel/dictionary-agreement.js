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
import { tashkeelWord } from "./model.js";
import { spellingWithMarks } from "./clitics.js";
import { model } from "./model-data.js";
import { unimorphReadingBlocks } from "./unimorph-readings.js";

const VOWELS = "\u064b\u064c\u064d\u064e\u064f\u0650\u0652";
const FATHA = "\u064e", SUKUN = "\u0652", SHADDA = "\u0651", DAGGER = "\u0670";
const vowel = m => VOWELS.includes(m) || m === DAGGER;
const cache = new Map();

// Lazy per-initial-letter index. Each record stores the bare word once;
// hex codes hold the complete per-letter vowel/shadda sets, including gaps.
export function supplementalReadings(bare) {
    const initial = bare[0];
    if (!initial || !Object.hasOwn(unimorphReadingBlocks, initial)) return [];
    let block = cache.get(initial);
    if (!block) {
        block = unimorphReadingBlocks[initial].split("\n");
        cache.set(initial, block);
    }
    let low = 0, high = block.length;
    while (low < high) {
        const mid = (low + high) >>> 1;
        const key = block[mid].slice(0, block[mid].indexOf(":"));
        if (key < bare) low = mid + 1; else high = mid;
    }
    const row = block[low];
    if (!row?.startsWith(bare + ":")) return [];
    return row.slice(bare.length + 1).split(",").map(code => {
        const marks = Array.from(code, c => {
            const n = parseInt(c, 16), v = n & 7;
            return [...(v ? [VOWELS[v - 1]] : []), ...(n & 8 ? [SHADDA] : [])];
        });
        return { bare, marks };
    });
}

function hasConflict(a, b) {
    const av = a.filter(vowel), bv = b.filter(vowel);
    return av.length && bv.length && av.some(m => !bv.includes(m)) ||
        a.includes(SHADDA) && b.includes(SUKUN) ||
        b.includes(SHADDA) && a.includes(SUKUN);
}

function compatible(source, candidate) {
    return candidate?.bare === source.bare && source.marks.every((m, i) => !hasConflict(m, candidate.marks[i]));
}

function exactAnchors(source, candidate) {
    return source.marks.every((m, i) => m.every(mark => candidate.marks[i].includes(mark)));
}

export function isDiphthongGap(source, k) {
    return k > 0 && k < source.bare.length - 1 && /^[\u0648\u064a]$/u.test(source.bare[k]) &&
        source.marks[k-1].filter(vowel).join("") === FATHA && !source.marks[k].length &&
        !/^[\u0627\u0622\u0671\u0649]$/u.test(source.bare[k+1]);
}

const MIN_OBSERVATIONS = 20;
function lexicalGap(source, k) {
    // A written vowel on each side is an anchor independent of inferred
    // marks. Avoid the first/last letter and potential tanwin carrier.
    return k > 0 && k < source.bare.length - 1 && !source.marks[k].length &&
        !/^[\u0627\u0622\u0671\u0649\u0648\u064a]$/u.test(source.bare[k]) &&
        !(k === source.bare.length - 2 && /[\u0627\u0649]$/u.test(source.bare)) &&
        source.marks.slice(0, k).some(m => m.some(vowel)) &&
        source.marks.slice(k + 1).some(m => m.some(vowel));
}

// All compatible readings from BOTH dictionaries must explicitly carry
// the same sign. Missing marks abstain and do not eliminate alternatives.
// The additional dictionary has no observed counts, and never increases
// the original corpus evidence. Never narrow on inferred output.
export function proposeDictionaryMark(source, current, {
    corpus = model, supplemental = supplementalReadings, sukun = true, consensus = true
} = {}) {
    if (!source?.hasMarks || !compatible(source, current) || source.bare.length > 32 ||
        !source.marks.every((m,i) => m.every(mark => current.marks[i].includes(mark)))) return null;
    const positions = [];
    for (let k = 1; k < source.bare.length-1; k++) {
        if (current.marks[k].length) continue;
        if (sukun && isDiphthongGap(source,k)) positions.push({k,type:"sukun"});
        else if (consensus && lexicalGap(source,k)) positions.push({k,type:"consensus"});
    }
    if (!positions.length) return null;
    const rows = corpus[source.bare] ?? [];
    if (!rows.length || rows.length > 128) return null;
    const original = rows.map(([text,count,,observations]) => ({
        reading: tashkeelWord(text), observations: observations ?? Math.ceil(count/4)
    })).filter(({reading}) => compatible(source, reading));
    const extra = supplemental(source.bare).filter(r => compatible(source,r));
    if (!original.length || !extra.length || !extra.some(r => exactAnchors(source,r))) return null;
    const support = original.filter(({reading}) => exactAnchors(source,reading))
        .reduce((n,r) => n + r.observations,0);
    if (support < MIN_OBSERVATIONS) return null;
    const all = [...original.map(r => r.reading), ...extra];
    if (!all.some(r => compatible(current,r))) return null;
    // Fixed source marks remain authoritative; also do not add a mark
    // if either pool has no reading compatible with the actual output.
    if (!original.some(({reading}) => compatible(current,reading)) || !extra.some(r => compatible(current,r))) return null;
    for (const {k,type} of positions.sort((a,b)=>Number(b.type==="sukun")-Number(a.type==="sukun")||a.k-b.k)) {
        const m = all[0].marks[k];
        if (m.length !== 1) continue;
        const mark = m[0];
        if (type === "sukun") {
            if (mark !== SUKUN || !all.every(r => r.marks[k-1].filter(vowel).join("")===FATHA)) continue;
        } else if (!/^[\u064e-\u0650]$/u.test(mark)) continue;
        if (!all.every(r => r.marks[k].length===1 && r.marks[k][0]===mark)) continue;
        return { k, mark, type, support };
    }
    return null;
}

export function dictionaryAgreementReading(sourceText, currentText, options) {
    const source = tashkeelWord(sourceText), current = tashkeelWord(currentText);
    const proposal = proposeDictionaryMark(source,current,options);
    if (!proposal) return null;
    const marks = source.marks.map((m,i) => i===proposal.k ? [...m,proposal.mark] : m);
    return tashkeelWord(spellingWithMarks(source.bare,marks));
}
