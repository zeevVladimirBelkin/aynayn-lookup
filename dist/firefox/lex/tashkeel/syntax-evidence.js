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
import { analysisWord } from "../morphosyntax-input.js";
import { isInflectingNominal, spellingWithMarks } from "./clitics.js";
import { arabicPassages, cacheLexicalFeatures, prepositionSpelling, tashkeelWord, vowelMark } from "./model.js";
import { model } from "./model-data.js";

const fatha = "\u064e", damma = "\u064f", kasra = "\u0650", shadda = "\u0651", sukun = "\u0652";
const caseMarks = { nominative: damma, genitive: kasra, accusative: fatha };
const shortCaseMarks = new Set(Object.values(caseMarks));
const ordinalStems = new Set([
    "حادي", "ثاني", "ثالث", "رابع", "خامس", "سادس", "سابع", "ثامن", "تاسع",
    "حادية", "ثانية", "ثالثة", "رابعة", "خامسة", "سادسة", "سابعة", "ثامنة", "تاسعة"
]);
const article = /^(?:ال|ٱل)/u;
const articleWithPrefix = /^(?:[وف])?(?:[بك]?(?:ال|ٱل)|لل)/u;
const markedBoundPreposition = /^(?:[وف]\p{M}*)?(?:[بل]\u0650|ك\u064e)/u;
const personalSubject = /^(?:[وف])?(?:أنا|نحن|أنت(?:ما|م|ن)?|هو|هي|هما|هم|هن)$/u;
const possessiveSuffix = /(?:ه(?:ا|م|ما|ن)?|نا|ك(?:م|ما|ن)?)$/u;
const writtenEndingOnly = /[اآويىٱ]$/u;
const nominalPositions = new Set(["noun", "nominal", "adjective", "participle"]);
const temporalConstructions = /^(?:يوم|صباح|مساء|ليلة) (?:السبت|الأحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|أمس|اليوم|الغد)$/u;
const markedCopula = /^(?:كَانَ(?:تْ|وا)?|لَيْسَ(?:تْ)?)$/u;

export function startsCompoundOrdinal(word, next, analyses) {
    const tail = word.bare.endsWith("ة") ? "عشرة" : "عشر";
    return next?.bare === tail && analyses.some(reading => ordinalStems.has(word.bare.slice(reading.prefix.length)));
}

function attestedCaseEnding(word, mark) {
    if (word.bare.endsWith("ات")) return null;
    const endings = new Set();
    for (const [pointed] of model[word.bare] ?? []) {
        const reading = tashkeelWord(pointed);
        const ending = reading?.marks.at(-1).find(value => vowelMark.test(value));
        if (reading?.bare !== word.bare || !shortCaseMarks.has(ending)) continue;
        if (word.marks.every((marks, index) => marks.every(value =>
            index === word.bare.length - 1 && vowelMark.test(value) ||
            value === sukun && !"وي".includes(word.bare[index]) || reading.marks[index].includes(value)))) {
            endings.add(ending);
        }
    }
    return endings.size > 1 && endings.has(mark) ? mark : null;
}

function caseEnding(word, next, expectedCase, lexicalFeatures, construct) {
    const mark = caseMarks[expectedCase];
    if (!mark || (!construct && !article.test(word.bare)) || writtenEndingOnly.test(word.bare)) return null;
    const { analyses, hasArticle } = lexicalFeatures(word.pointed).analysis;
    if (construct ? hasArticle === true : hasArticle !== true) return null;
    if (startsCompoundOrdinal(word, next, analyses)) return null;
    if (!analyses.length) return construct ? null : attestedCaseEnding(word, mark);

    let ending;
    for (const reading of analyses) {
        const { grammar, prefix, pronoun, suffix } = reading;
        const expectedPrefix = construct ? !prefix && !reading.article :
            reading.article && article.test(prefix) && prefix.length === 2;
        if (!expectedPrefix || pronoun ||
            !isInflectingNominal(reading) || !["", "ة", "ات"].includes(suffix) ||
            (grammar.cases?.length && !grammar.cases.includes(expectedCase))) return null;
        const realized = suffix === "ات" && expectedCase === "accusative" ? kasra : mark;
        if (ending && ending !== realized) return null;
        ending = realized;
    }
    return ending;
}

