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
import { arabicPassages, cacheLexicalFeatures, otherAllahLam, prepositionSpelling, tashkeelWord, vowelMark } from "../model.js";
import { model, stemReadings } from "../model-data.js";
import { isInflectingNominal, restoreCliticVowels, spellingWithMarks } from "../clitics.js";
import { contextEvidence, endingPosition } from "../restore.js";
import { addCertainSyntaxEnding, cachePassageSyntaxEvidence, startsCompoundOrdinal, syntaxNominalReadings,
    syntaxVerbReadings } from "../syntax-evidence.js";
import {
    balancedMarkConfidenceThreshold, balancedVerbMarkConfidenceThreshold,
    confidenceFromSupport, endingConfidenceThreshold
} from "../confidence.js";

const fatha = "\u064e", damma = "\u064f", kasra = "\u0650", sukun = "\u0652";
const demonstrativeMarks = {
    ذلك: [[fatha, "\u0670"], [kasra], [fatha, kasra, sukun]],
    تلك: [[kasra], [sukun], [fatha, kasra, sukun]]
};
function optionalSukun(mark, letter) {
    return mark === sukun && letter !== "و" && letter !== "ي";
}

function followsGoverningPreposition(previous, lexicalFeatures) {
    return prepositionSpelling(previous, lexicalFeatures) &&
        lexicalFeatures(previous.pointed).analysis.analyses.every(reading => !reading.pronoun);
}

function verbOnlyEnding(word, lexicalFeatures) {
    const end = endingPosition(word);
    if (!word.marks[end].some(mark => vowelMark.test(mark))) return -1;
    // These demonstratives carry lexical marks that also fit productive verb templates.
    const demonstrative = demonstrativeMarks[word.bare];
    if (demonstrative && matchesPattern(demonstrative, word.marks)) return -1;
    return lexicalFeatures(word.pointed).pos === "verb" ? end : -1;
}

function compatibleReadings(word, fixedMarks, followsPreposition, lexicalFeatures) {
    const candidates = [];
    for (const [pointed, , contexts, observations] of model[word.bare] ?? []) {
        const reading = tashkeelWord(pointed);
        if (reading?.bare !== word.bare || !fixedMarks.every((marks, position) =>
            marks.every(mark => optionalSukun(mark, word.bare[position]) || reading.marks[position].includes(mark)))) continue;
        candidates.push({ word: reading, contexts, observations });
    }
    if (!followsPreposition) return candidates;
    const permitted = candidates.filter(candidate => verbOnlyEnding(candidate.word, lexicalFeatures) < 0);
    return permitted.length ? permitted : candidates;
}

function afterPreposition(reading, fixedWord, lexicalFeatures) {
    const end = verbOnlyEnding(reading, lexicalFeatures);
    if (end < 0) return reading;
    if (fixedWord.marks[end].some(mark => vowelMark.test(mark))) return null;

    // Shared internal marks can still be appropriate for a nominal reading.
    const marks = reading.marks.slice();
    marks[end] = marks[end].filter(mark => !vowelMark.test(mark));
    const partial = tashkeelWord(spellingWithMarks(reading.bare, marks));
    return partial?.pointed !== fixedWord.pointed ? partial : null;
}

function confirmNominalEnding(reading, fixedWord, proposedEnding, followsPreposition, next, lexicalFeatures) {
    const current = reading ?? fixedWord;
    if (!proposedEnding?.includes(kasra) || /[اآويى]$/u.test(current.bare) ||
        current.marks.at(-1).some(mark => vowelMark.test(mark))) return reading;

    const { analyses } = lexicalFeatures(fixedWord.pointed).analysis;
    if (!analyses.length || !analyses.every(candidate => isInflectingNominal(candidate) &&
        candidate.article && !candidate.pronoun && !candidate.suffix &&
        ((followsPreposition && candidate.prefix === "ال") ||
            candidate.prefixSegments?.some(segment => segment.kind === "preposition" && segment.confirmed)))) return reading;

    if (startsCompoundOrdinal(current, next, analyses)) return reading;

    const marks = current.marks.slice();
    marks[marks.length - 1] = [...marks.at(-1), kasra];
    const genitive = tashkeelWord(spellingWithMarks(current.bare, marks));
    return genitive && lexicalFeatures(genitive.pointed).genitive ? genitive : reading;
}

