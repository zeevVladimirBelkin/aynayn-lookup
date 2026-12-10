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
import { analyzeArabicSyntax } from "../syntax/arabic.js";
import { isInflectingNominal, spellingWithMarks } from "./clitics.js";
import { arabicPassages, prepositionSpelling, tashkeelWord, vowelMark } from "./model.js";

const fatha = "\u064e", damma = "\u064f", kasra = "\u0650", shadda = "\u0651", sukun = "\u0652";
const caseMarks = { nominative: damma, genitive: kasra, accusative: fatha };
const ordinalStems = new Set([
    "حادي", "ثاني", "ثالث", "رابع", "خامس", "سادس", "سابع", "ثامن", "تاسع",
    "حادية", "ثانية", "ثالثة", "رابعة", "خامسة", "سادسة", "سابعة", "ثامنة", "تاسعة"
]);
const article = /^(?:ال|ٱل)/u;
const writtenEndingOnly = /[اآويىٱ]$/u;
const nominalPositions = new Set(["noun", "nominal", "adjective", "participle"]);

export function startsCompoundOrdinal(word, next, analyses) {
    const tail = word.bare.endsWith("ة") ? "عشرة" : "عشر";
    return next?.bare === tail && analyses.some(reading => ordinalStems.has(word.bare.slice(reading.prefix.length)));
}

function caseEnding(word, next, expectedCase, lexicalFeatures) {
    const mark = caseMarks[expectedCase];
    if (!mark || !article.test(word.bare) || writtenEndingOnly.test(word.bare)) return null;
    const { analyses, hasArticle } = lexicalFeatures(word.pointed).analysis;
    if (!hasArticle || !analyses.length || startsCompoundOrdinal(word, next, analyses)) return null;

    let ending;
    for (const reading of analyses) {
        const { grammar, prefix, pronoun, suffix } = reading;
        if (!reading.article || !article.test(prefix) || prefix.length !== 2 || pronoun ||
            !isInflectingNominal(reading) || !["", "ة", "ات"].includes(suffix) ||
            (grammar.cases?.length && !grammar.cases.includes(expectedCase))) return null;
        const realized = suffix === "ات" && expectedCase === "accusative" ? kasra : mark;
        if (ending && ending !== realized) return null;
        ending = realized;
    }
    return ending;
}

function confirmsSubjunctive(word, lexicalFeatures) {
    const { analyses } = lexicalFeatures(word.pointed).analysis;
    return !writtenEndingOnly.test(word.bare) && analyses.length > 0 &&
        analyses.every(reading => reading.grammar.aspect === "imperfect" && reading.prefix.length === 1 &&
            !reading.pronoun && !reading.suffix && reading.root?.length === 3 &&
            !/[اويى]/u.test(reading.root));
}

function isMarkedSubjunctive(word) {
    return word?.bare === "أن" && word.marks[1].includes(sukun);
}

function isMarkedAccusativeParticle(word) {
    return (word?.bare === "أن" || word?.bare === "إن") && word.marks[1].includes(shadda);
}

