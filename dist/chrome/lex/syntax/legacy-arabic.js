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

import { analyzeArabicWord } from "../legacy-arabic-morphology.js";
import { arabicInflectionReadings, prepareArabicLookup } from "../semitic/arabic-lookup.js";
import { tashkeelWord } from "../tashkeel/word-shape.js";
import { analyzeSyntaxWords, attach, leaf } from "./chart.js";

const nominalPositions = new Set(["noun", "adjective", "participle", "pronoun"]);
const caseByVowel = {
    "\u064f": "nominative", "\u064c": "nominative",
    "\u064e": "accusative", "\u064b": "accusative",
    "\u0650": "genitive", "\u064d": "genitive"
};
const personalPronouns = {
    أنا: [1, "singular"], نحن: [1, "plural"],
    أنت: [2, "singular"], أنتما: [2, "dual"], أنتم: [2, "plural", "masculine"],
    أنتن: [2, "plural", "feminine"], هو: [3, "singular", "masculine"],
    هي: [3, "singular", "feminine"], هما: [3, "dual"],
    هم: [3, "plural", "masculine"], هن: [3, "plural", "feminine"]
};
const attachedPronouns = {
    ي: [1, "singular"], نا: [1, "plural"], ك: [2, "singular"],
    كما: [2, "dual"], كم: [2, "plural", "masculine"], كن: [2, "plural", "feminine"],
    ه: [3, "singular", "masculine"], ها: [3, "singular", "feminine"], هما: [3, "dual"],
    هم: [3, "plural", "masculine"], هن: [3, "plural", "feminine"]
};
const possessiveSuffixes = Object.keys(attachedPronouns).sort((a, b) => b.length - a.length);
const homographicRelators = new Set(["بعد", "قبل", "حول"]);
const intransitiveRoots = new Map([
    [1, new Set(["جلس", "ذهب", "خرج", "نام", "نوم", "نهض", "عاد", "عود", "مات", "موت"])],
    [5, new Set(["أهل", "أخر"])],
    [8, new Set(["نشر", "جتمع"])]
]);
const speechRoots = new Map([
    ["قال", 1], ["قول", 1], ["ذكر", 1], ["كتب", 1], ["أعلن", 4], ["علن", 4],
    ["أكد", 2], ["صرح", 2]
]);
const dayUnits = new Set(["يوم", "صباح", "مساء", "ليلة"]);
const weekdays = new Set(["السبت", "الأحد", "الاثنين", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"]);
const fixedPrepositions = new Map([
    ["ب النسبة", "إلى"], ["ب الإضافة", "إلى"], ["ب الرغم", "من"], ["على الرغم", "من"]
]);
const caseNodes = new WeakMap();
const calendarMonths = new Set(("يناير فبراير مارس أبريل ابريل إبريل مايو يونيو يوليو أغسطس اغسطس سبتمبر أكتوبر اكتوبر " +
    "نوفمبر ديسمبر جانفي فيفري أفريل جوان جويلية أوت شتنبر تموز آب أيلول نيسان أيار حزيران رمضان").split(" "));
const closedForms = new Map();
for (const [form, kind, features] of [
    ["لَمْ", "verbMarker", { aspect: "imperfect", mood: "jussive", role: "negation" }],
    ["لَنْ", "verbMarker", { aspect: "imperfect", mood: "subjunctive", role: "negation" }],
    ["لَا", "verbMarker", { aspect: "imperfect", role: "negation" }],
    ["مَا", "verbMarker", { role: "negation" }],
    ["قَدْ", "verbMarker", { role: "particle" }],
    ["سَوْفَ", "verbMarker", { aspect: "imperfect", role: "particle" }],
    ["أَنْ", "verbMarker", { aspect: "imperfect", mood: "subjunctive", role: "marker", embedded: true }],
    ["أَنَّ", "nominalMarker", { embedded: true }],
    ["إِنَّ", "nominalMarker", { reportable: true }],
    ["لَعَلَّ", "nominalMarker", {}], ["كَأَنَّ", "nominalMarker", {}], ["لَيْتَ", "nominalMarker", {}],
    ...["إِذَا", "إِذْ", "لَوْ", "حَيْثُ", "بَيْنَمَا", "عِنْدَمَا", "حَسَبَمَا"].map(form => [form, "clauseMarker", {}]),
    ...[
        ["الَّذِي", "singular", "masculine"], ["الَّتِي", "singular", "feminine"],
        ["اللَّذَانِ", "dual", "masculine"], ["اللَّذَيْنِ", "dual", "masculine"],
        ["اللَّتَانِ", "dual", "feminine"], ["اللَّتَيْنِ", "dual", "feminine"],
        ["الَّذِينَ", "plural", "masculine"],
        ["اللَّاتِي", "plural", "feminine"], ["اللَّائِي", "plural", "feminine"], ["اللَّوَاتِي", "plural", "feminine"]
    ].map(([form, number, gender]) => [form, "relativeMarker", { number, gender }]),
    ["وَ", "coordinator", {}], ["فَ", "coordinator", {}], ["ثُمَّ", "coordinator", {}],
    ["أَوْ", "coordinator", {}], ["بَلْ", "coordinator", {}],
    ["لَكِنْ", "coordinator", {}], ["لَكِنَّ", "nominalMarker", {}],
    ...["هُنَا", "هُنَاكَ"].map(form => [form, "adverb", { prepositionalComplement: true }]),
    ["الْآنَ", "adverb", { prepositionalComplement: true }],
    ["أَمْسِ", "adverb", { prepositionalComplement: true }],
    ...["غَدًا", "دَائِمًا", "أَيْضًا", "جِدًّا", "تَقْرِيبًا", "كَيْفَ", "أَيْنَ", "مَتَى", "هَلْ", "كَمَا"]
        .map(form => [form, "adverb", {}]),
    ...[
        ["كَانَ", 3, "singular", "masculine"], ["كَانَتْ", 3, "singular", "feminine"],
        ["كَانُوا", 3, "plural", "masculine"], ["كُنْتُ", 1, "singular"], ["كُنَّا", 1, "plural"],
        ["لَيْسَ", 3, "singular", "masculine"], ["لَيْسَتْ", 3, "singular", "feminine"]
    ].map(([form, person, number, gender]) => [form, "copula", { aspect: "perfect", person, number, gender }]),
    ...[
        ["يَكُونُ", "indicative", "masculine"], ["يَكُونَ", "subjunctive", "masculine"], ["يَكُنْ", "jussive", "masculine"],
        ["تَكُونُ", "indicative", "feminine"], ["تَكُونَ", "subjunctive", "feminine"], ["تَكُنْ", "jussive", "feminine"]
    ].map(([form, mood, gender]) => [form, "copula", { aspect: "imperfect", mood, person: 3, number: "singular", gender }]),
    ...["مَعَ", "بَيْنَ", "عِنْدَ", "بَعْدَ", "قَبْلَ", "حَوْلَ", "خِلَالَ", "دُونَ", "أَمَامَ", "فَوْقَ", "تَحْتَ"]
        .map(form => [form, "relator", {}]),
    ...["هَذَا", "ذَلِكَ"].map(form => [form, "demonstrative", { gender: "masculine", number: "singular" }]),
    ...["هَذِهِ", "تِلْكَ"].map(form => [form, "demonstrative", { gender: "feminine", number: "singular" }]),
    ...["هَؤُلَاءِ", "أُولَئِكَ"].map(form => [form, "demonstrative", { number: "plural" }])
]) {
    const word = tashkeelWord(form);
    const entries = closedForms.get(word.bare) ?? [];
    entries.push({ marks: word.marks, kind, features });
    closedForms.set(word.bare, entries);
}

function hasCase(item, value) {
    return !item.cases.length || item.cases.includes(value);
}

function annotate(node, additions) {
    const known = Object.entries(additions).filter(([, value]) => value != null);
    return known.length ? { ...node, features: { ...node.features, ...Object.fromEntries(known) } } : node;
}

function wordNode(token, grammar) {
    const { gender, number, person, aspect, mood, voice, form, cases, definite, state, declension, inflectable } = grammar;
    return annotate(leaf(token, grammar.pos), {
        gender, number, person, aspect, mood, voice, form, definite, state, declension,
        cases: cases?.length ? cases : undefined,
        inflectable: grammar.pos === "pronoun" ? false : inflectable
    });
}

function withCase(node, expectedCase) {
    const assignments = caseNodes.get(node) ?? new Map();
    if (assignments.has(expectedCase)) return assignments.get(expectedCase);
    const result = annotate(node, { expectedCase });
    result.dependents = result.dependents.map(edge =>
        edge.role === "adjective" || edge.role === "demonstrative" || edge.role === "conjunct" &&
            (nominalPositions.has(edge.node.partOfSpeech) || edge.node.partOfSpeech === "nominal")
            ? { ...edge, node: withCase(edge.node, expectedCase) } : edge);
    assignments.set(expectedCase, result);
    caseNodes.set(node, assignments);
    return result;
}

function nominal(token, reading) {
    const grammar = reading.grammar;
    const definite = grammar.definite ?? Boolean(reading.article);
    return {
        kind: "nominal",
        cases: grammar.cases ?? [],
        number: grammar.number ?? null,
        gender: grammar.gender ?? null,
        person: grammar.person ?? 3,
        definite,
        adjective: grammar.pos === "adjective" || grammar.pos === "participle",
        canConstruct: !reading.article && !reading.pronoun && !/[\u064b-\u064d]/u.test(token.text),
        node: wordNode(token, { ...grammar, definite })
    };
}

function writtenCases(token, bare) {
    const ending = token.text.match(/\p{L}(\p{M}*)$/u)?.[1];
    if (/\u064b\p{M}*(?:ا\p{M}*)?$/u.test(token.text)) return ["accusative"];
    const vowel = ending?.match(/[\u064b-\u0650]/u)?.[0];
    const writtenCase = /[اآويى]/u.test(bare.at(-1)) && /[\u064e-\u0650]/u.test(vowel ?? "") ?
        undefined : caseByVowel[vowel];
    return writtenCase ? [writtenCase] : [];
}

function splitToken(token, length) {
    const end = token.start + length;
    return [
        { text: token.text.slice(0, length), start: token.start, end },
        { text: token.text.slice(length), start: end, end: token.end }
    ];
}

function beforeSuffix(token, suffix) {
    const letters = [...token.text.matchAll(/\p{L}\p{M}*/gu)];
    return letters[letters.length - suffix.length]?.index;
}

function pronounNode(token, suffix, grammaticalCase) {
    const [person, number, gender] = suffix === "ني" ? [1, "singular"] : attachedPronouns[suffix] ?? [];
    return withCase(wordNode(token, { pos: "pronoun", person, number, gender }), grammaticalCase);
}

function prepositionWithPronoun(token, boundary, suffix, score) {
    const [prep, complement] = splitToken(token, boundary);
    const pronoun = pronounNode(complement, suffix, "genitive");
    return { kind: "prepositional", score, node: attach(pronoun, "preposition", leaf(prep, "preposition")) };
}

function prepositional(preposition, nominal, bound = false) {
    const node = attach(withCase(nominal.node, "genitive"), "preposition", preposition);
    return bound ? { ...nominal, kind: "prepositional", nominalComplement: true, cases: ["genitive"], node } :
        { kind: "prepositional", node };
}

function possessed(head, suffix, reading, score) {
    const item = nominal(head, reading.pronoun === "ي"
        ? { ...reading, grammar: { ...reading.grammar, cases: [] } } : reading);
    const pronoun = pronounNode(suffix, reading.pronoun, "genitive");
    const headNode = annotate(item.node, { state: "construct", definite: true });
    return { ...item, definite: true, score, node: attach(headNode, "possessor", pronoun) };
}

function* dictionaryPossessives(token, bare, lookup) {
    for (const ending of possessiveSuffixes) {
        if (!bare.endsWith(ending) || bare.length - ending.length < 2) continue;
        const boundary = beforeSuffix(token, ending);
        if (!boundary) continue;
        const [head, suffix] = splitToken(token, boundary);
        if (/[\u064b-\u064d]/u.test(head.text)) continue;
        // Before a possessive ending tāʾ marbūṭa is spelled with tāʾ.
        // A preceding long alif can also change the seat of final hamza.
        const variants = new Set([head.text, head.text.replace(/ت(?=\p{M}*$)/u, "ة"),
            head.text.replace(/(ا\p{M}*)[ئؤ](?=\p{M}*$)/u, "$1ء")]);
        const lemma = [...variants].find(form => lookup(form).some(reading => reading.category === "nominal"));
        if (!lemma) continue;
        const grammar = { pos: "nominal", definite: true,
            gender: /ة\p{M}*$/u.test(lemma) ? "feminine" : undefined,
            cases: ending === "ي" ? [] : writtenCases(head, bareForm(head.text)) };
        yield possessed(head, suffix, { grammar, pronoun: ending }, 2);
    }
}

function accusativeWithAlif(token, bare, analyze, lookup) {
    const alif = /ا\p{M}*$/u.exec(token.text);
    if (!alif || bare.length < 4) return null;
    const stem = token.text.slice(0, alif.index).replace(/\u064b(?=\p{M}*$)/u, "");
    const attested = lookup(stem).some(reading => reading.category === "nominal");
    if (!attested && !/\u064b/u.test(token.text)) return null;
    const reading = analyze(stem).analyses.find(reading => nominalPositions.has(reading.grammar.pos) &&
        !reading.article && !reading.pronoun && !reading.prefixSegments?.length);
    if (!attested && !reading) return null;
    const grammar = { pos: "nominal", ...reading?.grammar, definite: false, cases: ["accusative"] };
    return { ...nominal(token, { grammar }), canConstruct: false, score: 2 };
}

function verbShape(reading) {
    const { aspect, form, person, number, gender, voice } = reading.grammar;
    return [aspect, form, person, number, gender, voice, reading.suffix, reading.pronoun].join("|");
}

function matchingClosed(token, bare) {
    if (!closedForms.has(bare)) return [];
    const word = tashkeelWord(token.text);
    return word ? closedForms.get(bare).filter(({ marks }) =>
        word.marks.every((at, i) => at.every(mark => marks[i].includes(mark)))) : [];
}

function attachedMarkedSubject(token, bare) {
    for (const suffix of ["ني", ...possessiveSuffixes]) {
        if (!bare.endsWith(suffix)) continue;
        const base = bare.slice(0, -suffix.length);
        if (!closedForms.get(base)?.some(entry => entry.kind === "nominalMarker")) continue;
        const boundary = beforeSuffix(token, suffix);
        if (!boundary) continue;
        const [marker, subject] = splitToken(token, boundary);
        // Before the suffix -ī the particle's last vowel can surface as kasra.
        const checked = suffix === "ي"
            ? { ...marker, text: marker.text.replace(/\u0650(?=\p{M}*$)/u, "\u064e") } : marker;
        const possible = matchingClosed(checked, base).find(entry => entry.kind === "nominalMarker");
        if (possible) return { kind: "markedSubject", score: 3, ...possible.features,
            marker: leaf(marker, "particle"), node: pronounNode(subject, suffix, "accusative") };
    }
    return null;
}

function* wordCandidates(token, bare, analysis, analyze, lookup, markers = matchingClosed(token, bare)) {
    if (markers.length) {
        for (const { kind, features } of markers) {
            if (kind === "demonstrative") {
                yield { ...nominal(token, { grammar: { pos: "pronoun", definite: true, ...features }, pronoun: true }),
                    demonstrative: true };
            } else if (kind === "relativeMarker") {
                yield { kind, ...features, node: wordNode(token, { pos: "pronoun", ...features }) };
            } else if (kind === "copula") {
                yield { kind: "verb", score: 4, copular: true, subject: false, object: false, ...features,
                    node: wordNode(token, { pos: "verb", voice: "active", form: 1, ...features }) };
            } else {
                const partOfSpeech = kind === "relator" || kind === "adverb" ? "adverb" : "particle";
                yield { kind, ...features, node: leaf(token, partOfSpeech) };
                if (features.prepositionalComplement) {
                    yield { ...nominal(token, { grammar: { pos: "adverb", definite: true, inflectable: false } }),
                        canConstruct: false };
                }
            }
        }
        if (markers.some(({ kind }) => kind !== "copula" &&
            (kind !== "relator" || !homographicRelators.has(bare)))) return;
    }
    const markedSubject = attachedMarkedSubject(token, bare);
    if (markedSubject) {
        yield markedSubject;
        return;
    }
    const pronoun = personalPronouns[bare];
    if (pronoun) {
        const [person, number, gender] = pronoun;
        yield nominal(token, { grammar: { pos: "pronoun", definite: true, person, number, gender }, pronoun: true });
        return;
    }
    // An explicit vowel can distinguish a preposition from an identical spelling.
    if (/^(?:مِنْ?|عَنْ?)$/u.test(token.text.normalize("NFC"))) {
        yield { kind: "preposition", node: leaf(token, "preposition") };
        return;
    }
    // The bare spellings can also be a relative/interrogative or a verb.
    // A prepositional reading is resolved only when it has a nominal complement.
    if (bare === "من" || bare === "عن") {
        if (token.text === bare) yield { kind: "preposition", node: leaf(token, "preposition") };
    }

    const bound = /^[بل]\p{M}*/u.exec(token.text)?.[0];
    const suffix = bare.slice(1);
    const word = bound && attachedPronouns[suffix] ? tashkeelWord(token.text) : null;
    if (bound && attachedPronouns[suffix] && word) {
        const prefixVowel = bound.startsWith("ب") || suffix === "ي" ? "\u0650" : "\u064e";
        if (word.marks[0].every(mark => mark === prefixVowel)) {
            yield prepositionWithPronoun(token, bound.length, suffix, 3);
        }
    }

    const { analyses, hasArticle, article } = analysis;
    const inflections = lookup(token.text);
    const categories = new Set(inflections.map(reading => reading.category));
    if (!analyses.length && hasArticle === true && article?.prefix === "ال") {
        yield { ...nominal(token, {
            article,
            grammar: { pos: "nominal", definite: true, cases: writtenCases(token, bare) }
        }), score: 1 };
        return;
    }
    const attestedVerbs = new Set();
    if (categories.has("verb") &&
        new Set(analyses.filter(reading => reading.grammar.pos === "verb").map(verbShape)).size > 1) {
        for (const { category, form } of inflections) {
            if (category !== "verb") continue;
            for (const reading of analyze(form).analyses) {
                if (reading.grammar.pos === "verb") attestedVerbs.add(verbShape(reading));
            }
        }
    }
    const pointed = /[\u064b-\u0652]/u.test(token.text);
    const sourceMarks = pointed && markers.some(marker => marker.kind === "copula") && tashkeelWord(token.text)?.marks;
    const markedCopular = sourceMarks && markers.some(marker => marker.kind === "copula" &&
        marker.marks.every((marks, index) => marks.every(mark => sourceMarks[index].includes(mark))));
    const voices = pointed ? new Set(analyses.filter(reading => reading.grammar.pos === "verb" && reading.grammar.aspect)
        .map(reading => reading.grammar.voice)) : null;
    const writtenVoice = voices?.size === 1 ? voices.values().next().value : undefined;
    let hasNominal = false, hasVerb = false;
    for (const reading of analyses) {
        if (reading.prefixSegments?.some(segment => segment.index === 0 &&
            (segment.kind === "conjunction" || segment.kind === "interrogative"))) continue;
        const { grammar } = reading;
        const category = grammar.pos === "verb" ? "verb" : "nominal";
        const unattestedPast = category === "verb" && grammar.aspect === "perfect" && grammar.form <= 3 && !pointed;
        const lexicalScore = reading.evidence.includes("lexicon") ? 3 :
            categories.has(category) ? 2 : categories.size || unattestedPast ? -1 : 0;
        const score = category === "verb" && attestedVerbs.size
            ? lexicalScore + (attestedVerbs.has(verbShape(reading)) ? 2 : -2)
            : lexicalScore;
        if (grammar.pos === "preposition") {
            if (!reading.pronoun) {
                yield { kind: "preposition", score, node: leaf(token, "preposition") };
            } else if (bare.endsWith(reading.pronoun)) {
                const boundary = beforeSuffix(token, reading.pronoun);
                if (boundary > 0) {
                    yield prepositionWithPronoun(token, boundary, reading.pronoun, score);
                }
            }
        } else if (grammar.pos === "verb" && grammar.aspect) {
            hasVerb = true;
            let node = wordNode(token, grammar);
            const boundary = reading.pronoun && bare.endsWith(reading.pronoun) && beforeSuffix(token, reading.pronoun);
            if (boundary > 0) {
                const [head, suffix] = splitToken(token, boundary);
                node = attach(wordNode(head, grammar), "object", pronounNode(suffix, reading.pronoun, "accusative"));
            }
            const root = reading.root ?? reading.stem;
            yield {
                kind: "verb",
                score,
                subject: false,
                object: Boolean(reading.pronoun),
                mayTakeObject: !markedCopular &&
                    grammar.voice !== "passive" && grammar.form !== 7 && grammar.form !== 9 &&
                    !intransitiveRoots.get(grammar.form)?.has(root),
                aspect: grammar.aspect,
                mood: grammar.mood ?? null,
                person: grammar.person ?? 3,
                gender: grammar.gender ?? null,
                number: grammar.number ?? null,
                introducesSpeech: grammar.voice !== "passive" && speechRoots.get(root) === grammar.form,
                node: annotate(node, { root: reading.root, writtenVoice })
            };
        } else if (nominalPositions.has(grammar.pos)) {
            const bound = reading.prefixSegments?.find(segment => segment.kind === "preposition");
            const boundary = reading.pronoun && bare.endsWith(reading.pronoun) && beforeSuffix(token, reading.pronoun);
            const nounEnd = boundary > 0 ? boundary : token.text.length;
            const prefix = bound ? token.text.match(/^[بكل]\p{M}*/u)?.[0] : "";
            const prefixEnd = prefix?.length ?? 0;
            if (bound && (!bound.confirmed || bound.index !== 0 || prefix?.[0] !== bound.letter || nounEnd <= prefixEnd)) {
                continue;
            }
            if (reading.article && boundary > 0) continue;
            const head = { text: token.text.slice(prefixEnd, nounEnd), start: token.start + prefixEnd, end: token.start + nounEnd };
            const item = boundary > 0 ? possessed(head, splitToken(token, boundary)[1], reading, score) :
                { ...nominal(head, reading), score };
            if (!bound) {
                hasNominal = true;
                yield item;
            } else if (hasCase(item, "genitive")) {
                yield prepositional(leaf(splitToken(token, prefixEnd)[0], "preposition"), item, true);
            }
        }
    }
    if (!hasNominal && categories.has("nominal")) {
        yield { ...nominal(token, { grammar: { pos: "nominal", cases: writtenCases(token, bare) } }), score: 2 };
    } else if (!categories.has("nominal") && hasArticle !== true) {
        const accusative = accusativeWithAlif(token, bare, analyze, lookup);
        if (accusative) yield accusative;
    }
    if (!hasVerb && hasArticle !== true && categories.has("verb")) {
        yield { kind: "verb", score: 2, subject: false, object: false, mayTakeObject: true, person: null,
            aspect: null, mood: null, node: leaf(token, "verb") };
    }
    if (hasArticle !== true) yield* dictionaryPossessives(token, bare, lookup);
}

function* boundNominals(token, analyze, lookup) {
    const prefix = /^(?:[بل]ِ?|كَ?)(?!\p{M})/u.exec(token.text)?.[0];
    if (!prefix || prefix.length === token.text.length) return;
    const [prep, nominalToken] = splitToken(token, prefix.length);
    const bare = bareForm(nominalToken.text);
    const attested = lookup(nominalToken.text).some(reading => reading.category === "nominal");
    if (!attested && !/^[اٱ]ل/u.test(bare) &&
        !possessiveSuffixes.some(suffix => bare.endsWith(suffix) && bare.length >= suffix.length + 2)) return;
    const analysis = analyze(nominalToken.text);
    const article = analysis.hasArticle === true && analysis.article?.prefix === "ال";
    for (const item of wordCandidates(nominalToken, bare, analysis, analyze, lookup)) {
        if (item.kind === "nominal" && hasCase(item, "genitive") &&
            (attested || article && item.definite || item.node.dependents.some(edge => edge.role === "possessor") && item.score >= 2)) {
            yield prepositional(leaf(prep, "preposition"), item, true);
        }
    }
}

function bareForm(text) {
    return text.normalize("NFKC").replace(/[\p{M}\u0640\u200c\u200d]/gu, "");
}

function* componentCandidates(token, bare, analysis, analyze, lookup) {
    const markers = matchingClosed(token, bare);
    const time = dayUnits.has(bare) ? "day-unit" :
        weekdays.has(bare) || ["أمس", "اليوم", "الغد"].includes(bare) ? "day-name" : null;
    for (const candidate of wordCandidates(token, bare, analysis, analyze, lookup, markers)) {
        yield time && candidate.kind === "nominal" ? { ...candidate, time } : candidate;
    }
    if (!markers.length) yield* boundNominals(token, analyze, lookup);
}

function* lexical(token, analyze, lookup = arabicInflectionReadings) {
    if (/^\p{Nd}+(?:[.,٫٬]\p{Nd}+)*$/u.test(token.text)) {
        const plain = token.text.replace(/[٠-٩۰-۹]/gu, digit => String(digit.charCodeAt(0) & 15));
        const numeral = /^(?:0?[1-9]|[12][0-9]|3[01])$/u.test(plain) ? "day" :
            /^[1-2][0-9]{3}$/u.test(plain) ? "year" : "other";

        // Only integer quantities with unambiguous final two digits.
        const value = /^\d+$/u.test(plain) ? Number(plain) : NaN;
        const tail = value % 100;
        const quantity = Number.isSafeInteger(value) && value > 2 ?
            tail === 0 ? "magnitude" : tail >= 3 && tail <= 10 ? "small" : tail >= 11 ? "tamyiz" : null : null;
        yield { ...nominal(token, { grammar: { pos: "numeral", inflectable: false } }),
            numeral, quantity, canConstruct: false };
        return;
    }
    if (!/^(?:\p{Script=Arabic}|\p{M}|\u200c|\u200d)+$/u.test(token.text)) return;
    const analysis = analyze(token.text, token.tokens);
    const bareToken = bareForm(token.text);
    if (calendarMonths.has(bareToken) || bareToken === "عام" || bareToken === "سنة") {
        const month = calendarMonths.has(bareToken);
        const cases = writtenCases(token, bareToken);
        if (month && cases.includes("accusative") && !/[\u064b-\u064d]/u.test(token.text)) cases.push("genitive");
        const grammar = { pos: month ? "proper-noun" : "noun", definite: month, cases };
        yield { ...nominal(token, { grammar }), calendar: month ? "month" : "year-unit", score: 2 };
    }
    yield* componentCandidates(token, bareToken, analysis, analyze, lookup);

    const lead = /^[وف]َ?/u.exec(token.text)?.[0];
    if (!lead || lead.length === token.text.length || /^\p{M}/u.test(token.text.slice(lead.length))) return;
    const [prefix, rest] = splitToken(token, lead.length);
    const bare = bareForm(rest.text);
    const split = analysis.analyses.some(reading =>
        reading.prefixSegments?.some(segment => segment.kind === "conjunction" && segment.index === 0));
    if (!split && !closedForms.has(bare) && analysis.analyses.length) return;
    const restAnalysis = analyze(rest.text);
    if (!split && !closedForms.has(bare) && restAnalysis.hasArticle !== true &&
        !lookup(rest.text).length) return;
    for (const candidate of componentCandidates(rest, bare, restAnalysis, analyze, lookup)) {
        yield { ...candidate, coordinated: true,
            node: attach(candidate.node, "coordinator", leaf(prefix, "particle")) };
    }
}

function agreement(a, b) {
    if (!a.number || !b.number || a.number === b.number) {
        return !a.gender || !b.gender || a.gender === b.gender;
    }
    // A nonhuman plural can take a feminine singular modifier or predicate.
    return a.number === "plural" && b.number === "singular" && b.gender === "feminine";
}

function hasResumptiveObject(noun, verb) {
    return verb.node.dependents.some(({ role, node }) => role === "object" && node.partOfSpeech === "pronoun" &&
        node.start === verb.node.end && node.features.person === 3 && agreement(noun, node.features));
}

function hasImplicitRelative(noun, verb) {
    if (noun.definite || noun.adjective || noun.numeral || verb.kind !== "verb" ||
        verb.person !== 3 || !isSentence(verb)) return false;
    return !verb.subject && (noun.number || noun.gender) && agreement(noun, verb) || hasResumptiveObject(noun, verb);
}

function verbWithSubject(verb, subject, postverbal, grammaticalCase = "nominative") {
    if (verb.subject || (verb.person !== null && verb.person !== subject.person) || !hasCase(subject, grammaticalCase)) return null;
    if (postverbal && verb.number === "singular") {
        if (verb.gender && subject.gender && verb.gender !== subject.gender &&
            !(subject.number === "plural" && verb.gender === "feminine")) return null;
    } else if (!agreement(subject, verb)) {
        return null;
    }
    const number = ["singular", "dual"].includes(subject.number) &&
        (!postverbal || subject.number === "singular") ? subject.number : undefined;
    const gender = subject.number === "singular" ? subject.gender : undefined;
    const head = annotate(verb.node, {
        expectedGender: verb.gender ? undefined : gender,
        expectedNumber: verb.number ? undefined : number
    });
    return { ...verb, subject: true, node: attach(head, "subject", withCase(subject.node, grammaticalCase)) };
}

function isSentence(candidate) {
    return candidate.kind === "clause" ||
        candidate.kind === "verb" && !candidate.embedded && !candidate.copular &&
            Boolean(candidate.aspect || candidate.node.dependents.length);
}

function sharedCases(left, right) {
    if (!left.length) return right;
    if (!right.length) return left;
    return left.filter(value => right.includes(value));
}

function nominalModifiers(left, right, add) {
    if (left.kind === "nominal" && left.quantity && !left.counted && right.kind === "nominal" &&
        !right.definite && !right.adjective && !right.demonstrative && !right.numeral &&
        right.calendar !== "month" && right.node.partOfSpeech !== "pronoun") {
        const expected = left.quantity === "tamyiz" ? "accusative" : "genitive";
        const number = left.quantity === "small" ? "plural" : "singular";
        if (hasCase(right, expected)) {
            const known = right.number;
            const adjustment = known === number ? 2 : !known ? 1 : -1;
            const head = annotate(left.node, { quantity: left.quantity });
            add({ ...left, counted: true, canConstruct: false,
                node: attach(head, expected === "genitive" ? "possessor" : "counted-noun", withCase(right.node, expected)) },
                adjustment);
        }
    }

    if (left.kind === "nominal" && left.numeral === "day" && right.calendar === "month") {
        const node = attach(right.node, "numeral", left.node);
        add({ ...right, calendar: "day-month", canConstruct: false, node });
    }
    if (right.numeral === "year" && ["month", "day-month", "year-unit"].includes(left.calendar)) {
        const node = attach(left.node, "numeral", right.node);
        add({ ...left, calendar: left.calendar === "month" ? "month-year" : "date", canConstruct: false, node });
    }
    if (right.adjective && left.definite === right.definite && agreement(left, right)) {
        const cases = sharedCases(left.cases, right.cases);
        if (cases.length || !left.cases.length && !right.cases.length) {
            const singleOrDual = ["singular", "dual"].includes(left.number);
            const gender = left.gender ?? (singleOrDual && left.number === right.number ? right.gender : null);
            const head = annotate(left.node, { expectedGender: left.gender ? undefined : gender });
            const adjective = annotate(right.node, {
                    expectedGender: singleOrDual ? left.gender : undefined,
                    expectedNumber: singleOrDual ? left.number : undefined
            });
            const node = attach(head, "adjective", adjective);
            add({ ...left, gender, cases, node: cases.length === 1 ? withCase(node, cases[0]) : node },
                right.node.partOfSpeech === "adjective" ? 1 : 0);
        }
    }
    if (left.canConstruct && !left.definite && !right.numeral && hasCase(right, "genitive")) {
        const head = annotate(left.node, { state: "construct", definite: right.definite });
        add({ ...left, definite: right.definite, canConstruct: false,
            time: left.time === "day-unit" && right.time === "day-name" ? "day" : left.time,
            node: attach(head, "possessor", withCase(right.node, "genitive")) });
    }
}

function copularPredicate(copula, predicate) {
    const { node } = copula;
    const subject = node.dependents.find(edge => edge.role === "subject");
    const auxiliary = subject ? { ...node, dependents: node.dependents.filter(edge => edge !== subject) } : node;
    let head = predicate.kind === "nominal" ? withCase(predicate.node, "accusative") : predicate.node;
    if (subject) head = attach(head, subject.role, subject.node);
    const role = predicate.kind === "verb" ? "auxiliary" : "copula";
    return { kind: copula.embedded ? "subordinate" : "clause", reportable: copula.reportable,
        node: attach(head, role, auxiliary) };
}

function fixedPreposition(left, right) {
    const [edge] = left.node.dependents;
    if (left.node.dependents.length !== 1 || edge.role !== "preposition") return null;
    const key = bareForm(edge.node.text) + " " + bareForm(left.node.text);
    if (fixedPrepositions.get(key) !== bareForm(right.node.text)) return null;
    const first = attach(edge.node, "fixed", { ...left.node, dependents: [] });
    return { kind: "preposition", node: attach(first, "fixed", right.node) };
}

function temporalOblique(verb, time) {
    if (!verb.copular && (time.time === "day" || time.calendar === "date" || time.calendar === "day-month") &&
        hasCase(time, "accusative")) {
        const node = time.time === "day" ? annotate(time.node, { temporalUnit: "day" }) : time.node;
        return { ...verb, node: attach(verb.node, "oblique", withCase(node, "accusative")) };
    }
    return null;
}

function combine(left, right, emit, simpleClauses = false) {
    const add = left.coordinated ? (candidate, score) => emit({ ...candidate, coordinated: true }, score) : emit;
    if (left.kind === "clauseModifier" && isSentence(right)) {
        if (!simpleClauses) add({ ...right, coordinated: left.coordinated, node: attach(right.node, "clausal-modifier", left.node) }, 1);
        return;
    }
    if (right.coordinated) {
        const node = attach(left.node, "conjunct", right.node);
        if (left.kind === "nominal" && right.kind === "nominal") {
            const cases = sharedCases(left.cases, right.cases);
            if (cases.length || !left.cases.length && !right.cases.length) {
                add({ ...left, cases, adjective: false, canConstruct: false, number: null, gender: null, node });
            }
        } else if (left.kind === "prepositional" && right.kind === "prepositional") {
            add({ kind: "prepositional", node });
        } else if (!simpleClauses && isSentence(left) && isSentence(right)) {
            add({ kind: "clause", node });
        }
        return;
    }
    if (left.kind === "coordinator") {
        if (right.kind !== "coordinator") add({ ...right, coordinated: true,
            node: attach(right.node, "coordinator", left.node) });
        return;
    }
    if (left.kind === "clauseMarker" && isSentence(right)) {
        add({ kind: "clauseModifier", node: attach(right.node, "marker", left.node) });
    }
    if (!simpleClauses && right.kind === "clauseModifier" && isSentence(left)) {
        add({ ...left, node: attach(left.node, "clausal-modifier", right.node) }, 1);
    }
    if (left.kind === "verbMarker" && right.kind === "verb" &&
        !right.embedded &&
        (!left.aspect || !right.aspect || left.aspect === right.aspect) &&
        (!left.mood || !right.mood || left.mood === right.mood)) {
        const head = annotate(right.node, { expectedMood: left.mood, expectedAspect: left.aspect });
        add({ ...right, embedded: left.embedded,
            node: attach(head, left.role, left.node) });
    }
    if (left.kind === "nominalMarker" && right.kind === "nominal" && hasCase(right, "accusative")) {
        add({ kind: "markedSubject", node: right.node, marker: left.node,
            embedded: left.embedded, reportable: left.reportable });
    }
    if (left.kind === "markedSubject") {
        if (right.kind === "verb" && !right.embedded) {
            const { person = 3, number, gender } = left.node.features ?? {};
            const subject = { node: left.node, person, number, gender, cases: ["accusative"] };
            const predicate = verbWithSubject(right, subject, false, "accusative");
            if (predicate) add({ ...predicate, embedded: left.embedded, reportable: left.reportable,
                node: attach(predicate.node, "marker", left.marker) });
        } else if (right.kind === "nominal" && hasCase(right, "nominative") || right.kind === "prepositional") {
            const predicate = right.kind === "nominal" ? withCase(right.node, "nominative") : right.node;
            const node = attach(attach(predicate, "subject", withCase(left.node, "accusative")), "marker", left.marker);
            add({ kind: left.embedded ? "subordinate" : "clause", reportable: left.reportable, node });
        }
    }
    if (!simpleClauses && left.kind === "verb" && !left.object) {
        const subordinate = right.kind === "subordinate" || right.kind === "verb" && right.embedded && !right.copular;
        if (left.mayTakeObject && subordinate || left.introducesSpeech && right.reportable && isSentence(right)) {
            add({ ...left, object: true, node: attach(left.node, "clausal-complement", right.node) });
        } else if (subordinate && !left.subject && left.node.features?.voice === "passive") {
            add({ ...left, subject: true, node: attach(left.node, "clausal-subject", right.node) },
                left.node.features.writtenVoice === "passive" ? 0 : -1);
        }
    }
    if (left.kind === "relativeMarker" && isSentence(right)) {
        // In a dependency tree the relative pronoun can fill the verb's
        // subject slot. Its morphological case depends on its antecedent.
        const subject = right.kind === "verb" && !right.subject && right.person === 3 &&
            agreement(left, right) && !hasResumptiveObject(left, right);
        add({ kind: "relativeClause", node: attach(right.node, subject ? "subject" : "marker", left.node) });
    }
    if (!simpleClauses && (left.kind === "nominal" || left.nominalComplement) &&
        (left.definite && right.kind === "relativeClause" || hasImplicitRelative(left, right))) {
        add({ ...left, canConstruct: false, node: attach(left.node, "relative-clause", right.node) });
    }
    if (left.kind === "relator" && right.kind === "nominal" && hasCase(right, "genitive")) {
        const head = annotate(left.node, { governsCase: "genitive" });
        add({ kind: "prepositional", node: attach(head, "possessor", withCase(right.node, "genitive")) }, 1);
    }
    if (left.kind === "preposition" && right.kind === "nominal" && hasCase(right, "genitive")) {
        add(prepositional(left.node, right), 1);
    }
    if (left.kind === "prepositional" && right.kind === "preposition") {
        const fixed = fixedPreposition(left, right);
        if (fixed) add(fixed, 1);
    }
    if ((left.kind === "nominal" || left.nominalComplement) && right.kind === "nominal") {
        nominalModifiers(left, right, add);
    }
    if (left.kind === "nominal" && right.kind === "nominal") {
        if (left.demonstrative && right.definite && !right.demonstrative && agreement(right, left)) {
            add({ ...right, node: attach(right.node, "demonstrative", left.node) });
        }
        if (left.definite && !right.definite && hasCase(left, "nominative") && hasCase(right, "nominative") &&
            (!right.adjective || agreement(left, right))) {
            add({ kind: "clause",
                node: attach(withCase(right.node, "nominative"), "subject", withCase(left.node, "nominative")) });
        }
    }
    if (left.kind === "nominal" && right.kind === "prepositional") {
        add({ ...left, canConstruct: false, node: attach(left.node, "modifier", right.node) });
        if (left.definite && hasCase(left, "nominative")) {
            add({ kind: "clause", node: attach(right.node, "subject", withCase(left.node, "nominative")) });
        }
    }
    if (left.kind === "prepositional" && right.kind === "nominal" && hasCase(right, "nominative")) {
        add({ kind: "clause", node: attach(left.node, "subject", withCase(right.node, "nominative")) });
    }
    if (left.kind === "verb" && right.kind === "nominal") {
        const time = temporalOblique(left, right);
        if (time) add(time, 2);
        const pluralEnding = left.number === "plural" || left.number === "dual";
        const withSubject = verbWithSubject(left, right, true);
        if (withSubject) add(withSubject, right.cases.includes("nominative") ? 1 :
            pluralEnding ? -1 : left.gender && left.gender === right.gender ? 0.5 : 0);
        if (!left.object && left.mayTakeObject && hasCase(right, "accusative") &&
            (left.subject || left.person !== null && left.person !== 3 || pluralEnding ||
                right.cases.includes("accusative"))) {
            add({ ...left, object: true, node: attach(left.node, "object", withCase(right.node, "accusative")) },
                right.cases.includes("accusative") ? 1 : pluralEnding && !left.subject ? 0.5 : 0);
        }
    }
    if (left.kind === "nominal" && right.kind === "verb") {
        const time = temporalOblique(right, left);
        if (time) add(time, 2);
        const withSubject = verbWithSubject(right, left, false);
        if (withSubject) add(withSubject);
    }
    if (left.kind === "verb" && left.copular &&
        (right.kind === "nominal" && hasCase(right, "accusative") || right.kind === "prepositional" ||
            isSentence(right) && right.kind === "verb" && right.aspect === "imperfect")) {
        add(copularPredicate(left, right));
    }
    if (left.kind === "verb" && !left.copular && right.kind === "prepositional") {
        add({ ...left, node: attach(left.node, "oblique", right.node) });
    }
    if (left.kind === "prepositional" && right.kind === "verb") {
        add({ ...right, node: attach(right.node, "oblique", left.node) });
    }
    if (left.kind === "adverb" && (right.kind === "verb" || right.kind === "clause")) {
        add({ ...right, node: attach(right.node, "adverb", left.node) });
    }
    if ((left.kind === "verb" || left.kind === "clause") && right.kind === "adverb") {
        add({ ...left, node: attach(left.node, "adverb", right.node) });
    }
}

function joinSeparated(left, right, punctuation, simpleClauses = false) {
    if (!simpleClauses && /^(?:[:：]\s*["«“]?|["«“])$/u.test(punctuation) && left.introducesSpeech && !left.object &&
        isSentence(left) && isSentence(right)) {
        return { ...left, object: true, node: attach(left.node, "clausal-complement", right.node) };
    }
    if (/^[،,]$/u.test(punctuation)) {
        const reason = !simpleClauses && left.kind === "clauseModifier" ? "clausal-modifier" :
            left.kind === "prepositional" ? "oblique" : "";
        if (reason && isSentence(right)) {
            return { ...right, node: attach(right.node, reason, left.node) };
        }
        if (!simpleClauses && right.kind === "clauseModifier" && isSentence(left)) {
            return { ...left, node: attach(left.node, "clausal-modifier", right.node) };
        }
        if (right.kind === "prepositional" && left.kind === "verb" && isSentence(left)) {
            return { ...left, node: attach(left.node, "oblique", right.node) };
        }
    }
    if (!simpleClauses && /^[،,؛;]$/u.test(punctuation) && isSentence(left) && isSentence(right)) {
        const role = right.coordinated ? "conjunct" : "parataxis";
        return { kind: "clause", node: attach(left.node, role, right.node) };
    }
    return null;
}

const grammar = {
    combine,
    endsSentence: punctuation => punctuation === "؟",
    joinSeparated,
    isBoundaryFragment: item => item.kind === "prepositional" || item.kind === "clauseModifier",
    isSentence
};

// Embedded clauses are complete at their own level even when they need a
// matrix clause. Do not require the entire complex sentence to parse.
function isSimpleClause(candidate) {
    return isSentence(candidate) || candidate.kind === "subordinate" ||
        candidate.kind === "relativeClause" || candidate.kind === "clauseModifier" ||
        candidate.kind === "verb" && candidate.embedded && !candidate.copular &&
            Boolean(candidate.aspect || candidate.node.dependents.length);
}

const clauseGrammar = {
    ...grammar,
    combine: (left, right, add) => combine(left, right, add, true),
    joinSeparated: (left, right, punctuation) => joinSeparated(left, right, punctuation, true),
    isSentence: isSimpleClause,
    preferClauses: true
};

export { prepareArabicLookup as prepareArabicSyntax };

// Reviewed cardinal spellings for otherwise unrecognized words.
const countForms = new Map([
    "ثَلَاث", "ثَلَاثَة", "أَرْبَع", "أَرْبَعَة", "خَمْس", "خَمْسَة", "سِتّ",
    "سِتَّة", "سَبْع", "سَبْعَة", "ثَمَانِيَة", "تِسْع", "تِسْعَة", "عَشْر", "عَشَرَة",
    "مِئَة", "مِائَة", "أَلْف", "مِلْيُون", "مِلْيَار"
].map((form, i) => [bareForm(form), { form, countClass: i < 15 ? "small" : "magnitude" }]));

function* countCandidates(token) {
    const word = tashkeelWord(token.text);
    if (!word) return;
    const bare = bareForm(token.text);
    const reading = countForms.get(bare);
    if (!reading) return;
    const expected = tashkeelWord(reading.form);
    if (word.marks.some((marks, i) => i < word.marks.length - 1 &&
        marks.some(mark => !expected.marks[i]?.includes(mark)))) return;
    const item = nominal(token, { grammar: { pos: "numeral", cases: writtenCases(token, bare) } });
    yield { ...item, countClass: reading.countClass, score: 2 };
}

// Try reviewed cardinals, then omitted hamza, only when the original spelling has no lexical candidates.
function* lexicalWithHamzaFallback(token, analyze, lookup) {
    const original = [...lexical(token, analyze, lookup)];
    yield* original;
    if (original.length) return;
    const counts = [...countCandidates(token)];
    yield* counts;
    if (counts.length) return;
    const match = /^([\u0648\u0641]?)\u0627/u.exec(token.text);
    if (!match) return;
    function restore(node) {
        return { ...node,
            text: token.text.slice(node.start - token.start, node.end - token.start),
            dependents: node.dependents.map(edge => ({ ...edge, node: restore(edge.node) }))
        };
    }
    for (const hamza of ["\u0623", "\u0625"]) {
        const variant = match[1] + hamza + token.text.slice(match[0].length);
        const normalized = { ...token, text: variant, tokens: undefined };
        for (const item of [...lexical(normalized, analyze, lookup), ...countCandidates(normalized)]) {
            yield { ...item, score: (item.score ?? 0) - 1, node: restore(item.node) };
        }
    }
}

export function analyzeLegacyArabicSyntax(entries, { text, analyzeWord, simpleClauses = false, onMorphology } = {}) {
    const words = new Map();
    const inflections = new Map();
    function analyze(word, tokens) {
        // The optional spelling cache is a legacy pipeline optimization. The
        // word-based interface itself never requires a host morphology callback.
        if (analyzeWord) {
            if (!words.has(word)) words.set(word, analyzeWord(word, tokens));
            return words.get(word);
        }
        if (tokens) {
            const result = analyzeArabicWord(tokens);
            onMorphology?.(tokens, result.analyses);
            return result;
        }
        if (!words.has(word)) words.set(word, analyzeArabicWord(word));
        return words.get(word);
    }
    function lookup(word) {
        if (!inflections.has(word)) inflections.set(word, arabicInflectionReadings(word));
        return inflections.get(word);
    }
    return analyzeSyntaxWords(text, entries, { ...(simpleClauses ? clauseGrammar : grammar),
        lexical: token => lexicalWithHamzaFallback(token, analyze, lookup) });
}