// Counted nouns need a supported realization as well as a syntactic case.
function countedNounEnding(word, expected, quantity, lexicalFeatures) {
    if (word.marks.at(-1).some(mark => vowelMark.test(mark))) return null;
    const accusative = expected === "accusative";
    if (!accusative && expected !== "genitive") return null;
    const alif = accusative && word.bare.endsWith("\u0627");
    if (!alif && writtenEndingOnly.test(word.bare)) return null;
    const letter = word.bare.length - (alif ? 2 : 1);
    if (letter < 0 || word.marks[letter].some(mark => vowelMark.test(mark))) return null;
    const stem = alif ? word.pointed.slice(0, word.pointed.lastIndexOf("\u0627")) : word.pointed;
    const { analyses } = lexicalFeatures(stem).analysis;
    const number = quantity === "small" ? "plural" : "singular";
    if (!analyses.length || !analyses.every(reading =>
        reading.grammar.pos === "noun" && isInflectingNominal(reading) &&
        reading.grammar.number === number && !reading.grammar.declension &&
        !reading.prefix && !reading.article && !reading.pronoun &&
        ["", "\u0629", "\u0627\u062a"].includes(reading.suffix))) return null;
    // Never change the source spelling or guess hamza exceptions.
    if (accusative && !alif && !word.bare.endsWith("\u0629")) return null;
    const mark = accusative ? "\u064b" : "\u064d";
    const attested = (model[word.bare] ?? []).some(([pointed]) => {
        const reading = tashkeelWord(pointed);
        return reading?.bare === word.bare && reading.marks[letter].includes(mark) &&
            word.marks.every((marks, i) => marks.every(value => reading.marks[i].includes(value)));
    });
    return attested ? { mark, letter } : null;
}

function writtenConstructHead(word, lexicalFeatures) {
    if (!shortCaseMarks.has(word.marks.at(-1).find(mark => vowelMark.test(mark)))) return false;
    const { analyses } = lexicalFeatures(word.pointed).analysis;
    return analyses.length > 0 && analyses.every(reading => !reading.prefix && !reading.pronoun &&
        !reading.article && isInflectingNominal(reading));
}

function predicateEnding(word, lexicalFeatures) {
    // Tāʾ marbūṭa takes accusative nunation without a spelling change.
    if (!word.bare.endsWith("ة") || article.test(word.bare) || !word.hasMarks) return null;
    const { analyses } = lexicalFeatures(word.pointed).analysis;
    return analyses.length && analyses.every(reading =>
        reading.grammar.pos === "participle" && reading.grammar.form > 1 &&
        isInflectingNominal(reading) && reading.grammar.number === "singular" &&
        !reading.grammar.declension && !reading.article && !reading.prefix && !reading.pronoun &&
        ["", "ة"].includes(reading.suffix)) ? "\u064b" : null;
}

function governingPreposition(word, lexicalFeatures) {
    return prepositionSpelling(word, lexicalFeatures) &&
        lexicalFeatures(word.pointed).analysis.analyses.every(reading => !reading.pronoun);
}

