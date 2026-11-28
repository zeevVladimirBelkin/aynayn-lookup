/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { analyzeArabicWord } from "../arabic-morphology.js";

export const arabicBaseLetter = /^[ء-غف-يٱ]$/u;
export const vowelMark = /^[\u064B-\u0650\u0652]$/u;
const arabicWord = /^(?:[ء-غف-يٱ][\u064B-\u0652\u0670]*)+$/u;
const letterWithMarks = /([ء-غف-يٱ])([\u064B-\u0652\u0670]*)/gu;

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

function* arabicPassages(parts) {
    let passage = [];
    for (const [index, part] of parts.entries()) {
        const word = part.isword ? tashkeelWord(part.src) : null;
        if (word) {
            passage.push({ index, word });
        } else if (passage.length && (part.isword || /[\S\r\n]/u.test(part.src))) {
            yield passage;
            passage = [];
        }
    }
    if (passage.length) yield passage;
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
        const attested = analyses.filter(reading => reading.evidence.includes("lexicon"));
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
