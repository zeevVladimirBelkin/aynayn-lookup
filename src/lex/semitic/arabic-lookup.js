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
import { findLemmas, prepareLemmaTable } from "../lemma-table.js";
import { regularVerbCitation } from "../arabic-morphology.js";

const inflections = { file: "unimorph-ar.tsv" };
const harakat = /[\u064B-\u0652]/u;
const shortVowel = /[\u064B-\u0650\u0652]/u;
const letterWithMarks = /[ء-غف-ي][\u064B-\u0652]*/gu;
const pronouns = ["هما", "كما", "هم", "هن", "كم", "كن", "ها", "نا", "ني", "ه", "ك", "ي"];
const finalVowel = /[ً-ِْ]+(?=ّ?$)/u;
const accusativeAlif = /ً(ّ?)ا$|اً$/u;

function bare(word) {
    return word.replace(/[\u064B-\u0652\u0670]/gu, "");
}

function indexReadings(entries) {
    const index = new Map();
    for (const entry of entries) {
        const reading = entry.normalize("NFC");
        const key = bare(reading.split("|")[0].replace(/^V:/u, ""));
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(reading);
    }
    return index;
}

// Additional entries checked in the Cairo Academy's المعجم الوسيط.
// See the headword references in lemma-data/NOTICE.md.
const reviewedReadings = indexReadings([
    "أَبْصَار|بَصَر", "أَدْبَار|دُبُر", "أَدْبَار|دُبْر", "أَضْغَاث|ضِغْث",
    "أَضْغَان|ضِغْن", "أَصْلَاب|صُلْب", "أَنْعَام|نَعَم", "أَمَانِيّ|أُمْنِيَّة",
    "عِبَاد|عَبْد", "إِلَٰه", "آلِهَة|إِلَٰه", "مَلَائِكَة|مَلَك", "رُؤْيَا", "فَرْج",
    "مَلَايِين|مِلْيُون", "أَوْصِيَاء|وَصِيّ", "عَشِيّ", "V:أَهْوَى", "V:نَجَّى", "V:عَصَى"
]);

// UniMorph covers nouns, adjectives and verbs. These closed-class words and
// conventional contractions have their own readings, including بسم versus بَسَمَ.
const otherReadings = indexReadings([
    "مِنْ", "مَنْ", "فِي", "عَنْ", "عَلَى", "عَلَيْ|عَلَى", "إِلَى", "إِلَيْ|إِلَى",
    "مَا", "لَا", "أَلَا", "الْآنَ", "إِلَّا", "إِنَّ", "أَنَّ", "إِنْ", "أَنْ", "لَكِنَّ", "لَكِنْ", "لَمْ", "لَنْ",
    "أَنَا", "أَنْتَ", "أَنْتِ", "أَنْتُمَا", "أَنْتُمْ", "أَنْتُنَّ", "نَحْنُ",
    "هُوَ", "هِيَ", "هُمَا", "هُمْ", "هُنَّ", "هَذَا", "هَذِهِ", "ذَلِكَ", "الَّذِي", "الَّتِي",
    "الَّذِينَ|الَّذِي", "اللَّه", "لِلَّه|اللَّه", "بِسْم|اِسْم", "رَحْمَن|رَحْمَٰن",
    "قَدْ", "لَوْ", "إِذْ", "إِذَا", "أَمَّا", "لَعَلَّ", "كَأَنَّ", "لَيْتَ",
    ...["أَيُّهَا", "أَيَّتُهَا"].flatMap(call => [call, call + "|أَيّ", "يَا" + call + "|" + call, "يَا" + call + "|أَيّ"]),
    "مِنَ|مِنْ", "لَعَلِّي|لَعَلَّ",
    ...["إِنَّ", "أَنَّ", "كَأَنَّ", "لَكِنَّ", "لَعَلَّ", "لَيْتَ"].map(lemma => lemma + "نِي|" + lemma),
    // Bound bi- and li- keep their own headwords when they take a pronoun.
    ...["هُ", "هَا", "هُمَا", "هُمْ", "هُنَّ", "كَ", "كِ", "كُمَا", "كُمْ", "كُنَّ", "نَا", "ي"].flatMap(suffix => [
        "بِ" + suffix.replace(/^هُ/u, "هِ") + "|بِ",
        (suffix === "ي" ? "لِ" : "لَ") + suffix + "|لِ"
    ]),
    // A connecting kasra can replace the final sukūn in running text.
    ...["مِنْ", "مَنْ", "عَنْ", "قَدْ", "لَوْ", "إِذْ", "إِنْ", "أَنْ"].map(lemma => lemma.slice(0, -1) + "ِ|" + lemma),
    // A single written nūn with shadda can represent the junction with -nā or -ī.
    ...["مِنْ", "عَنْ", "إِنَّ", "أَنَّ", "كَأَنَّ", "لَكِنَّ"].flatMap(lemma => {
        const base = lemma.replace(/[ً-ْ]+$/u, "");
        return [base + "َّا|" + lemma, base + "ِّي|" + lemma];
    })
]);

