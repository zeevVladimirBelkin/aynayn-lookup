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
import {
    arabicBaseLetter, arabicPassages, cacheLexicalFeatures, prepositionSpelling, tashkeelContexts,
    tashkeelWord, vowelMark, otherAllahLam
} from "./model.js";
import { isInflectingNominal, restoreCliticVowels, spellingWithMarks } from "./clitics.js";
import { confidenceFromSupport, endingConfidenceThreshold, markConfidenceThreshold } from "./confidence.js";
import { addCertainSyntaxEnding, findSyntaxEndings, cachePassageSyntaxEvidence, syntaxNominalReadings,
    syntaxVerbReadings } from "./syntax-evidence.js";
import * as modelData from "./model-data.js";

const { model, stemReadings, tracksObservations, contextKeys, contextArrays } = modelData;
const legacyMaximumSourceWeight = 4;
let contextIds;

function indexedContextEntry(row, id) {
    if (row == null) return 0;
    const [offsets, ids, counts, observations] = contextArrays;
    let start = offsets[row], end = offsets[row + 1];
    while (start < end) {
        const middle = start + Math.floor((end - start) / 2);
        const key = ids[middle];
        if (key === id) return [counts[middle], observations[middle]];
        if (key < id) start = middle + 1;
        else end = middle;
    }
    return 0;
}

export function contextEvidence(candidates, neighbors, lexicalFeatures, threshold = markConfidenceThreshold) {
    if (candidates.every(({ contexts }) => contexts == null)) return null;
    if (contextKeys && !contextIds) contextIds = new Map(contextKeys.map((key, id) => [key, id]));
    for (const [key, weight] of tashkeelContexts(neighbors, lexicalFeatures)) {
        const id = contextIds?.get(key);
        if (contextIds && id === undefined) continue;
        const entries = contextIds
            ? candidates.map(({ contexts }) => indexedContextEntry(contexts, id))
            : candidates.map(({ contexts }) => contexts?.[key] ?? 0);
        const counts = entries.map(entry => Array.isArray(entry) ? entry[0] : entry);
        const total = counts.reduce((sum, count) => sum + count, 0);
        const observations = entries.map(entry => Array.isArray(entry) ? entry[1] :
            tracksObservations ? entry : Math.ceil(entry / legacyMaximumSourceWeight));
        const observedTotal = observations.reduce((sum, count) => sum + count, 0);
        if (confidenceFromSupport(observedTotal, observedTotal) >= threshold &&
            counts.some(count => count !== counts[0])) {
            return { scores: counts.map(count => weight * count / (total + 1)), observations, observedTotal };
        }
    }
    return null;
}

export function endingPosition(candidate) {
    const last = candidate.bare.length - 1;
    return candidate.bare.endsWith("ا") && candidate.marks[last - 1]?.includes("\u064B") ? last - 1 : last;
}

function withSupportedCaseEnding(word, candidate, hasContext, followsPreposition, lexicalFeatures) {
    const end = endingPosition(candidate);
    if (!candidate.marks[end].some(mark => vowelMark.test(mark)) ||
        word.marks[end].some(mark => vowelMark.test(mark))) return candidate;

    const { analysis, genitive } = lexicalFeatures(candidate.pointed);
    const { analyses, hasArticle } = analysis;
    const nominal = (hasArticle === true || analyses.length > 0 && analyses.every(isInflectingNominal)) &&
        analyses.every(reading => !reading.pronoun);
    if (!nominal) return candidate;
    const boundPreposition = analyses.length > 0 && analyses.every(reading =>
        reading.prefixSegments.some(segment => segment.kind === "preposition" && segment.confirmed));
    const requiresGenitive = followsPreposition || boundPreposition;
    if (requiresGenitive ? genitive : hasContext) return candidate;

    const marks = [...candidate.marks];
    marks[end] = marks[end].filter(mark => !vowelMark.test(mark));
    return tashkeelWord(spellingWithMarks(candidate.bare, marks));
}

