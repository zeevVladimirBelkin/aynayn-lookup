/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the  &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { cacheLexicalFeatures, tashkeelWord, vowelMark } from "../model.js";
import { model } from "../model-data.js";
import { spellingWithMarks } from "../clitics.js";
import { contextEvidence, endingPosition } from "../restore.js";
import { balancedMarkConfidenceThreshold, confidenceFromSupport, endingConfidenceThreshold } from "../confidence.js";

function optionalSukun(mark, letter) {
    return mark === "\u0652" && letter !== "و" && letter !== "ي";
}

function compatibleReadings(word, fixedMarks) {
    const candidates = [];
    for (const [pointed, , contexts, observations] of model[word.bare] ?? []) {
        const reading = tashkeelWord(pointed);
        if (reading?.bare !== word.bare || !fixedMarks.every((marks, position) =>
            marks.every(mark => optionalSukun(mark, word.bare[position]) || reading.marks[position].includes(mark)))) continue;
        candidates.push({ word: reading, contexts, observations });
    }
    return candidates;
}

function mergeProposedMarks(word, proposed, fixedMarks, candidates, context) {
    const observations = context?.observations ?? candidates?.map(candidate => candidate.observations);
    const total = context?.observedTotal ?? observations?.reduce((sum, count) => sum + count, 0);
    const ending = endingPosition({ bare: word.bare, marks: proposed });
    let added = false;
    const marks = fixedMarks.map((fixed, position) => {
        const fixedVowel = fixed.some(mark => vowelMark.test(mark));
        const accepted = proposed[position].filter(mark => {
            const vowel = vowelMark.test(mark);
            if (fixed.includes(mark) || (fixedVowel && vowel) || optionalSukun(mark, word.bare[position])) return false;
            if (!candidates) return true;
            const support = candidates.reduce((sum, candidate, index) =>
                sum + (candidate.word.marks[position].includes(mark) ? observations[index] : 0), 0);
            const threshold = position === ending && vowel ? endingConfidenceThreshold : balancedMarkConfidenceThreshold;
            return confidenceFromSupport(support, total) >= threshold;
        });
        added ||= accepted.length > 0;
        return [...fixed, ...accepted];
    });
    return added ? tashkeelWord(spellingWithMarks(word.bare, marks)) : null;
}

export function filterRawiReadings(passages, parts, predictions, requireConfirmation = true) {
    const readings = new Map();
    const lexicalFeatures = requireConfirmation ? cacheLexicalFeatures() : null;
    for (const [passageIndex, passage] of passages.entries()) {
        const fixed = passage.map(({ index, word }) => {
            const firstStage = tashkeelWord(parts[index].sourceVocalization?.text ?? word.pointed);
            return firstStage?.bare === word.bare ? firstStage : word;
        });
        for (const [position, { index, word }] of passage.entries()) {
            const proposed = predictions[passageIndex]?.[position];
            if (proposed?.length !== word.bare.length) continue;
            const candidates = requireConfirmation ? compatibleReadings(word, fixed[position].marks) : null;
            if (candidates?.length === 0) continue;
            const context = candidates?.length > 1 ? contextEvidence(candidates, {
                previous: fixed[position - 1], beforePrevious: fixed[position - 2],
                next: passage[position + 1]?.word, afterNext: passage[position + 2]?.word
            }, lexicalFeatures, balancedMarkConfidenceThreshold) : null;
            const reading = mergeProposedMarks(word, proposed, fixed[position].marks, candidates, context);
            if (reading) readings.set(index, reading);
        }
    }
    return readings;
}