export function prepareArabicLookup() {
    return prepareLemmaTable(inflections, import.meta.url);
}

// Convert a single token to ordinary Arabic spelling for dictionary lookup.
// Some words retain a short written spelling even when a dagger alif is shown.
const shortAlifSpelling = /^(?:أ?[وف])?[بكل]?(?:ال|ل)?(?:الله|له|إله(?:ة|ي|نا|كم|هم|ه)?|رحمن|هذا|هذه|هذين|هذان|هؤلاء|هكذا|ذلك(?:م|ما|ن)?|أولئك|لكن(?:ه[ام]?|هم|نا|كم|ي)?)$/u;

function seatQuranicHamza(word) {
    // A medial hamza takes its seat from the adjacent vowels. At the end of
    // a word only the preceding vowel determines the seat.
    return word.replace(/([ء-غف-ي])([ً-ْ]*)ء([ً-ْ]*)/gu, (whole, previous, before, after, offset) => {
        const rest = word.slice(offset + whole.length);
        const caseAlif = rest === "اً" || rest === "ا" && after.includes("ً");
        const medial = rest.length > 0 && !caseAlif;
        const vowels = medial ? before + after : before;
        const longVowel = /[اويى]/u.test(previous) && !/[َُِ]/u.test(before);
        let seat = "ء";
        if (/[ٍِ]/u.test(vowels) || medial && longVowel && previous === "ي") seat = "ئ";
        else if (/[ٌُ]/u.test(vowels)) seat = "ؤ";
        else if (/[ًَ]/u.test(vowels) && !longVowel) seat = "أ";
        // The accusative alif can join through a yāʾ seat in عِبْئًا.
        // A preceding non-joining consonant leaves the hamza on the line in جُزْءًا.
        else if (caseAlif && !/[ءآأؤإاةدذرزوى]/u.test(previous)) seat = "ئ";
        return previous + before + seat + after;
    }).replace(/أَا/gu, "آ").replace(/أ(?:ًا|اً)$/u, "أً");
}

export function standardArabicWord(input) {
    let word = input.replace(/[\u061C\u200C-\u200F\u202A-\u202E\u2066-\u2069]/gu, "")
        .replace(/^\p{P}+|\p{P}+$/gu, "")
        // The vowel and combining hamza on a tatweel can occur in either order.
        .replace(/ـ(\p{M}*?)ٔ/gu, "ء$1");
    // Initial ءَا (also after a clitic) and قُرْءَان use madda in modern
    // spelling. The medial hamza in إجراءات and قراءات stays independent.
    word = word.replace(/^((?:[وف]َ?)?(?:[بكل][َِ]?)?(?:[اٱ]لْ?)?)ءَ?[اٰ]ٓ?/u, "$1آ")
        .replace(/(قُ?رْ?)ءَ?آ?/gu, "$1آ").replace(/([َُِ]ا|[ويىٰۥۦ])ٓ/gu, "$1").normalize("NFKC");
    if (!/^[ء-غ\u0640-\u0655\u0670\u0671\u06D6-\u06ED]+$/u.test(word) || !/[ء-غف-يٱ]/u.test(word)) return "";
    word = word.replace(/ٱ/gu, "ا").replace(/ـ/gu, "")
        .replace(/^((?:[وف]َ?)?(?:بِ?|كَ?)?ا)(?=لَ?ّيْ?ل)/u, "$1ل")
        // The isolated high mīm marks a vowelless nūn before bāʾ, which may
        // begin the next word. A mīm accompanying tanwīn has no such effect.
        .replace(/ن\u06E2(?=ب|$)/gu, "نْ")
        .replace(/ۡ/gu, "ْ").replace(/ۥ(?=[ء-غف-ي])/gu, "و").replace(/ۦ(?=[ء-غف-ي])/gu, "ي")
        .replace(/[\u06D6-\u06ED]/gu, "").replace(/ِ(ّ?)ى(?!ٰ)/gu, "ِ$1ي")
        .replace(/ى(?=[ّْ])/gu, "ي").replace(/ىٰ/gu, "ى").replace(/وٰ(?=[ةت])/gu, "ا");
    // Assimilation of a preceding word's nūn or tanwīn can double the first
    // letter in Qur'anic text, e.g. مِّنْهُمْ. Shadda inside the word is lexical.
    word = word.replace(/^([يرملون][ً-ِ]?)ّ(?=[ء-غف-ي])/u, "$1");
    const spelling = bare(word.replace(accusativeAlif, "$1"));
    word = word.replace(/ٰ/gu, shortAlifSpelling.test(spelling) ? "" : "ا").normalize("NFC");
    return word.includes("ء") && /[ـٰٱ\u06D6-\u06ED]/u.test(input) ? seatQuranicHamza(word) : word;
}