function governedVerbEnding(previous) {
    if (!previous) return undefined;
    if (/^لَ?نْ?$/u.test(previous.pointed)) return fatha;
    if (previous.pointed === "سَوْفَ") return damma;
    if (previous.pointed === "لَمْ") return sukun;
}

function matchesPattern(pattern, marks) {
    return marks.every((attached, position) => attached.every(mark => pattern[position].includes(mark)));
}

function confirmVerbPatterns(word, previous, lexicalFeatures) {
    const governedEnding = governedVerbEnding(previous);
    const futurePrefix = !governedEnding && /^س[أنيت]/u.test(word.bare);
    const ending = governedEnding || (futurePrefix && damma);
    if (!ending) return null;

    const offset = futurePrefix ? 1 : 0;
    const prefix = word.bare.slice(0, offset + 1);
    if (!/[أنيت]$/u.test(prefix)) return null;
    const { analyses } = lexicalFeatures(word.pointed).analysis;
    if (futurePrefix && analyses.some(reading =>
        !reading.prefixSegments?.some(segment => segment.kind === "future" && segment.index === 0))) return null;
    const forms = analyses.filter(reading => reading.grammar.aspect === "imperfect");
    if (!forms.length || forms.some(reading => reading.prefix !== prefix || reading.suffix || reading.pronoun ||
        reading.root?.length !== 3 || /[اآويىءأإؤئة]/u.test(reading.root))) return null;

    // Read the templates with the source marks before consulting Rawi.
    const patterns = [];
    for (const { pattern } of forms) {
        const marks = tashkeelWord(pattern)?.marks;
        if (!marks || marks.length + offset !== word.bare.length) return null;
        if (futurePrefix) marks.unshift([fatha]);
        marks.at(-1).push(ending);
        if (matchesPattern(marks, word.marks)) patterns.push(marks);
    }
    return patterns.length ? { patterns, ending, futurePrefix } : null;
}

