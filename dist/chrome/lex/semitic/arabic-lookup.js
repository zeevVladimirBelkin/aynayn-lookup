/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { findLemmas, prepareLemmaTable } from "../lemma-table.js";
import { regularVerbCitation } from "../arabic-morphology.js";

const inflections = { file: "unimorph-ar.tsv" };
const harakat = /[\u064B-\u0652]/u;
const shortVowel = /[\u064B-\u0650\u0652]/u;
const letterWithMarks = /[ء-غف-ي][\u064B-\u0652]*/gu;
const pronouns = ["هما", "كما", "هم", "هن", "كم", "كن", "ها", "نا", "ني", "ه", "ك", "ي"];
const finalVowel = /[ً-ِْ]+(?=ّ?$)/u;

function bare(word) {
    return word.replace(/[\u064B-\u0652\u0670]/gu, "");
}

function indexReadings(entries) {
    const index = new Map();
    for (const entry of entries) {
        const reading = entry.normalize("NFC");
        const key = bare(reading.split("|")[0]);
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(reading);
    }
    return index;
}

// Additional entries checked in the Cairo Academy's المعجم الوسيط.
// See the headword references in lemma-data/NOTICE.md.
const reviewedNouns = indexReadings([
    "أَبْصَار|بَصَر", "أَدْبَار|دُبُر", "أَدْبَار|دُبْر", "أَضْغَاث|ضِغْث",
    "أَضْغَان|ضِغْن", "أَصْلَاب|صُلْب", "أَنْعَام|نَعَم", "عَشِيّ"
]);

// UniMorph covers nouns, adjectives and verbs. These closed-class words and
// conventional contractions have their own readings, including بسم versus بَسَمَ.
const otherReadings = indexReadings([
    "مِنْ", "مَنْ", "فِي", "عَنْ", "عَلَى", "عَلَيْ|عَلَى", "إِلَى", "إِلَيْ|إِلَى",
    "مَا", "لَا", "أَلَا", "الْآنَ", "إِلَّا", "إِنَّ", "أَنَّ", "إِنْ", "أَنْ", "لَكِنَّ", "لَمْ", "لَنْ",
    "أَنَا", "أَنْتَ", "أَنْتِ", "أَنْتُمَا", "أَنْتُمْ", "أَنْتُنَّ", "نَحْنُ",
    "هُوَ", "هِيَ", "هُمَا", "هُمْ", "هُنَّ", "هَذَا", "هَذِهِ", "ذَلِكَ", "الَّذِي", "الَّتِي",
    "الَّذِينَ|الَّذِي", "اللَّه", "لِلَّه|اللَّه", "بِسْم|اِسْم", "رَحْمَن|رَحْمَٰن"
]);

export function prepareArabicLookup() {
    return prepareLemmaTable(inflections, import.meta.url);
}

// Convert a single token to ordinary Arabic spelling for dictionary lookup.
// Some words retain a short written spelling even when a dagger alif is shown.
const shortAlifSpelling = /^(?:أ?[وف])?[بكل]?(?:ال|ل)?(?:الله|له|إله(?:ة|ي|نا|كم|هم|ه)?|رحمن|هذا|هذه|هذين|هذان|هؤلاء|هكذا|ذلك(?:م|ما|ن)?|أولئك|لكن(?:ه[ام]?|هم|نا|كم|ي)?)$/u;