function compatible(letters, reading) {
    const reference = reading.match(letterWithMarks);
    return letters.every((letter, index) => {
        const expected = reference[index];
        const vowel = letter.match(shortVowel)?.[0];
        if (letter.includes("ّ") && !expected.includes("ّ")) return false;
        if (vowel && !letter.includes("ّ") && expected.includes("ّ")) return false;
        if (!vowel) return true;
        const writtenVowel = expected.match(shortVowel)?.[0];
        if (index === letters.length - 1) return !writtenVowel || writtenVowel === vowel;
        // UniMorph leaves the fatha before a long alif implicit.
        const expectedVowel = writtenVowel || (reference[index + 1][0] === "ا" ? "َ" : "ْ");
        return vowel === expectedVowel;
    });
}

export function arabicInflectionReadings(input) {
    const form = standardArabicWord(input);
    if (!form) return [];
    const key = bare(form);
    const letters = form.match(letterWithMarks);
    const readings = new Map();
    for (const entry of [...(reviewedReadings.get(key) ?? []), ...findLemmas(inflections.rows, key)]) {
        const verb = entry.startsWith("V:");
        const reading = (verb ? entry.slice(2) : entry).split("|")[0];
        if (bare(reading) === key && (!harakat.test(form) || compatible(letters, reading))) {
            const category = verb ? "verb" : "nominal";
            readings.set(category + reading, { category, form: reading });
        }
    }
    return [...readings.values()];
}

function matchingLemmas(form, category, closedOnly = false) {
    const key = bare(form);
    const other = otherReadings.get(key) || [];
    const entries = closedOnly ? other : [...other, ...(reviewedReadings.get(key) || []), ...findLemmas(inflections.rows, key)];
    if (!entries.length) return [];
    const marked = harakat.test(form);
    const letters = form.match(letterWithMarks);
    const lemmas = new Set();
    for (const entry of entries) {
        const verb = entry.startsWith("V:");
        if (category === "nominal" && verb || category === "verb" && !verb) continue;
        const [reading, lemma = reading] = (verb ? entry.slice(2) : entry).split("|");
        if (!marked || compatible(letters, reading)) lemmas.add(lemma);
    }
    return [...lemmas];
}

function imperativeLemmas(form) {
    // Commands share their stem with the second-person jussive. For example,
    // اِتَّقُوا corresponds to تَتَّقُوا and أَقِيمُوا to تُقِيمُوا.
    if (/^[ء-غف-ي]َ?(?:[ء-غف-ي]ِّ|ا[ء-غف-ي]ِ)[ء-غف-ي]ُ?وا$/u.test(form)) {
        // Forms II and III: رَتِّبُوا → تُرَتِّبُوا, طَالِبُوا → تُطَالِبُوا.
        return matchingLemmas("تُ" + form.replace(/^أ/u, "ؤ"), "verb");
    }
    const initial = /^(ا[ُِ]?|أَ?)([ء-غف-ي].*)$/u.exec(form);
    if (!initial) {
        // سْأَلْ after a conjunction and hollow plurals like ذُوقُوا need no initial alif.
        if (/^سْأَ?ل/u.test(form) || /^[ء-غف-ي](?:ُو|ِي)[ء-غف-ي]ُ?وا$/u.test(form)) {
            return matchingLemmas("تَ" + form, "verb");
        }
        return [];
    }
    const formIV = initial[1][0] === "أ";
    if (bare(initial[2]).length < 2 || /[ً-ٍ]/u.test(form) || formIV && /ُ$/u.test(form)) return [];
    const lemmas = matchingLemmas((formIV ? "تُ" : "تَ") + initial[2], "verb");
    return formIV ? lemmas.filter(lemma => lemma.startsWith("أَ") &&
        (bare(lemma).length === 4 || lemma.endsWith("ّ"))) : lemmas;
}