function mergeProposedMarks(word, proposed, fixedMarks, candidates, context, verb, syntaxChecks, checkedVerb) {
    const observations = context?.observations ?? candidates?.map(candidate => candidate.observations);
    const total = context?.observedTotal ?? observations?.reduce((sum, count) => sum + count, 0);
    const ending = endingPosition({ bare: word.bare, marks: proposed });
    const additions = fixedMarks.map((fixed, position) => {
        const fixedVowel = fixed.some(mark => vowelMark.test(mark));
        const otherLamHasShadda = fixedMarks[otherAllahLam(word.bare, position)]?.includes("\u0651");
        return proposed[position].filter(mark => !fixed.includes(mark) &&
            !(mark === "\u0651" && otherLamHasShadda) &&
            !(fixedVowel && vowelMark.test(mark)) && !optionalSukun(mark, word.bare[position]));
    });
    const matchesVerb = verb?.patterns.some(pattern => matchesPattern(pattern, additions));
    const matchesInternalMarks = ({ word: candidate }) => additions.every((marks, position) => marks.every(mark =>
        position === ending && vowelMark.test(mark) || candidate.marks[position].includes(mark)));
    const matchesSyntax = !checkedVerb || candidates.some(matchesInternalMarks);
    const markConfidence = new Map();
    let corroboratingForms;
    let added = false;
    const marks = fixedMarks.map((fixed, position) => {
        const accepted = additions[position].filter(mark => {
            const vowel = vowelMark.test(mark);
            if (!candidates) return true;
            const agrees = verb?.patterns.every(pattern => pattern[position].includes(mark));
            if (agrees && ((position === word.bare.length - 1 && mark === verb.ending) ||
                (verb.futurePrefix && position === 0 && mark === fatha))) return true;
            if (verb && !matchesVerb && !agrees) return false;
            if (!matchesSyntax && !candidates.every(candidate => candidate.word.marks[position].includes(mark))) {
                return false;
            }
            const support = candidates.reduce((sum, candidate, index) =>
                sum + (candidate.word.marks[position].includes(mark) ? observations[index] : 0), 0);
            const confidence = confidenceFromSupport(support, total);
            if (Number.isFinite(confidence)) {
                if (!markConfidence.has(position)) markConfidence.set(position, new Map());
                markConfidence.get(position).set(mark, confidence);
            }
            if (position === ending && vowel) {
                return confidence >= endingConfidenceThreshold || position === word.bare.length - 1 &&
                    confidence >= balancedMarkConfidenceThreshold && syntaxChecks.ending(position, mark);
            }
            const threshold = matchesVerb && agrees
                ? balancedVerbMarkConfidenceThreshold : balancedMarkConfidenceThreshold;
            if (confidence >= threshold) return true;
            if (verb || confidence < balancedVerbMarkConfidenceThreshold) return false;
            if (!corroboratingForms) {
                const forms = syntaxChecks.verb();
                corroboratingForms = forms?.some(matchesInternalMarks) ? forms : [];
            }
            return corroboratingForms.length > 0 &&
                corroboratingForms.every(candidate => candidate.word.marks[position].includes(mark));
        });
        added ||= accepted.length > 0;
        return [...fixed, ...accepted];
    });
    if (!added) return null;
    const reading = tashkeelWord(spellingWithMarks(word.bare, marks));
    if (reading) reading.markConfidence = markConfidence;
    return reading;
}

function confirmUnlistedStem(word, proposed, lexicalFeatures) {
    if (!stemReadings || model[word.bare]?.length || !/^(?:[وف])?(?:[بك]?ال|لل)/u.test(word.bare)) return null;
    if (word.marks.some((fixed, position) => fixed.some(mark => vowelMark.test(mark) &&
        proposed[position].some(value => vowelMark.test(value) && value !== mark &&
            !optionalSukun(value, word.bare[position]))))) return null;
    const analysis = lexicalFeatures(word.pointed).analysis;
    if (analysis.hasArticle !== true) return null;
    const reading = restoreCliticVowels(word, analysis, stemReadings, endingConfidenceThreshold);
    if (!reading) return null;
    let added = false;
    const marks = word.marks.map((fixed, position) => {
        if (position === word.bare.length - 1) return fixed;
        const additions = reading.marks[position].filter(mark => !fixed.includes(mark) &&
            proposed[position].includes(mark) && !optionalSukun(mark, word.bare[position]));
        added ||= additions.length > 0;
        return [...fixed, ...additions];
    });
    return added ? tashkeelWord(spellingWithMarks(word.bare, marks)) : null;
}

function readingProvenance(original, unconditional, final, requireConfirmation, markConfidence) {
    const result = new Map();
    for (const [position, marks] of final.marks.entries()) {
        const sources = new Map();
        for (const mark of marks) {
            if (original.marks[position].includes(mark)) {
                sources.set(mark, { source: "original", confidence: 1 });
            } else if (unconditional?.marks[position]?.includes(mark)) {
                sources.set(mark, { source: "unconditional", confidence: 1 });
            } else {
                // Any addition outside the fixed stage depends on a Rawi proposal,
                // including a nominal ending accepted by the grammatical check.
                sources.set(mark, {
                    source: requireConfirmation ? "rawi_confirmed" : "rawi_unfiltered",
                    confidence: markConfidence?.get(position)?.get(mark) ?? null
                });
            }
        }
        if (sources.size) result.set(position, sources);
    }
    return result;
}

// With no proposals, only the fixed first-stage reading and certain syntax
// endings participate. Ordinary word recovery supplies the remaining fixed marks.
export function findUnconditionalReadings(parts) {
    return filterRawiReadings([...arabicPassages(parts)], parts, [], true);
}