function withConfidentMarks(word, reading, candidates, context) {
    const total = candidates.reduce((sum, candidate) => sum + candidate.observations, 0);
    const ending = endingPosition(reading);
    const markConfidence = new Map();
    const confidenceFor = (position, mark) => {
        let support = 0, contextualSupport = 0;
        for (const [index, candidate] of candidates.entries()) {
            if (!candidate.word.marks[position].includes(mark)) continue;
            support += candidate.observations;
            contextualSupport += context?.observations[index] ?? 0;
        }
        return Math.max(confidenceFromSupport(support, total), context
            ? confidenceFromSupport(contextualSupport, context.observedTotal) : 0);
    };
    const marks = reading.marks.map((attached, position) => {
        const confidences = new Map(attached.map(mark => [mark, confidenceFor(position, mark)]));
        if (confidences.size) markConfidence.set(position, confidences);
        return attached.filter(mark => {
            if (word.marks[position].includes(mark)) return true;
            const threshold = position === ending && vowelMark.test(mark)
                ? endingConfidenceThreshold : markConfidenceThreshold;
            return confidences.get(mark) >= threshold;
        });
    });
    const result = tashkeelWord(spellingWithMarks(word.bare, marks));
    if (result) result.markConfidence = markConfidence;
    return result;
}

function agreedReading(word, candidates, followsPreposition, lexicalFeatures) {
    const genitiveReadings = followsPreposition ? candidates.filter(candidate =>
        lexicalFeatures(candidate.word.pointed).genitive) : [];
    const compatible = genitiveReadings.length ? genitiveReadings : candidates;
    const marks = compatible[0].word.marks.map((attached, index) =>
        attached.filter(mark => compatible.every(candidate => candidate.word.marks[index].includes(mark))));
    const reading = tashkeelWord(spellingWithMarks(word.bare, marks));
    const supported = withSupportedCaseEnding(word, reading, false, followsPreposition, lexicalFeatures);
    return withConfidentMarks(word, supported, compatible, null);
}

function findReading(word, neighbors, lexicalFeatures, evidence) {
    const followsPreposition = prepositionSpelling(neighbors.previous, lexicalFeatures);
    const readings = [];
    for (const [pointed, count, contexts, observations] of model[word.bare] ?? []) {
        const candidate = tashkeelWord(pointed);
        if (candidate?.bare === word.bare && word.marks.every((marks, index) =>
            marks.every(mark => candidate.marks[index].includes(mark))) &&
            !(followsPreposition && lexicalFeatures(pointed).pos === "verb")) {
            readings.push({ word: candidate, count, contexts,
                observations: observations ?? Math.ceil(count / legacyMaximumSourceWeight) });
        }
    }
    if (!readings.length) {
        return stemReadings && restoreCliticVowels(word, lexicalFeatures(word.pointed).analysis, stemReadings);
    }
    const verbs = evidence?.verb?.anchored ? evidence.verb.shapes : undefined;
    const candidates = syntaxVerbReadings(readings, verbs, lexicalFeatures) ??
        syntaxNominalReadings(readings, evidence?.nominal, lexicalFeatures) ?? readings;
    const context = candidates.length > 1 ? contextEvidence(candidates, neighbors, lexicalFeatures) : null;
    if (!context) {
        return agreedReading(word, candidates, followsPreposition, lexicalFeatures);
    }
    const ranked = candidates.map((candidate, index) => {
        const { attested, genitive } = lexicalFeatures(candidate.word.pointed);
        let score = Math.log1p(candidate.count) / 3 + context.scores[index];
        if (attested) score += 0.1;
        if (followsPreposition && genitive) score += 0.5;
        return { word: candidate.word, score };
    }).sort((left, right) => right.score - left.score);

    if (ranked[0].score - ranked[1].score < 0.35) {
        return agreedReading(word, candidates, followsPreposition, lexicalFeatures);
    }
    const supported = withSupportedCaseEnding(word, ranked[0].word, true, followsPreposition, lexicalFeatures);
    return withConfidentMarks(word, supported, candidates, context);
}