function lemmasFor(form, category) {
    if (category !== "verb" && accusativeAlif.test(form)) {
        // UniMorph writes the case vowel on the supporting alif. Search the
        // attested full spelling first, including nouns with a lexical alif.
        const markedAlif = form.replace(accusativeAlif, "$1اً");
        const nominals = matchingLemmas(markedAlif, "nominal");
        if (nominals.length) return nominals;
        const base = matchingLemmas(form.replace(accusativeAlif, "$1"), "nominal");
        if (base.length) return base;
    }
    const matches = matchingLemmas(form, category);
    if (category === "nominal") return matches;
    // The table omits final short vowels: أَلْقِ can otherwise rank as أَلْقَ from لَقِيَ.
    if (!matches.length || /^أَ.*ِ$/u.test(form)) {
        const commands = imperativeLemmas(form);
        if (commands.length) {
            // اِبْنِي also means 'my son'. A known noun or first-person
            // imperfect in -ī (أَهْدِي → أَهْدِ) can explain the same spelling.
            const possessive = category !== "verb" && form.endsWith("ي")
                ? matchingLemmas(form.slice(0, -1), "nominal") : [];
            const directFits = matches.length && (category !== "verb" && matchingLemmas(form, "nominal").length ||
                matchingLemmas(form + "ي", "verb").some(lemma => matches.includes(lemma)));
            return directFits ? [...matches, ...commands] : [...possessive, ...commands, ...matches];
        }
    }
    if (matches.length) return matches;
    // Active form I with a written long final vowel, e.g. نَجْزِي / جَزَى.
    const imperfect = /^[أنتي]َ([بتثجحخدذرزسشصضطظعغفقكلمنه])ْ([بتثجحخدذرزسشصضطظعغفقكلمنهو])(ِي|ُو)[َُ]?$/u.exec(form);
    if (!imperfect) return [];
    const finalLetter = imperfect[3] === "ِي" ? "ى" : "ا";
    return [imperfect[1] + "َ" + imperfect[2] + "َ" + finalLetter];
}

function prefixBases(letters, article) {
    const bases = [];
    if (article.hasArticle !== false) {
        for (const { stemOffset, sunLetter, lamIndex } of article.articleCandidates) {
            const stem = letters.slice(stemOffset);
            if (!stem.length) continue;
            if (sunLetter) stem[0] = stem[0].replace("ّ", "");
            const form = stem.join("");
            if (article.hasArticle === true ||
                letters[lamIndex]?.includes("ْ") && matchingLemmas(form, "nominal").length) {
                bases.push({ form, category: "nominal", article: true });
            }
        }
    }
    let start = 0;
    if (/^أ/u.test(letters[0]) && /^[وف]/u.test(letters[1] || "")) start++;
    if (/^[وف]/u.test(letters[start]) && !/[ُِّْ]/u.test(letters[start])) {
        start++;
        bases.push({ form: letters.slice(start).join("") });
    }
    const clitic = letters[start] || "";
    const rest = letters.slice(start + 1).join("");
    if (/^(?:بِ?|كَ?|ل[َِْ]?)$/u.test(clitic)) {
        // Before a verb, lam can mark purpose or command.
        const verbalLam = clitic[0] === "ل" && (clitic === "لَ" || /^[أنيت]/u.test(rest));
        const category = verbalLam ? undefined : "nominal";
        bases.push({ form: rest, category });
    } else if (/^سَ?$/u.test(clitic) && /^[أنيت]/u.test(rest)) {
        bases.push({ form: rest, category: "verb" });
    }
    return bases.filter(base => bare(base.form).length >= 2);
}