function establishedRelator(word) {
    return word?.bare === "مع" || word?.marks.at(-1).includes(fatha);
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

function treeEvidence(tree, slots, byEnd, lexicalFeatures, limited, checkVerbs, checkConstructs) {
    const evidence = new Map();
    function asSlot(node) {
        let slot = byEnd.get(node.end);
        let suffix;
        if (!slot) {
            const suffixNode = node.dependents.find(edge => (edge.role === "possessor" || edge.role === "object") &&
                edge.node.partOfSpeech === "pronoun" && edge.node.start === node.end)?.node;
            if (!suffixNode) return undefined;
            slot = byEnd.get(suffixNode.end);
            suffix = tashkeelWord(suffixNode.text);
            if (!suffix) return undefined;
        }
        if (!slot?.word || node.start < slot.start) return undefined;
        const letter = slot.word.bare.length - (suffix?.bare.length ?? 0) - 1;
        if (node.start === slot.start && !suffix) return { slot, word: slot.word, letter };
        let offset = slot.start;
        let boundPreposition = false;
        for (const { role, node: prefix } of node.dependents) {
            if (prefix.start !== offset || prefix.end > node.start) continue;
            const word = tashkeelWord(prefix.text);
            if (!word) continue;
            if (role === "preposition" && /^(?:[بل]ِ|كَ)$/u.test(word.pointed)) {
                boundPreposition = true;
            } else if (role !== "coordinator" || !/^[وف]َ?$/u.test(word.pointed)) {
                continue;
            }
            offset = prefix.end;
        }
        const word = offset === node.start && tashkeelWord(node.text);
        return word ? { slot, word, letter, boundPreposition, suffix: suffix?.bare } : undefined;
    }
    function adjacentGovernor(node, role, position) {
        return node?.dependents.filter(edge => edge.role === role)
            .map(edge => asSlot(edge.node)).find(item => item?.slot.position === position - 1)?.word;
    }
    function prepositionFor(node, position) {
        const demonstrative = adjacentGovernor(node, "demonstrative", position);
        const complement = demonstrative ? position - 1 : position;
        return node.dependents.some(({ role, node: prep }) => {
            if (role !== "preposition") return false;
            const item = asSlot(prep);
            const word = item?.slot.position === complement - 1 ? item.word : adjacentGovernor(prep, "fixed", complement);
            return governingPreposition(word, lexicalFeatures);
        });
    }
    function hasWrittenCase(node, expected) {
        const target = node && asSlot(node);
        if (!target || node.features?.expectedCase !== expected) return false;
        const { word, slot } = target;
        const ending = caseEnding(word, slots[slot.position + 1]?.word, expected, lexicalFeatures,
            node.features?.state === "construct");
        return Boolean(ending && word.marks.at(-1).includes(ending));
    }
    function verbConstraint(node, position) {
        const { root, aspect, voice, form, person, number = node.features?.expectedNumber,
            gender = node.features?.expectedGender, expectedMood, writtenVoice } = node.features ?? {};
        if (!aspect || !person) return undefined;
        const subject = node.dependents.find(edge => edge.role === "subject")?.node;
        const object = node.dependents.find(edge => edge.role === "object")?.node;
        const completeShape = { root, aspect, voice, form, person, number, gender, mood: expectedMood };
        if (root && form && voice && hasWrittenCase(subject, "nominative") && hasWrittenCase(object, "accusative")) {
            return { shape: completeShape, anchored: true };
        }
        const negation = adjacentGovernor(node, "negation", position);
        const governedMood = expectedMood === "subjunctive" &&
            (isMarkedSubjunctive(adjacentGovernor(node, "marker", position)) || negation?.bare === "لن") ||
            expectedMood === "jussive" && negation?.bare === "لم" && negation.marks[1].includes(sukun);
        const pronominalSubject = subject?.partOfSpeech === "pronoun" &&
            subject.features?.person && asSlot(subject);
        if (!governedMood && !pronominalSubject && !writtenVoice) {
            const definiteArguments = [subject, object].every(argument => argument?.features?.definite === true &&
                nominalPositions.has(argument.partOfSpeech) && asSlot(argument));
            return definiteArguments && root && form && voice ? { shape: completeShape, anchored: false } : undefined;
        }
        return {
            shape: {
                ...(pronominalSubject ? { person, number, gender } : {}),
                ...(governedMood ? { aspect, mood: expectedMood } : {}),
                ...(writtenVoice ? { voice: writtenVoice } : {})
            },
            anchored: true
        };
    }
    function visit(node, parent, role, head) {
        const item = asSlot(node);
        let facts;
        const numericSlot = byEnd.get(node.end);
        if (numericSlot?.number && node.start === numericSlot.start) {
            facts = { position: numericSlot.position, quantity: node.features?.quantity };
        }
        if (item) {
            const { slot, word, letter, boundPreposition, suffix } = item;
            const { position } = slot;
            const entry = {};
            const expected = nominalPositions.has(node.partOfSpeech) ? node.features?.expectedCase : undefined;
            const construct = node.features?.state === "construct";
            const written = word.marks.at(-1).find(mark => vowelMark.test(mark));
            let temporal = false, predicate = false;
            if (expected === "accusative" && !limited) {
                if (role === "oblique" && node.features?.temporalUnit === "day") {
                    const complement = node.dependents.find(edge => edge.role === "possessor");
                    const day = complement && asSlot(complement.node);
                    temporal = day?.slot.position === position + 1 &&
                        temporalConstructions.test(word.bare + " " + day.word.bare);
                }
                if (!suffix && !construct && markedCopula.test(slots[position - 2]?.word?.pointed ?? "")) {
                    const copula = node.dependents.find(edge => edge.role === "copula");
                    const subject = node.dependents.find(edge => edge.role === "subject")?.node;
                    predicate = Boolean(copula && asSlot(copula.node)?.slot.position === position - 2 &&
                        hasWrittenCase(subject, "nominative") && asSlot(subject)?.slot.position === position - 1);
                }
            }
            // A following word may be an unparsed construct complement.
            const counted = !limited && !suffix && !construct && position === slots.length - 1 && head?.quantity &&
                head.position === position - 1 && parent?.partOfSpeech === "numeral" &&
                (role === "possessor" && expected === "genitive" && head.quantity !== "tamyiz" ||
                    role === "counted-noun" && expected === "accusative" && head.quantity === "tamyiz")
                ? countedNounEnding(word, expected, head.quantity, lexicalFeatures) : null;
            // Do not trust a construct ending when an adjective intervenes before its possessor.
            const suspectConstruct = construct && node.dependents.some(a => a.role === "adjective" &&
                node.dependents.some(b => b.role === "possessor" && a.node.start > node.end && a.node.start < b.node.start));
            if (checkConstructs && slot.word?.bare.endsWith("ة")) {
                entry.state = construct ? (suspectConstruct ? "ambiguous" : "construct") : "absolute";
                // A fragment can establish a local construct with an adjacent genitive dependent.
                if (construct && !suspectConstruct) {
                    const possessor = node.dependents.find(edge => edge.role === "possessor" &&
                        edge.node.features?.expectedCase === "genitive");
                    const complement = possessor && asSlot(possessor.node);
                    if (complement?.slot.position === position + 1 && !complement.boundPreposition) {
                        const ending = !complement.suffix && !writtenEndingOnly.test(complement.word.bare) &&
                            complement.word.marks.at(-1).find(mark => vowelMark.test(mark));
                        if (ending === kasra || ending === "\u064d") entry.constructAnchor = "written";
                        else if ((!ending || ending === sukun) && article.test(complement.word.bare)) {
                            entry.constructAnchor = "article";
                        }
                    }
                }
            }
            const ending = suffix === "ي" || suspectConstruct ? null :
                caseEnding(word, slots[position + 1]?.word, expected, lexicalFeatures, construct) ||
                (predicate ? predicateEnding(word, lexicalFeatures) : null);
            const preposition = expected === "genitive" && (boundPreposition || prepositionFor(node, position));
            const marker = role === "subject" && expected === "accusative" &&
                isMarkedAccusativeParticle(adjacentGovernor(parent, "marker", position));
            const possessor = role === "possessor" && expected === "genitive" && head?.position === position - 1 &&
                (head.relator || !limited && head.construct);
            const agreement = expected && !limited && (role === "adjective" || role === "conjunct") && head?.case === expected;
            const certain = Boolean(preposition || marker || possessor || agreement || temporal || predicate);
            facts = {
                position,
                case: (preposition && (!written || written === kasra || written === "\u064d") ||
                    ending && (written ? written === ending : certain)) ? expected : undefined,
                construct: construct && (preposition || possessor || writtenConstructHead(word, lexicalFeatures)),
                relator: node.features?.governsCase === "genitive" && establishedRelator(word)
            };
            if (counted) {
                entry.ending = { ...counted, certain: true, numeric: true };
            } else if (ending) {
                if (!written && (certain || parent?.partOfSpeech === "verb" &&
                    (role === "subject" || role === "object"))) {
                    entry.ending = { mark: ending, letter, certain };
                }
            } else if (!written && node.partOfSpeech === "verb" && node.features?.expectedMood === "subjunctive" &&
                isMarkedSubjunctive(adjacentGovernor(node, "marker", position)) &&
                confirmsSubjunctive(word, lexicalFeatures)) {
                entry.ending = { mark: fatha, letter, certain: true };
            }
            if (checkVerbs && node.partOfSpeech === "verb") entry.verb = verbConstraint(node, position);
            if (checkVerbs && agreement && role === "adjective") {
                const { expectedGender, expectedNumber } = node.features;
                if (expectedGender || expectedNumber) entry.nominal = { gender: expectedGender, number: expectedNumber };
            }
            if (entry.ending || entry.verb || entry.nominal || entry.state) evidence.set(slot.index, entry);
        }
        for (const edge of node.dependents) visit(edge.node, node, edge.role, facts);
    }
    visit(tree);
    return evidence;
}

function canUseSyntax(passage, lexicalFeatures, allowCorpusConfirmation) {
    let precedingNominalWithCase = false;
    for (const [position, { word }] of passage.entries()) {
        if (!word) continue;
        const previous = passage[position - 1]?.word;
        const written = word.marks.at(-1).find(mark => vowelMark.test(mark));
        const nominal = articleWithPrefix.test(word.bare) && !writtenEndingOnly.test(word.bare);
        if (!written && (temporalConstructions.test(word.bare + " " + passage[position + 1]?.word?.bare) ||
            word.bare.endsWith("ة") && markedCopula.test(passage[position - 2]?.word?.pointed ?? ""))) return true;
        const hasSuffix = !nominal && possessiveSuffix.test(word.bare);
        const previousPreposition = (nominal && !written || hasSuffix) && governingPreposition(previous, lexicalFeatures);
        if (!written && (isMarkedSubjunctive(previous) || nominal &&
            (allowCorpusConfirmation || precedingNominalWithCase ||
                isMarkedAccusativeParticle(previous) || previousPreposition ||
                previous?.bare === "مع" || markedBoundPreposition.test(word.pointed) ||
                governingPreposition(passage[position - 2]?.word, lexicalFeatures)))) return true;
        if (previousPreposition && hasSuffix && lexicalFeatures(word.pointed).analysis.analyses.some(reading =>
            reading.pronoun && reading.pronoun !== "ي" && isInflectingNominal(reading) &&
            !word.marks[word.bare.length - reading.pronoun.length - 1]?.some(mark => vowelMark.test(mark)))) return true;
        precedingNominalWithCase ||= shortCaseMarks.has(written) && (nominal || writtenConstructHead(word, lexicalFeatures));
    }
    return false;
}

function mayHaveVerbEvidence({ word }) {
    return Boolean(word) && (personalSubject.test(word.bare) || word.bare === "لن" || isMarkedSubjunctive(word) ||
        word.bare === "لم" && word.marks[1].includes(sukun) ||
        articleWithPrefix.test(word.bare) && word.marks.at(-1).some(mark => shortCaseMarks.has(mark)));
}

export function passageSyntaxEvidence(passage, lexicalFeatures, { checkProposal = false, checkVerbs = false, checkConstructs = false } = {}) {
    if (passage.length < 2) return undefined;
    const hasEndingCue = canUseSyntax(passage, lexicalFeatures, false);
    const needVerbAnalysis = checkVerbs && (checkProposal || passage.some(mayHaveVerbEvidence));
    const needConstructAnalysis = checkConstructs && passage.some((slot, position) =>
        slot.word?.bare.endsWith("ة") && Boolean(passage[position + 1]?.word));
    const hasNumbers = passage.some(slot => slot.number);
    if (!hasNumbers && !hasEndingCue && !needVerbAnalysis && !needConstructAnalysis &&
        !(checkProposal && canUseSyntax(passage, lexicalFeatures, true))) {
        return undefined;
    }

    // Offsets refer only to source spellings, never to a model proposal.
    let offset = 0;
    const slots = passage.map((slot, position) => {
        const start = offset, end = start + (slot.word?.pointed ?? slot.number).length;
        offset = end + 1;
        return { ...slot, position, start, end };
    });
    const byEnd = new Map(slots.map(slot => [slot.end, slot]));
    const text = slots.map(({ word, number }) => word?.pointed ?? number).join(" ");
    const input = slots.map(slot => analysisWord(slot.word?.pointed ?? slot.number, slot.start));
    const evidence = new Map();
    for (const sentence of analyzeArabicSyntax(input, { text, analyzeWord: (word, tokens) => lexicalFeatures(word, tokens).analysis })) {
        const groups = sentence.trees.length ? [sentence] : sentence.fragments;
        for (const group of groups) {
            const { trees, limited = sentence.limited } = group;
            const complete = sentence.status === "complete" && !sentence.limited;
            // A fully parsed noun phrase is not necessarily a complete sentence.
            const wholeFragment = sentence.status === "partial" && sentence.fragments.length === 1 &&
                !sentence.unresolved.length && group.start === sentence.start && group.end === sentence.end;
            const possibilities = trees.map(tree => treeEvidence(tree, slots, byEnd, lexicalFeatures, limited,
                !limited && checkVerbs, checkConstructs));
            const indices = new Set(possibilities.flatMap(entries => [...entries.keys()]));
            for (const index of indices) {
                const first = possibilities[0].get(index) ?? {};
                const entry = {};
                const states = possibilities.map(entries => entries.get(index)?.state);
                const anchoredFragment = checkConstructs && sentence.status === "partial" &&
                    !sentence.limited && !limited && possibilities.every(entries => {
                        const anchor = entries.get(index)?.constructAnchor;
                        return anchor === "written" || wholeFragment && anchor === "article";
                    });
                if ((complete || anchoredFragment) && states.every(state => state === "construct")) entry.state = "construct";
                else if (complete && states.every(state => state === "absolute")) entry.state = "absolute";
                else if (states.some(state => state === "construct" || state === "ambiguous")) entry.state = "ambiguous";
                else if (states.some(state => state === "absolute")) entry.state = "unknown";
                if (first.ending && possibilities.every(entries => {
                    const ending = entries.get(index)?.ending;
                    return ending?.mark === first.ending.mark && ending.letter === first.ending.letter;
                })) {
                    // Candidate-driven analysis must not change the independent reading.
                    const certain = possibilities.every(entries => {
                        const ending = entries.get(index).ending;
                        return ending.certain && (hasEndingCue || ending.numeric);
                    });
                    if (certain || complete) entry.ending = { ...first.ending, certain };
                }
                if (first.verb) {
                    const constraints = possibilities.map(entries => entries.get(index)?.verb);
                    const anchored = constraints.every(item => item?.anchored);
                    if (anchored || complete && constraints.every(Boolean)) {
                        entry.verb = {
                            shapes: constraints.map(item => item.shape),
                            anchored
                        };
                    }
                }
                if (first.nominal) {
                    const shapes = possibilities.map(entries => entries.get(index)?.nominal);
                    if (shapes.every(Boolean)) entry.nominal = shapes;
                }
                if (entry.ending || entry.verb || entry.nominal || entry.state) evidence.set(index, entry);
            }
        }
    }
    // A number alone is not evidence for accepting a proposed mark. Preserve
    // the lazy proposal-driven retry when the initial chart yields no evidence.
    return hasNumbers && !hasEndingCue && !needVerbAnalysis && !checkProposal && !evidence.size ? undefined : evidence;
}

// Keep the original word-only passages for Rawi and corpus contexts, while
// sharing the wider syntax analysis across passages separated by numbers.
export function cachePassageSyntaxEvidence(parts, lexicalFeatures) {
    const byIndex = new Map();
    for (const passage of arabicPassages(parts, { includeNumbers: true })) {
        if (passage.some(slot => slot.number)) {
            for (const { index, word } of passage) if (word) byIndex.set(index, passage);
        }
    }
    const cache = new WeakMap();
    return function syntaxForPassage(passage, options = {}) {
        const extended = byIndex.get(passage[0]?.index) ?? passage;
        const key = Number(Boolean(options.checkProposal)) + 2 * Number(Boolean(options.checkVerbs)) +
            4 * Number(Boolean(options.checkConstructs));
        let results = cache.get(extended);
        if (!results) cache.set(extended, results = new Map());
        if (!results.has(key)) results.set(key, passageSyntaxEvidence(extended, lexicalFeatures, options));
        return results.get(key);
    };
}

export function findConstructStates(parts) {
    const lexicalFeatures = cacheLexicalFeatures();
    const states = new Map();
    for (const passage of arabicPassages(parts)) {
        const candidates = passage.filter((slot, position) =>
            slot.word?.bare.endsWith("ة") && Boolean(passage[position + 1]?.word));
        if (!candidates.length) continue;
        const evidence = passageSyntaxEvidence(passage, lexicalFeatures, { checkConstructs: true });
        for (const { index, word } of candidates) {
            const state = evidence?.get(index)?.state;
            // Failure to parse the context must not erase an explicit indefinite
            // ending confirmed by morphology. Actual conflicting trees stay unknown.
            if ((state == null || state === "unknown") && word.marks.at(-1).some(mark => /[\u064b-\u064d]/u.test(mark))) {
                const { analyses } = lexicalFeatures(word.pointed).analysis;
                if (analyses.length && analyses.every(reading => reading.grammar.state === "indefinite")) {
                    states.set(index, "absolute");
                    continue;
                }
            }
            states.set(index, state === "construct" || state === "absolute" ? state : "unknown");
        }
    }
    return states;
}

export function findSyntaxEndings(parts, lexicalFeatures) {
    const endings = new Map();
    for (const passage of arabicPassages(parts, { includeNumbers: true })) {
        for (const [index, { ending }] of passageSyntaxEvidence(passage, lexicalFeatures) ?? []) {
            if (ending?.certain) endings.set(index, ending);
        }
    }
    return endings;
}

export function syntaxVerbReadings(candidates, shapes, lexicalFeatures) {
    if (!candidates?.length || !shapes?.length) return null;
    const requirements = shapes.map(shape => Object.entries(shape).filter(([, value]) => value != null));
    const compatible = candidates.filter(({ word }) => lexicalFeatures(word.pointed).analysis.analyses.some(reading =>
        reading.grammar.pos === "verb" && requirements.some(shape => shape.every(([field, expected]) => {
            const actual = field === "root" ? reading.root : reading.grammar[field];
            return actual === expected || actual == null && (field === "gender" || field === "mood");
        }))));
    return compatible.length ? compatible : null;
}

export function syntaxNominalReadings(candidates, shapes, lexicalFeatures) {
    if (!candidates?.length || !shapes?.length) return null;
    let confirmed = false;
    const compatible = candidates.filter(({ word }) => {
        const { analyses } = lexicalFeatures(word.pointed).analysis;
        if (!analyses.length) return true;
        return analyses.some(({ grammar }) => isInflectingNominal({ grammar }) && shapes.some(shape => {
            const fields = Object.entries(shape).filter(([, expected]) => expected != null);
            if (!fields.every(([field, expected]) => grammar[field] == null || grammar[field] === expected)) return false;
            confirmed ||= fields.every(([field, expected]) => grammar[field] === expected);
            return true;
        }));
    });
    return confirmed && compatible.length ? compatible : null;
}

export function addCertainSyntaxEnding(word, ending, reading = word) {
    if (!ending?.certain || word.marks[ending.letter].some(mark => vowelMark.test(mark)) ||
        reading.marks[ending.letter].includes(ending.mark)) return reading;
    const marks = reading.marks.slice();
    marks[ending.letter] = [...marks[ending.letter].filter(mark => !vowelMark.test(mark)), ending.mark];
    return tashkeelWord(spellingWithMarks(word.bare, marks));
}