export function standardArabicWord(input) {
    let word = input.replace(/[\u061C\u200C-\u200F\u202A-\u202E\u2066-\u2069]/gu, "")
        .replace(/^\p{P}+|\p{P}+$/gu, "");
    // Initial ءَا (also after a clitic) and قُرْءَان use madda in modern
    // spelling. The medial hamza in إجراءات and قراءات stays independent.
    word = word.replace(/^((?:[وف]َ?)?(?:[بكل][َِ]?)?(?:[اٱ]لْ?)?)ءَ?آ?/u, "$1آ")
        .replace(/(قُ?رْ?)ءَ?آ?/gu, "$1آ").replace(/([َُِ][اويى])ٓ/gu, "$1").normalize("NFKC");
    if (!/^[ء-غ\u0640-\u0655\u0670\u0671\u06D6-\u06ED]+$/u.test(word) || !/[ء-غف-يٱ]/u.test(word)) return "";
    word = word.replace(/ٱ/gu, "ا").replace(/ـٔ/gu, "ء").replace(/ـ/gu, "")
        .replace(/ۡ/gu, "ْ").replace(/ۥ(?=[ء-غف-ي])/gu, "و").replace(/ۦ(?=[ء-غف-ي])/gu, "ي")
        .replace(/[\u06D6-\u06ED]/gu, "").replace(/ِى(?!ٰ)/gu, "ِي")
        .replace(/ى(?=[ّْ])/gu, "ي").replace(/ىٰ/gu, "ى").replace(/وٰ(?=[ةت])/gu, "ا");
    return word.replace(/ٰ/gu, shortAlifSpelling.test(bare(word)) ? "" : "ا").normalize("NFC");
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

function matchingLemmas(form, category, closedOnly = false) {
    const key = bare(form);
    const other = otherReadings.get(key) || [];
    const entries = closedOnly ? other : [...other, ...(reviewedNouns.get(key) || []), ...findLemmas(inflections.rows, key)];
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

function lemmasFor(form, category) {
    const matches = matchingLemmas(form, category);
    if (matches.length || category === "nominal") return matches;
    // A weak imperative drops the final radical. Its third-person jussive
    // retains the same stem, e.g. اِهْدِ / يَهْدِ and اُدْعُ / يَدْعُ.
    const imperative = /^ا[ُِ]?([ء-غف-ي]ْ[ء-غف-ي][ُِ])$/u.exec(form);
    if (imperative) return matchingLemmas("يَ" + imperative[1], "verb").filter(lemma => /[اى]$/u.test(lemma));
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
        const base = letters.slice(0, -suffix.length).join("");
        const forms = [base];
        if (/ت[ً-ْ]*$/u.test(base)) forms.push(base.replace(/ت([ً-ْ]*)$/u, "ة$1"));
        if (base.endsWith("ا")) forms.push(base.slice(0, -1) + "ى");
        const lemmas = forms.flatMap(candidate => lemmasFor(candidate, category));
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
    const direct = lemmasFor(word);
    // A conjunction plus a particle or pronoun can also spell a lexical
    // word, e.g. وَفِي and وَفِيّ. Give the compatible particle its place.
    const lemmas = bases.filter(base => !base.article)
        .flatMap(base => matchingLemmas(base.form, base.category, true));
    if (/^أَ/u.test(word)) {
        lemmas.push(...matchingLemmas(word, undefined, true), ...matchingLemmas(word.slice(2), undefined, true));
    }
    lemmas.push(...direct);
    if (!direct.length) {
        for (const base of bases) {
            const matches = lemmasFor(base.form, base.category);
            lemmas.push(...matches);
            if (base.article && matches.length) lemmas.push(base.form.replace(finalVowel, ""));
        }
        // A finite imperative such as فَاحْكُم has a better analysis than
        // treating its last two radicals as the pronoun كُم.
        if (!analysis.hasArticle && harakat.test(word)) {
            const commands = analysis.analyses.filter(reading => reading.grammar.aspect === "imperative");
            lemmas.unshift(...commands.flatMap(verifiedVerbCitations));
        }
        if (!lemmas.length) {
            lemmas.push(...withoutPronoun(word));
            for (const base of bases) lemmas.push(...withoutPronoun(base.form, base.category));
        }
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
        if (matchingLemmas(base.form, base.category).length) {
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
            alternatives.add(surface.replace(finalVowel, ""));
        }
    }
    return lookupSpellings(word, alternatives);
}