function withoutPronoun(form, category) {
    const letters = form.match(letterWithMarks);
    const key = bare(form);
    for (const suffix of pronouns) {
        if (!key.endsWith(suffix) || key.length - suffix.length < 2) continue;
        if (suffix.endsWith("ي") && letters.at(-1).includes("ّ")) continue;
        // Nominals take possessive -ī. The nūn of إِذْنِي belongs to the noun.
        // The particles that take protective -nī have their own readings above.
        if (suffix === "ني" && category === "nominal") continue;
        const hostCategory = suffix === "ني" ? "verb" : category;
        const base = letters.slice(0, -suffix.length).join("");
        // The plural wāw is written without its final alif before an object
        // pronoun, e.g. اُكْتُبُوهَا. Keep an attested unsuffixed host as well.
        if (hostCategory !== "nominal" && base.endsWith("و")) {
            const plural = lemmasFor(base + "ا", "verb");
            if (plural.length) return [...matchingLemmas(base, hostCategory), ...plural];
        }
        const forms = [base];
        if (/ت[ً-ْ]*$/u.test(base)) forms.push(base.replace(/ت([ً-ْ]*)$/u, "ة$1"));
        if (base.endsWith("ا")) forms.push(base.slice(0, -1) + "ى");
        const lemmas = forms.flatMap(candidate => lemmasFor(candidate, hostCategory));
        if (lemmas.length) {
            for (const candidate of forms) {
                if (candidate.endsWith("ى") && matchingLemmas(candidate, "nominal").length) lemmas.push(candidate);
            }
            return lemmas;
        }
    }
    return [];
}

function verifiedVerbCitations(reading) {
    const citation = regularVerbCitation(reading, true);
    if (!citation) return [];
    const key = bare(citation);
    return matchingLemmas(citation, "verb").filter(lemma => bare(lemma) === key &&
        (reading.grammar.form !== 1 || !lemma.includes("ّ")));
}

function verifiedDefectiveCitation({ grammar, root }) {
    if (grammar.pos !== "verb" || ![2, 4].includes(grammar.form) || root?.length !== 3 || !/[ويى]$/u.test(root)) return [];
    // Rebuild the perfect of the same form: يُنَجِّي → نَجَّى, أُهْوِي → أَهْوَى.
    const stem = grammar.form === 2 ? root[0] + "َ" + root[1] + "َّ" : "أَ" + root[0] + "ْ" + root[1] + "َ";
    const lemma = (stem + (root[1] === "ي" ? "ا" : "ى")).normalize("NFC");
    return matchingLemmas(lemma, "verb").includes(lemma) ? [lemma] : [];
}

function lookupSpellings(word, lemmas) {
    const forms = new Set();
    for (const lemma of lemmas) {
        if (harakat.test(word)) forms.add(lemma);
        forms.add(bare(lemma));
    }
    return [...forms];
}

export function arabicDictionaryForms(word, analysis) {
    if (!word) return [];
    const bases = prefixBases(word.match(letterWithMarks), analysis);
    const category = analysis.hasArticle === true ? "nominal" : undefined;
    // الْأَمْن has an attested noun after the article. An actual verb starting
    // with the same letters, such as الْتَقَى, can still match its full paradigm.
    const direct = bases.some(base => base.article) ? matchingLemmas(word, category) : lemmasFor(word, category);
    // A conjunction plus a particle or pronoun can also spell a lexical
    // word, e.g. وَفِي and وَفِيّ. Give the compatible particle its place.
    const lemmas = matchingLemmas(word, undefined, true);
    for (const base of bases) {
        if (!base.article) lemmas.push(...matchingLemmas(base.form, base.category, true));
    }
    const interrogative = word.startsWith("أَ") ? matchingLemmas(word.slice(2), undefined, true) : [];
    // أَبِي 'my father' has a full nominal reading, alongside a possible أَ + بِي.
    if (interrogative.length && interrogative.every(lemma => bare(lemma).length === 1)) lemmas.push(...direct, ...interrogative);
    else lemmas.push(...interrogative, ...direct);
    if (!direct.length) {
        for (const base of bases) {
            const matches = lemmasFor(base.form, base.category);
            lemmas.push(...matches);
            // A written -iyy with a definite article is also a dictionary
            // spelling when the lexicon has no entry for the adjective.
            if (base.article && (matches.length || /ِّ?ي[ً-ِ]?ّ$/u.test(base.form))) {
                lemmas.push(base.form.replace(finalVowel, ""));
            }
        }
        // A finite imperative such as فَاحْكُم has a better analysis than
        // treating its last two radicals as the pronoun كُم.
        if (!analysis.hasArticle && harakat.test(word)) {
            const commands = analysis.analyses.filter(reading => reading.grammar.aspect === "imperative");
            lemmas.unshift(...commands.flatMap(verifiedVerbCitations));
        }
        if (!lemmas.length) {
            lemmas.push(...withoutPronoun(word, category));
            for (const base of bases) lemmas.push(...withoutPronoun(base.form, base.category));
        }
    }
    if (!lemmas.length && !analysis.hasArticle && harakat.test(word)) {
        lemmas.push(...analysis.analyses.flatMap(verifiedDefectiveCitation));
    }
    // Forms I and IV share the regular imperfect passive. Retain both
    // attested citations when the surface and analyzer support both readings.
    const citations = new Set(lemmas.map(bare));
    for (const { root, grammar } of analysis.analyses) {
        if (analysis.hasArticle === true || grammar.voice !== "passive" || grammar.aspect !== "imperfect" ||
            ![1, 4].includes(grammar.form) || !root || /[ويىءأإؤئآ]/u.test(root)) continue;
        if (!citations.has(root) && !citations.has("أ" + root)) continue;
        const citation = grammar.form === 1 ? root : "أ" + root;
        if (!citations.has(citation)) {
            lemmas.push(...matchingLemmas(citation, "verb").filter(lemma => bare(lemma) === citation));
            citations.add(citation);
        }
    }
    return lookupSpellings(word, lemmas);
}

