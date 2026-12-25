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
import { analyzeArabicWord } from "../arabic-morphology.js";

export const arabicBaseLetter = /^[ء-غف-يٱ]$/u;
export const vowelMark = /^[\u064B-\u0650\u0652]$/u;
const arabicWord = /^(?:[ء-غف-يٱ][\u064B-\u0652\u0670]*)+$/u;
const letterWithMarks = /([ء-غف-يٱ])([\u064B-\u0652\u0670]*)/gu;

export function otherAllahLam(bare, position) {
    // The adjacent lams of Allah represent a single geminate.
    if (/^(?:[وف])?[بك]?[اٱ]لله$/u.test(bare)) {
        if (position === bare.length - 3) return position + 1;
        if (position === bare.length - 2) return position - 1;
    }
    return -1;
}

export function tashkeelWord(text) {
    const pointed = text.normalize("NFC").replace(/\u0640/gu, "");
    if (!arabicWord.test(pointed)) return null;
    const letters = [...pointed.matchAll(letterWithMarks)];
    const marks = letters.map(([, , attached]) => [...new Set(attached)]);
    if (marks.some(attached => attached.filter(mark => vowelMark.test(mark)).length > 1)) return null;
    return {
        bare: letters.map(([, letter]) => letter).join(""),
        pointed,
        marks,
        hasMarks: marks.some(attached => attached.length > 0)
    };
}

// Numbers are syntax tokens, not vocalizable words or model inputs.
function* arabicPassages(parts, { includeNumbers = false } = {}) {
    let passage = [], hasWord = false;
    for (const [index, part] of parts.entries()) {
        const word = part.isword ? tashkeelWord(part.src) : null;
        if (word) {
            passage.push({ index, word });
            hasWord = true;
        } else if (includeNumbers && /^\p{Nd}+(?:[.,\u066b\u066c]\p{Nd}+)*$/u.test(part.src)) {
            passage.push({ index, number: part.src });
        } else if (passage.length && (part.isword || /[\S\r\n]/u.test(part.src))) {
            if (hasWord) yield passage;
            passage = [];
            hasWord = false;
        }
    }
    if (hasWord) yield passage;
}

function unanimous(values) {
    return values.length && values.every(value => value === values[0]) ? values[0] : null;
}

export function cacheLexicalFeatures() {
    const cache = new Map();
    return function lexicalFeatures(word) {
        if (cache.has(word)) return cache.get(word);
        const analysis = analyzeArabicWord(word);
        const { analyses } = analysis;
        // Keep the previous statistical preference independent of the expanded syntax lexicon.
        const attested = analyses.filter(reading => reading.evidence.includes("lexicon") && !reading.evidence.includes("unimorph"));
        const stemReadings = attested.length ? attested : analyses;
        const features = {
            analysis,
            stem: unanimous(stemReadings.map(reading => reading.lemma || reading.stem)),
            pos: unanimous(analyses.map(reading => reading.grammar.pos)),
            genitive: analyses.length > 0 && analyses.every(reading => reading.grammar.cases?.includes("genitive")),
            attested: attested.length > 0
        };
        if (cache.size >= 8192) cache.clear();
        cache.set(word, features);
        return features;
    };
}

export function prepositionSpelling(word, lexicalFeatures) {
    if (!word || word.bare === "حتى") return undefined;
    if (word.bare === "من") return word.marks[0].includes("\u0650") ? word.bare : undefined;
    if (word.bare === "عن") return word.marks[1].includes("\u0652") ? word.bare : undefined;
    return lexicalFeatures(word.pointed).pos === "preposition" ? word.bare : undefined;
}

function* prepositionContexts({ previous, next, beforePrevious, afterNext }, lexicalFeatures) {
    const leftPreposition = beforePrevious && prepositionSpelling(previous, lexicalFeatures);
    const rightPreposition = afterNext && prepositionSpelling(next, lexicalFeatures);
    if (!leftPreposition && !rightPreposition) return;

    const left = leftPreposition ? beforePrevious : previous;
    const right = rightPreposition ? afterNext : next;
    if (left && right) {
        const rest = [leftPreposition ?? "", rightPreposition ?? "", right.bare].join("\t");
        if (left.hasMarks) yield ["x\tt\t" + left.pointed + "\t" + rest, 7];
        yield ["x\tb\t" + left.bare + "\t" + rest, 6];
    }
    if (leftPreposition) {
        if (left.hasMarks) yield ["x\tl\t" + left.pointed + "\t" + leftPreposition, 4.5];
        yield ["x\tu\t" + left.bare + "\t" + leftPreposition, 4];
    }
    if (rightPreposition) yield ["x\tr\t" + rightPreposition + "\t" + right.bare, 4];
}

// The first supporting context wins. Stems let the same counts cover forms
// with different clitics. The following word contributes its bare spelling.
function* tashkeelContexts(neighbors, lexicalFeatures) {
    const { previous, next } = neighbors;
    yield* prepositionContexts(neighbors, lexicalFeatures);
    if (previous?.hasMarks && next) yield ["t\t" + previous.pointed + "\t" + next.bare, 6];
    if (previous && next) yield ["b\t" + previous.bare + "\t" + next.bare, 5];
    if (previous?.hasMarks) yield ["l\t" + previous.pointed, 4];
    if (next) yield ["r\t" + next.bare, 3];
    if (previous) yield ["u\t" + previous.bare, 3];

    const leftStem = previous && lexicalFeatures(previous.pointed).stem;
    const rightStem = next && lexicalFeatures(next.bare).stem;
    if (leftStem && rightStem) yield ["m\t" + leftStem + "\t" + rightStem, 2];
    if (leftStem) yield ["p\t" + leftStem, 1.5];
    if (rightStem) yield ["q\t" + rightStem, 1.5];
}

export { arabicPassages, tashkeelContexts };