function treeEndings(tree, slots, byStart, lexicalFeatures, limited) {
    const endings = new Map();
    function asSlot(node) {
        const slot = byStart.get(node.start);
        return slot?.end === node.end ? slot : undefined;
    }
    function adjacentGovernor(node, role, position) {
        return node?.dependents.filter(edge => edge.role === role)
            .map(edge => asSlot(edge.node)).find(slot => slot?.position === position - 1)?.word;
    }
    function visit(node, parent, role, inheritedCase) {
        const slot = asSlot(node);
        let groundedCase;
        if (slot) {
            const { word, position } = slot;
            const expected = nominalPositions.has(node.partOfSpeech) ? node.features?.expectedCase : undefined;
            const ending = caseEnding(word, slots[position + 1]?.word, expected, lexicalFeatures);
            const written = word.marks.at(-1).find(mark => vowelMark.test(mark));
            if (ending) {
                const preposition = expected === "genitive" && adjacentGovernor(node, "preposition", position);
                const marker = role === "subject" && expected === "accusative" &&
                    adjacentGovernor(parent, "marker", position);
                const certain = Boolean(prepositionSpelling(preposition, lexicalFeatures) &&
                    lexicalFeatures(preposition.pointed).analysis.analyses.every(reading => !reading.pronoun)) ||
                    isMarkedAccusativeParticle(marker) ||
                    (!limited && role === "adjective" && inheritedCase === expected);
                if (certain || written === ending) groundedCase = expected;
                if (!written && (certain || parent?.partOfSpeech === "verb" &&
                    (role === "subject" || role === "object"))) {
                    endings.set(slot.index, { mark: ending, certain });
                }
            } else if (!written && node.partOfSpeech === "verb" && node.features?.expectedMood === "subjunctive" &&
                isMarkedSubjunctive(adjacentGovernor(node, "marker", position)) &&
                confirmsSubjunctive(word, lexicalFeatures)) {
                endings.set(slot.index, { mark: fatha, certain: true });
            }
        }
        for (const edge of node.dependents) visit(edge.node, node, edge.role, groundedCase);
    }
    visit(tree);
    return endings;
}

function canUseSyntax(passage, lexicalFeatures, allowCorpusConfirmation) {
    let precedingNominalWithCase = false;
    for (const [position, { word }] of passage.entries()) {
        const previous = passage[position - 1]?.word;
        const written = word.marks.at(-1).find(mark => vowelMark.test(mark));
        const nominal = article.test(word.bare) && !writtenEndingOnly.test(word.bare);
        if (!written && (isMarkedSubjunctive(previous) || nominal &&
            (allowCorpusConfirmation || precedingNominalWithCase ||
                isMarkedAccusativeParticle(previous) || prepositionSpelling(previous, lexicalFeatures)))) return true;
        precedingNominalWithCase ||= nominal && (written === fatha || written === damma || written === kasra);
    }
    return false;
}

export function passageSyntaxEndings(passage, lexicalFeatures, checkProposal = false) {
    if (passage.length < 2 || !canUseSyntax(passage, lexicalFeatures, checkProposal)) return undefined;

    // Offsets refer only to source spellings, never to a model proposal.
    let offset = 0;
    const slots = passage.map((slot, position) => {
        const start = offset, end = start + slot.word.pointed.length;
        offset = end + 1;
        return { ...slot, position, start, end };
    });
    const byStart = new Map(slots.map(slot => [slot.start, slot]));
    const text = slots.map(({ word }) => word.pointed).join(" ");
    const endings = new Map();
    for (const sentence of analyzeArabicSyntax(text, { analyzeWord: word => lexicalFeatures(word).analysis })) {
        const groups = sentence.trees.length ? [sentence.trees] : sentence.fragments.map(fragment => fragment.trees);
        for (const trees of groups) {
            const possibilities = trees.map(tree => treeEndings(tree, slots, byStart, lexicalFeatures, sentence.limited));
            for (const [index, first] of possibilities[0]) {
                if (!possibilities.every(entries => entries.get(index)?.mark === first.mark)) continue;
                const certain = possibilities.every(entries => entries.get(index).certain);
                if (certain || sentence.status === "complete" && !sentence.limited) {
                    endings.set(index, { mark: first.mark, certain });
                }
            }
        }
    }
    return endings;
}

export function findSyntaxEndings(parts, lexicalFeatures) {
    const endings = new Map();
    for (const passage of arabicPassages(parts)) {
        for (const [index, ending] of passageSyntaxEndings(passage, lexicalFeatures) ?? []) {
            if (ending.certain) endings.set(index, ending);
        }
    }
    return endings;
}

export function addCertainSyntaxEnding(word, ending, reading = word) {
    if (!ending?.certain || word.marks.at(-1).some(mark => vowelMark.test(mark)) ||
        reading.marks.at(-1).includes(ending.mark)) return reading;
    const marks = reading.marks.slice();
    marks[marks.length - 1] = [...marks.at(-1).filter(mark => !vowelMark.test(mark)), ending.mark];
    return tashkeelWord(spellingWithMarks(word.bare, marks));
}