function readingProvenance(original, unconditional, statistical, final, syntaxEnding) {
    const result = new Map();
    for (const [position, marks] of final.marks.entries()) {
        const sources = new Map();
        for (const mark of marks) {
            if (original.marks[position].includes(mark)) {
                sources.set(mark, { source: "original", confidence: 1 });
            } else if (unconditional?.marks[position]?.includes(mark) ||
                syntaxEnding?.letter === position && syntaxEnding.mark === mark) {
                sources.set(mark, { source: "unconditional", confidence: 1 });
            } else if (statistical?.marks[position]?.includes(mark)) {
                sources.set(mark, {
                    source: "statistical",
                    confidence: statistical.markConfidence?.get(position)?.get(mark) ?? null
                });
            } else {
                sources.set(mark, { source: "unconditional", confidence: 1 });
            }
        }
        if (sources.size) result.set(position, sources);
    }
    return result;
}

export function findTashkeelReadings(parts, { useStatistics = true } = {}) {
    const readings = new Map();
    const provenance = new Map();
    const lexicalFeatures = cacheLexicalFeatures();
    if (!useStatistics) {
        for (const [index, ending] of findSyntaxEndings(parts, lexicalFeatures)) {
            const word = tashkeelWord(parts[index].src);
            if (word) {
                const restored = addCertainSyntaxEnding(word, ending);
                readings.set(index, restored);
                provenance.set(index, readingProvenance(word, word, null, restored, ending));
            }
        }
        Object.defineProperty(readings, "provenance", { value: provenance });
        return readings;
    }
    const syntaxForPassage = cachePassageSyntaxEvidence(parts, lexicalFeatures);
    for (const passage of arabicPassages(parts)) {
        const syntax = syntaxForPassage(passage, { checkVerbs: true });
        let previous, beforePrevious;
        for (const [position, { index, word }] of passage.entries()) {
            const neighbors = {
                previous, beforePrevious,
                next: passage[position + 1]?.word,
                afterNext: passage[position + 2]?.word
            };
            const evidence = syntax?.get(index);
            const reading = findReading(word, neighbors, lexicalFeatures, evidence);
            const restored = addCertainSyntaxEnding(word, evidence?.ending, reading ?? word);
            if (restored.pointed !== word.pointed) {
                const unconditional = tashkeelWord(parts[index].sourceVocalization?.text ?? word.pointed) ?? word;
                readings.set(index, restored);
                provenance.set(index, readingProvenance(word, unconditional, reading, restored, evidence?.ending));
            }
            beforePrevious = previous;
            previous = reading ?? word;
        }
    }
    Object.defineProperty(readings, "provenance", { value: provenance });
    return readings;
}

export function applyTashkeelReading(parsedWord, reading, {
    source = "statistical",
    provenance, rule = "applyTashkeelReading"
} = {}) {
    if (!reading) return false;
    const letters = [...parsedWord].filter(character => arabicBaseLetter.test(String(character)));
    if (letters.map(String).join("") !== reading.bare) return false;

    const pending = [];
    for (const [index, letter] of letters.entries()) {
        const attrs = letter.attributes;
        const existing = attrs.modifiers.map(({ character }) => character);
        const vowels = reading.marks[index].filter(mark => vowelMark.test(mark));
        if (vowels.length && existing.some(mark => vowelMark.test(mark) && !vowels.includes(mark))) return false;
        for (const mark of reading.marks[index]) {
            // Dagger alif already supplies the long /a:/ on this letter.
            // Do not add a second, redundant fatha from statistical pointing.
            if (mark === "\u064e" && attrs.hasDaggerAlif) continue;
            if (!existing.includes(mark)) {
                if (mark === "\u0651" && letters[otherAllahLam(reading.bare, index)]?.attributes.shadda) continue;
                const detail = provenance?.get(index)?.get(mark);
                pending.push([attrs, mark, detail?.source ?? source, detail?.confidence ?? null]);
            }
        }
    }
    for (const [attrs, mark, markSource, confidence] of pending) {
        attrs.addRecoveredModifier(mark, markSource, confidence ?? (markSource === "unconditional" ? 1 : null), rule);
    }
    return pending.length > 0;
}