export function filterRawiReadings(passages, parts, predictions, requireConfirmation = true) {
    const readings = new Map();
    const provenance = new Map();
    const lexicalFeatures = cacheLexicalFeatures();
    const syntaxForPassage = cachePassageSyntaxEvidence(parts, lexicalFeatures);
    for (const [passageIndex, passage] of passages.entries()) {
        let syntax = syntaxForPassage(passage, { checkVerbs: requireConfirmation });
        const fixed = passage.map(({ index, word }) => {
            const firstStage = tashkeelWord(parts[index].sourceVocalization?.text ?? word.pointed);
            return firstStage?.bare === word.bare ? firstStage : word;
        });
        for (const [position, { index, word }] of passage.entries()) {
            const evidence = syntax?.get(index);
            const fixedWord = addCertainSyntaxEnding(fixed[position], evidence?.ending);
            if (fixedWord !== fixed[position]) {
                readings.set(index, fixedWord);
                provenance.set(index, readingProvenance(word, fixedWord, fixedWord, requireConfirmation));
            }
            const proposed = predictions[passageIndex]?.[position];
            if (proposed?.length !== word.bare.length) continue;
            const previous = fixed[position - 1];
            const next = passage[position + 1]?.word;
            const followsPreposition = requireConfirmation && followsGoverningPreposition(previous, lexicalFeatures);
            const corpusReadings = requireConfirmation
                ? compatibleReadings(word, fixed[position].marks, followsPreposition, lexicalFeatures) : null;
            const compatible = syntaxVerbReadings(corpusReadings,
                evidence?.verb?.anchored ? evidence.verb.shapes : undefined, lexicalFeatures);
            const candidates = compatible ?? syntaxNominalReadings(corpusReadings, evidence?.nominal, lexicalFeatures) ??
                corpusReadings;
            const verb = requireConfirmation && !followsPreposition
                ? confirmVerbPatterns(fixedWord, previous, lexicalFeatures) : null;
            const context = candidates?.length > 1 ? contextEvidence(candidates, {
                previous, beforePrevious: fixed[position - 2],
                next, afterNext: passage[position + 2]?.word
            }, lexicalFeatures, balancedMarkConfidenceThreshold) : null;
            const syntaxForWord = () => {
                // Run the chart on demand when the corpus score is close to a threshold.
                syntax ??= syntaxForPassage(passage, {
                    checkProposal: true, checkVerbs: true
                }) ?? new Map();
                return syntax.get(index);
            };
            const syntaxChecks = {
                ending(position, mark) {
                    const ending = syntaxForWord()?.ending;
                    return ending?.letter === position && ending.mark === mark;
                },
                verb() {
                    if (!candidates.some(({ word }) => lexicalFeatures(word.pointed).analysis.analyses.some(reading =>
                        reading.grammar.pos === "verb"))) return null;
                    return syntaxVerbReadings(candidates, syntaxForWord()?.verb?.shapes, lexicalFeatures);
                }
            };
            const reading = candidates?.length === 0 && !verb
                ? confirmUnlistedStem(fixedWord, proposed, lexicalFeatures) :
                    mergeProposedMarks(word, proposed, fixedWord.marks, candidates, context, verb, syntaxChecks,
                    compatible !== null);
            const accepted = reading && followsPreposition
                ? afterPreposition(reading, fixedWord, lexicalFeatures) : reading;
            const confirmed = requireConfirmation
                ? confirmNominalEnding(accepted, fixedWord, proposed.at(-1), followsPreposition, next, lexicalFeatures)
                : accepted;
            if (confirmed) {
                readings.set(index, confirmed);
                provenance.set(index, readingProvenance(word, fixedWord, confirmed, requireConfirmation,
                    reading?.markConfidence));
            }
        }
    }
    Object.defineProperty(readings, "provenance", { value: provenance });
    return readings;
}