export function arabicLookupAlternatives(word, analysis, lemmas) {
    if (!inflections.rows || !word || matchingLemmas(word, undefined, true).length) return [];
    const alternatives = new Set();
    const letters = word.match(letterWithMarks);
    for (const spelling of lemmas) {
        if (!/[ية]$/u.test(spelling)) continue;
        const readings = harakat.test(word) ? [spelling] : matchingLemmas(spelling, "nominal")
            .filter(lemma => bare(lemma) === spelling);
        for (const lemma of readings) {
            // Retain a defective noun's indefinite citation (مُعْتَدٍ) or
            // a collective alongside its singulative (شَجَر / شَجَرَة).
            const short = lemma.replace(/ِ(ّ?)ي$/u, "ٍ$1").replace(/َ?ة$/u, "");
            if (short !== lemma && matchingLemmas(short, "nominal").includes(lemma)) alternatives.add(short);
        }
    }
    for (const base of prefixBases(letters, analysis)) {
        // An inflected feminine or a proper name can itself be a dictionary
        // entry even when the paradigm names a different lemma.
        if (matchingLemmas(base.form, base.category).length ||
            base.category !== "nominal" && imperativeLemmas(base.form).length) {
            alternatives.add(base.form.replace(finalVowel, ""));
        }
    }
    for (const reading of analysis.analyses) {
        const { grammar, stem, prefix, suffix, pronoun } = reading;
        let surface = letters.slice(prefix.length, prefix.length + stem.length).join("");
        if (grammar.number === "dual" && stem.endsWith("ى")) surface = surface.replace(/ي[ً-ْ]*$/u, "ى");
        if (grammar.pos === "verb") {
            if (analysis.hasArticle || !harakat.test(word)) continue;
            if (grammar.aspect === "perfect" && grammar.voice === "active" && !suffix &&
                (prefix || pronoun) && bare(surface) === stem) alternatives.add(surface);
            if (grammar.aspect === "imperfect" && !pronoun) {
                const verified = verifiedVerbCitations(reading);
                if (verified.length) verified.forEach(lemma => alternatives.add(lemma));
                else if (!suffix && (grammar.form > 1 ||
                    grammar.mood === "jussive" && reading.root?.[1] !== reading.root?.[2])) {
                    const citation = regularVerbCitation(reading, true);
                    if (citation) alternatives.add(citation);
                }
            }
        } else if (bare(surface) === stem && (grammar.number === "dual" ||
            grammar.pos === "participle" && suffix || pronoun && matchingLemmas(surface, "nominal").length)) {
            // The ending of an attested noun such as ملايين can resemble a
            // dual suffix. Only offer that split if its stem is also known.
            if (grammar.number === "dual" && matchingLemmas(word, "nominal").length &&
                !matchingLemmas(surface, "nominal").length) continue;
            alternatives.add(surface.replace(finalVowel, ""));
        }
    }
    return lookupSpellings(word, alternatives);
}
