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
import { tashkeelWord, vowelMark } from "./model.js";
import { confidenceFromSupport, markConfidenceThreshold } from "./confidence.js";

const nominalPartsOfSpeech = new Set(["noun", "adjective", "participle"]);
const shadda = "\u0651";
const prefixVowels = { fatha: "\u064E", kasrah: "\u0650" };
// Vowels on third-person h and many case endings depend on the preceding sound.
const stablePronounMarks = new Map([
    ["ها", "هَا"], ["نا", "نَا"], ["هم", "همْ"], ["هن", "هنَّ"],
    ["هما", "همَا"], ["كم", "كُمْ"], ["كن", "كُنَّ"], ["كما", "كُمَا"]
].map(([bare, pointed]) => [bare, tashkeelWord(pointed).marks]));

export function spellingWithMarks(bare, marks) {
    return Array.from(bare, (letter, index) => letter + marks[index].join("")).join("");
}

export function isInflectingNominal(reading) {
    return nominalPartsOfSpeech.has(reading.grammar.pos) && reading.grammar.inflectable !== false;
}

function nominalStructure(word, analysis) {
    const { hasArticle, article } = analysis;
    // UniMorph attests a stem, not its segmentation in a longer token.
    // Do not let these extra hypotheses drive corpus-based clitic recovery.
    const analyses = analysis.analyses.filter(reading => !reading.evidence.includes("unimorph"));
    const definite = hasArticle === true && Number.isInteger(article?.stemOffset);
    const relevant = analyses.filter(reading => definite
        ? reading.article?.stemOffset === article.stemOffset
        : !reading.prefixSegments.some(segment => segment.kind === "preposition" && !segment.confirmed));
    const attested = relevant.filter(reading => reading.evidence.includes("lexicon") ||
        reading.prefixSegments.some(segment => segment.confirmed));
    const readings = attested.length ? attested : relevant;
    if (!readings.length && definite && article.stem === word.bare.slice(article.stemOffset)) {
        return { stem: article.stem, start: article.stemOffset, end: word.bare.length,
            pronoun: "", sun: article.sunLetter, readings: [] };
    }

    let result;
    for (const reading of readings) {
        if (!isInflectingNominal(reading)) return undefined;
        const { prefix, pronoun } = reading;
        const stem = reading.stem + reading.suffix;
        const start = reading.article?.stemOffset ?? prefix.length;
        const end = word.bare.length - pronoun.length;
        const actual = word.bare.slice(start, end);
        const writtenStem = pronoun && stem.endsWith("ة") ? stem.slice(0, -1) + "ت" : stem;
        if (start >= end || !word.bare.startsWith(prefix) || !word.bare.endsWith(pronoun) ||
            (actual !== stem && actual !== writtenStem)) return undefined;
        if (result && (result.stem !== stem || result.start !== start || result.end !== end)) return undefined;
        result = { stem, start, end, pronoun, sun: reading.article?.sunLetter === true, readings };
    }
    return result;
}

function internalMarks(marks, structure) {
    return marks.slice(structure.start, structure.end).map((attached, position) =>
        attached.filter(mark => !(structure.sun && position === 0 && mark === shadda) &&
            !(position === structure.end - structure.start - 1 && vowelMark.test(mark))));
}

export function learnNominalStem(word, analysis) {
    const structure = nominalStructure(word, analysis);
    if (!structure) return undefined;
    return [structure.stem, spellingWithMarks(structure.stem, internalMarks(word.marks, structure))];
}

export function restoreCliticVowels(word, analysis, stems, threshold = markConfidenceThreshold) {
    const structure = nominalStructure(word, analysis);
    if (!structure || (structure.start === 0 && !structure.pronoun)) return undefined;
    const written = internalMarks(word.marks, structure);
    const compatible = [];
    let total = 0;
    for (const entry of stems[structure.stem] ?? []) {
        const [form, observations] = Array.isArray(entry) ? entry : [entry, 2];
        const marks = tashkeelWord(form)?.marks;
        if (marks?.length === written.length && written.every((attached, i) =>
            attached.every(mark => marks[i].includes(mark)))) {
            compatible.push(marks);
            total += observations;
        }
    }
    if (confidenceFromSupport(total, total) < threshold) return undefined;

    const marks = word.marks.map(attached => [...attached]);
    function add(position, mark) {
        const existing = marks[position];
        if (existing.includes(mark) || (vowelMark.test(mark) && existing.some(value => vowelMark.test(value)))) return;
        existing.push(mark);
    }
    for (const [i, attached] of compatible[0].entries()) {
        for (const mark of attached) {
            if (compatible.every(reading => reading[i].includes(mark))) add(structure.start + i, mark);
        }
    }
    for (const segment of structure.readings[0]?.prefixSegments ?? []) {
        const { kind, index, letter, vowel } = segment;
        if (index >= structure.start || word.bare[index] !== letter || !prefixVowels[vowel] ||
            (kind !== "conjunction" && !segment.confirmed)) continue;
        if (structure.readings.every(reading => reading.prefixSegments.some(candidate =>
            candidate.index === index && candidate.kind === kind && candidate.vowel === vowel &&
            (kind === "conjunction" || candidate.confirmed)))) add(index, prefixVowels[vowel]);
    }
    if (structure.sun) add(structure.start, shadda);
    for (const [position, attached] of (stablePronounMarks.get(structure.pronoun) ?? []).entries()) {
        for (const mark of attached) add(structure.end + position, mark);
    }
    return tashkeelWord(spellingWithMarks(word.bare, marks));
}
