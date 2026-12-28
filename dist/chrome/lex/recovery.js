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
import { ar, isWordLetter, allHejazi } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";
import { analyzeArabicWord, hasAttestedNominalStem } from "./arabic-morphology.js";

export { buildFinalYudEvidence } from "./arabic-morphology.js";

function hasWrittenShortVowel(character) {
    const attrs = character.attributes, source = attrs.sourceAttributes;
    const shortVowel = mark => mark && !mark.forward && (mark.fatha || mark.kasrah || mark.damma);
    return Boolean(shortVowel(source) || attrs.modifiers.some(mark => shortVowel(mark.attributes)));
}

function hasRecoveryMarker(characters, sourceWord = '') {
    // Both maddah spellings are evidence, including bare marks that segmentation
    // can put outside a word, without implying another hamza consonant.
    return /[\u064B-\u064D\u0651\u0653-\u0655\u06E4]/u.test(sourceWord) || characters.some(({ attributes: a }) =>
        a.hamza || a.hamza_above || a.hamza_below || a.madda || a.madda_above || a.shadda || a.tanwin);
}

// Inspect the entire original text, before lexical or vowel recovery.
// Pointed Arabic words and other scripts are skipped, not boundaries. Only
// eligible Arabic words (or bare Arabic marks) contribute recovery evidence.
// Keep each parser result so rendering does not need to parse the same word again.
function buildMissingVowelEvidence(textParts, options = undefined) {
    const evidence = new Map();
    const eligible = [];
    let hasMarker = false;
    for (let index = 0; index < textParts.length; index++) {
        const part = textParts[index];
        if (!part.isword) {
            if (!/\p{L}/u.test(part.src) && !/[\u064E-\u0650]/u.test(part.src)) {
                hasMarker ||= hasRecoveryMarker([], part.src);
            }
            continue;
        }
        const parsedWord = parseWord(part.src, options), characters = Array.from(parsedWord);
        evidence.set(index, { word: part.src, parsedWord, hasMarker: false,
            ignoreStandaloneMadda: options?.ignoreStandaloneMadda !== false });
        const letters = characters.map(String).filter(isWordLetter).join('');
        if (!letters) {
            if (!/\p{L}/u.test(part.src) && !characters.some(hasWrittenShortVowel)) {
                hasMarker ||= hasRecoveryMarker(characters, part.src);
            }
            continue;
        }
        if (!allHejazi(letters) || characters.some(hasWrittenShortVowel)) continue;
        eligible.push(index);
        hasMarker ||= hasRecoveryMarker(characters, part.src);
    }
    for (const index of eligible) evidence.get(index).hasMarker = hasMarker;
    return evidence;
}

// Inspect original pointing before any recovery adds vowels. Only written
// fatha/kasra/damma veto inference; tanwin, sukun and dagger alif do not.
// Return this source policy for rendering's older implicit long-a spellings.
function recoverMissingLongVowels(parsedWord, context = undefined, sourceWord = '') {
    const characters = Array.from(parsedWord);
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    if (!analysis.normalized || characters.some(hasWrittenShortVowel)) return false;
    const evidence = context?.missingVowelEvidence?.get(context.partIndex);
    const hasMarker = evidence && evidence.word === context?.textParts?.[context.partIndex]?.src
        ? evidence.hasMarker : hasRecoveryMarker(characters, sourceWord);
    if (!hasMarker) return true;

    // Fill only inherent vowels agreed on by every possible lexical reading.
    // Missing evidence in even one analysis prevents inference. Case vowels
    // are absent from these profiles and remain unknown.
    if (analysis.analyses.length && analysis.analyses.every(reading => reading.inherentVowels)) {
        for (const { index, vowels } of analysis.analyses[0].inherentVowels) {
            const attrs = characters[index]?.attributes;
            if (!vowels || !attrs || attrs.vowels || attrs.tanwin || attrs.a_dead_mother || attrs.silent_letter) continue;
            if (analysis.analyses.every(reading => reading.inherentVowels.some(record => record.index === index && record.vowels === vowels))) {
                for (const vowel of vowels) attrs.addRecoveredModifier(vowel, "unconditional", 1, "recoverMissingLongVowels");
            }
        }
    }

    const letters = characters.map((character, index) => ({ character, index, attrs: character.attributes }))
        .filter(({ character }) => /^\p{L}$/u.test(String(character).normalize('NFKC')));
    if (letters.length !== analysis.normalized.length) return false;
    const excluded = new Set(), longAlifs = new Set();
    for (const article of analysis.articleCandidates || []) {
        excluded.add(article.alifIndex);
        if (characters[article.stemIndex]?.attributes.simpleAlif) excluded.add(article.stemIndex);
    }
    for (const form of analysis.analyses) {
        if (form.prefix && form.stem?.startsWith('ا')) {
            excluded.add(letters[form.prefix.length]?.index);
        }
    }
    // Prefixed hamzat al-wasl is inside the written token, but is not long /a/.
    // Include derived stems beyond the current analyser's pattern coverage.
    for (let start = 1; start <= Math.min(3, letters.length - 1); start++) {
        if (!/^(?:أ)?(?:[وف])?(?:[بكل])?$/u.test(analysis.normalized.slice(0, start))) continue;
        const stem = analysis.normalized.slice(start);
        if (stem.length >= 5 && /^(?:است|ان|ات|ا[ء-ي]ت)/u.test(stem) ||
            /^(?:اسم|ابن|ابنة|امرؤ|امرأة|اثنان|اثنتان)(?:هما|كما|كم|كن|هم|هن|ها|نا|ه|ك)?$/u.test(stem)) {
            excluded.add(letters[start].index);
        }
    }
    // The alif of مائة and its compounds/inflections is silent. Forms such as
    // مائتين / مائتي also admit other readings: do not choose a vowel for this alif.
    // https://chss.ksu.edu.sa/ar/node/5045
    for (const match of analysis.normalized.matchAll(/مائ(?:ة|تان|تين|تا|ت(?:هما|كما|كم|كن|هم|هن|ها|نا|ه|ك|ي))/gu)) {
        excluded.add(letters[match.index + 1].index);
    }
    for (let position = 1; position < letters.length - 1; position++) {
        const current = letters[position], previous = letters[position - 1].attrs;
        const a = current.attrs;
        if (excluded.has(current.index) || !a.simpleAlif || a.maksura || a.wasla ||
            a.hamza_above || a.hamza_below || a.madda || a.shadda || a.hasAnySoundingVowel ||
            a.a_dead_mother || a.silent_letter || previous.vowels || previous.tanwin ||
            previous.sukoon || previous.hamza_below || previous.wasla || previous.marbuta || previous.nol ||
            previous.a_dead_mother || previous.silent_letter ||
            previous.simpleAlif && !(previous.hamza_above || previous.hamza_below || previous.madda)) continue;
        const beforePrevious = letters[position - 2];
        if (previous.hamzaOnYud &&
            (longAlifs.has(beforePrevious?.index) || beforePrevious?.attrs.alif_madda)) continue;
        previous.addRecoveredModifier(ar.fatha, "unconditional", 1, "recoverMissingLongVowels");
        longAlifs.add(current.index);
    }
    // Once hamza's /a/ is established, its seat can establish the stronger
    // preceding /i/ or /u/. Do not choose a vowel for an ambiguous mater.
    for (let position = 1; position < letters.length; position++) {
        const a = letters[position].attrs, previous = letters[position - 1].attrs;
        if (!longAlifs.has(letters[position + 1]?.index) || !a.vowels) continue;
        const vowel = a.hamzaOnWaw ? ar.damma : a.hamzaOnYud ? ar.kasrah : null;
        if (!vowel || previous.vowels || previous.tanwin || previous.a_dead_mother ||
            previous.silent_letter || previous.wasla || previous.madda ||
            vowel === ar.damma && previous.hamza_below ||
            (previous.simpleAlif || previous.waw || previous.yud) &&
                !(previous.hamza_above || previous.hamza_below)) continue;
        previous.addRecoveredModifier(vowel, "unconditional", 1, "recoverMissingLongVowels");
    }
    for (let position = 0; position < letters.length; position++) {
        const a = letters[position].attrs;
        if (!a.hamzaOnYud || a.vowels || a.tanwin || a.sukoon || a.a_dead_mother || a.silent_letter) continue;
        // A yud seat after confirmed long /a/ establishes hamza's own /i/.
        // Bare ئي, even with a final shadda, can also belong to a dual form
        // or its possessive suffix: do not infer /i/ from those signs alone.
        const next = letters[position + 1]?.attrs;
        if (next?.simpleAlif && !next.maksura && !next.hamza_above && !next.hamza_below && !next.wasla) continue;
        const longA = longAlifs.has(letters[position - 1]?.index) || letters[position - 1]?.attrs.alif_madda;
        if (longA) a.addRecoveredModifier(ar.kasrah, "unconditional", 1, "recoverMissingLongVowels");
    }
    // Keep menuqqad as determined from the source, not the inferred marks.
    return true;
}

// Closed lexical readings; these marks are not inferred from a hamza seat.
const lexicalVowels = new Map([
    ['أو', 'أَوْ'], ['في', 'فِي'], ['إلى', 'إِلَى'], ['على', 'عَلَى'],
    ['وإلى', 'وَإِلَى'], ['فإلى', 'فَإِلَى'], ['وعلى', 'وَعَلَى'], ['فعلى', 'فَعَلَى'],
    ['ومنذ', 'وَمُنْذُ', null, true], ['فمنذ', 'فَمُنْذُ', null, true],
    ['حتى', 'حَتَّى'], ['منذ', 'مُنْذُ'], ['مذ', 'مُذْ'], ['لدى', 'لَدَى'],
    ['ما', 'مَا'], ['لا', 'لَا'], ['ذا', 'ذَا'], ['ذو', 'ذُو'], ['يا', 'يَا'],
    ['حيث', 'حَيْث', null, true],
    ['أب', 'أَب'], ['أخ', 'أَخ'], ['أم', 'أُمّ', [[1, 'shadda']]],
    // Prefer the nominal stem kull; preserve, but never infer, its case vowel.
    ['كل', 'كُلّ', null, true],
    // These spellings have other readings: require a distinguishing mark.
    ['من', 'مِنْ', [[0, 'kasrah']]], ['عن', 'عَنْ', [[1, 'sukoon']]],
    ['رب', 'رُبَّ', [[0, 'damma'], [1, 'fatha']]]
].map(([word, vocalized, required, preserveCaseEnding = false]) =>
    [word, { letters: Array.from(parseWord(vocalized)), required, preserveCaseEnding }]));

// Closed numeral spellings. Retain case vowels. Prefer 200 for the complete
// dual forms مائتان / مائتين; other ambiguous old مائت- spellings still
// require pointing to distinguish them from the participle مَائِت (dying).
// https://chss.ksu.edu.sa/ar/node/5045
const hundredVowels = new Map();
function addHundredVowels(vocalized, settings = {}) {
    const letters = Array.from(parseWord(vocalized));
    const silentAlifs = letters.flatMap((letter, index) => letter.attributes.simpleAlif &&
        letters[index - 1]?.attributes.hasKasrah && letters[index + 1]?.attributes.hamzaOnYud ? [index] : []);
    hundredVowels.set(letters.map(String).join(''), {
        letters, silentAlifs, preserveCaseEnding: true, ...settings
    });
}
for (const stem of ['مِائَ', 'مِئَ']) {
    const oldSpelling = stem.includes('ا');
    const requiredAny = oldSpelling ? [[0, 'kasrah'], [2, 'fatha']] : null;
    addHundredVowels(stem + 'ة');
    addHundredVowels(stem + 'ت', {requiresSuffix: true, suffixAllowed: true, requiredAny});
    for (const ending of ['تَانِ', 'تَيْنِ', 'تَا', 'تَيْ']) {
        // This is a lexical preference, not morphological disambiguation.
        // The shared mark validation below still rejects conflicting pointing.
        addHundredVowels(stem + ending, {preserveCaseEnding: false,
            requiredAny: ending.includes('ن') ? null : requiredAny,
            suffixAllowed: !ending.includes('ن'),
            // Bare مئتي also means "my hundred": recover only its shared
            // mi'a- via the singular suffix entry, not a guessed /tay/.
            requiresSuffix: ending === 'تَيْ'});
    }
    for (const count of ['ثَلَاث', 'أَرْبَع', 'خَمْس', 'سِتّ', 'سَبْع', 'ثَمَان', 'ثَمَانِي', 'تِسْع']) {
        const preserveVowelIndices = [Array.from(parseWord(count)).length - 1];
        addHundredVowels(count + stem + 'ة', {preserveVowelIndices});
        addHundredVowels(count + stem + 'ت', {preserveVowelIndices, requiresSuffix: true, suffixAllowed: true});
    }
}
addHundredVowels('مِئَات', {suffixAllowed: true});
addHundredVowels('مِئُون');
addHundredVowels('مِئِين');

function hundredLexicalReading(normalized) {
    const prefix = /^(?:[وف])?(?:[بك]?ال|لل|[بكل])?/u.exec(normalized)?.[0] || '';
    const stem = normalized.slice(prefix.length);
    const direct = hundredVowels.get(stem);
    if (direct && !direct.requiresSuffix) return {entry: direct, offset: prefix.length};
    for (const suffix of ['هما', 'كما', 'كم', 'كن', 'هم', 'هن', 'ها', 'نا', 'ه', 'ك', 'ي']) {
        if (!stem.endsWith(suffix)) continue;
        const entry = hundredVowels.get(stem.slice(0, -suffix.length));
        if (entry?.suffixAllowed) return {entry, offset: prefix.length};
    }
    return null;
}

function sameLexicalMark(actual, expected) {
    return actual.character === expected.character ||
        ['fatha', 'kasrah', 'damma', 'sukoon', 'shadda'].some(attribute =>
            actual.attributes?.[attribute] && expected.attributes?.[attribute]);
}

// Proven sukun is independent of the heuristic for missing long vowels.
// Retain every written vowel and the original menuqqad classification.
function recoverPreHamzaSukun(parsedWord) {
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    if (!analysis.normalized) return;
    const letters = Array.from(parsedWord, (character, index) => ({ character, index, attrs: character.attributes }))
        .filter(({ character }) => /^\p{L}$/u.test(String(character).normalize('NFKC')));
    if (letters.length !== analysis.normalized.length) return;
    const isHamza = a => Boolean(a && (a.hamza || a.hamza_above || a.hamza_below || a.madda));
    const candidates = new Set();
    const readings = analysis.analyses;
    for (const index of readings[0]?.preHamzaSukuns || []) {
        if (readings.every(reading => reading.preHamzaSukuns?.includes(index))) candidates.add(index);
    }
    // The pronounced lam of a confirmed article is consonantal before hamzat al-qat.
    const article = analysis.hasArticle === true ? analysis.article : null;
    if (article?.sharedLam === false && article.lamIndex != null &&
        isHamza(parsedWord.at(article.stemIndex)?.attributes)) candidates.add(article.lamIndex);

    // Standard final hamza on the line follows sukun or a long vowel.
    // https://chss.ksu.edu.sa/ar/node/5030
    let ending = letters.length - 1;
    const last = letters[ending]?.attrs;
    const preceding = letters[ending - 1]?.attrs;
    const accusative = a => a?.modifiers.some(mark => mark.attributes?.accusative);
    if (last?.simpleAlif && !isHamza(last) && (accusative(last) || accusative(preceding))) ending--;
    if (ending > 0 && letters[ending].attrs.hamza) candidates.add(letters[ending - 1].index);

    for (let position = 0; position < letters.length - 1; position++) {
        const { index, attrs: a } = letters[position];
        const next = letters[position + 1].attrs;
        if (!candidates.has(index) || !isHamza(next) || a.vowels || a.tanwin || a.shadda || a.nol ||
            a.a_dead_mother || a.silent_letter || a.simpleAlif || a.maksura || a.wasla || a.marbuta || isHamza(a) ||
            next.a_dead_mother || next.silent_letter) continue;
        if (a.waw || a.yud) {
            const before = letters[position - 1]?.attrs;
            const consonantal = before?.sukoon || before?.modifiers.some(mark =>
                mark.attributes?.fatha || (a.waw ? mark.attributes?.kasrah : mark.attributes?.damma));
            if (!consonantal) continue;
        }
        a.addRecoveredModifier(ar.sukoon, "unconditional", 1, "recoverPreHamzaSukun");
    }
}

// Recover a bound preposition when every reading identifies the same segment
// and confirms its nominal stem. This requires resolving the role of lam.
function recoverBoundPrepositionVowels(parsedWord) {
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    const readings = analysis.analyses;
    if (!readings.length) return;
    for (const segment of readings[0].prefixSegments || []) {
        if (segment.kind !== 'preposition' || !segment.confirmed || !['ب', 'ك', 'ل'].includes(segment.letter)) continue;
        if (!readings.every(reading => reading.prefixSegments?.some(candidate =>
            candidate.kind === segment.kind && candidate.confirmed && candidate.index === segment.index &&
            candidate.letter === segment.letter && candidate.vowel === segment.vowel))) continue;
        const attrs = parsedWord.at(segment.index)?.attributes;
        if (!attrs || attrs.vowels || attrs.tanwin || attrs.shadda || attrs.a_dead_mother || attrs.silent_letter) continue;
        attrs.addRecoveredModifier(segment.vowel === 'kasrah' ? ar.kasrah : ar.fatha, "unconditional", 1, "recoverBoundPrepositionVowels");
    }
    // Do not change menuqqad: the inferred prefix is not source pointing.
}

function recoverGovernedEnding(parsedWord, context) {
    if (!context?.prevWord?.ar) return;
    const governor = context.prevWord.src?.normalize('NFKC');
    const genitive = /^إِ?لَى$/u.test(governor);
    if (!genitive && !/^لَنْ?$/u.test(governor)) return;
    const separator = context.textParts?.[context.partIndex - 1];
    if (separator?.isword || /[\r\n\u2028\u2029]/u.test(separator?.src)) return;

    const { analyses, normalized, finalCharacterIndex } = parsedWord.analysis;
    if (!analyses.length || /[اآويى]$/u.test(normalized)) return;
    const attrs = parsedWord.at(finalCharacterIndex).attributes;
    if (attrs.vowels || attrs.tanwin || attrs.a_dead_mother || attrs.silent_letter) return;

    // The adjacent governor fixes the mark only for these inflectional shapes.
    const supportsEnding = genitive
        ? reading => reading.prefix === 'ال' && reading.article && reading.grammar.pos === 'noun' &&
            reading.grammar.inflectable !== false && hasAttestedNominalStem(reading)
        : reading => reading.grammar.aspect === 'imperfect' && reading.prefix.length === 1;
    if (analyses.every(reading => !reading.suffix && !reading.pronoun && supportsEnding(reading))) {
        attrs.addRecoveredModifier(genitive ? ar.kasrah : ar.fatha, "unconditional", 1, "recoverGovernedEnding");
    }
}

function recoverLexicalVowels(parsedWord) {
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    const normalized = analysis.finalLetter === 'yud'
        ? analysis.normalized.replace(/ى$/u, 'ي') : analysis.normalized;
    // The analyser validates the entire word and normalizes hamza spellings.
    // Retain the original letters, punctuation and formatting characters.
    let letters = Array.from(parsedWord).filter(character =>
        /^\p{L}$/u.test(String(character).normalize('NFKC')));
    let entry = lexicalVowels.get(normalized);
    if (!entry) {
        const reading = hundredLexicalReading(normalized);
        if (!reading) return;
        entry = reading.entry;
        letters = letters.slice(reading.offset, reading.offset + entry.letters.length);
    }
    if (letters.length !== entry.letters.length ||
        entry.required?.some(([index, attribute]) => !letters[index].attributes.modifiers.some(
            modifier => modifier.attributes?.[attribute])) ||
        entry.requiredAny && !entry.requiredAny.some(([index, attribute]) => letters[index].attributes.modifiers.some(
            modifier => modifier.attributes?.[attribute]))) return;
    const articleShadda = analysis.hasArticle === true && analysis.article?.sunLetter &&
        parsedWord.at(analysis.article.stemIndex) === letters[0];
    if (!letters.every((letter, index) => {
        const expected = entry.letters[index].attributes;
        const previous = entry.letters[index - 1]?.attributes;
        const caseEnding = entry.preserveCaseEnding && index === letters.length - 1;
        const preservedVowel = entry.preserveVowelIndices?.includes(index);
        const mater = !expected.vowels && (expected.yud && previous?.hasKasrah ||
            expected.simpleAlif && previous?.hasFatha);
        return (!letter.attributes.tanwin || caseEnding) && letter.attributes.modifiers.every(modifier =>
            modifier.attributes?.nol || modifier.character === ar.hamza_above || modifier.character === ar.hamza_below ||
            caseEnding && modifier.attributes?.vowel && !modifier.attributes?.sukoon ||
            preservedVowel && modifier.attributes?.vowel ||
            entry.silentAlifs?.includes(index) && modifier.attributes?.sukoon ||
            articleShadda && index === 0 && modifier.attributes?.shadda ||
            expected.modifiers.some(mark => sameLexicalMark(modifier, mark)) ||
            mater && (modifier.attributes?.sukoon || expected.maksura && modifier.character === ar.dagger_alif));
    })) return;
    // Check every existing mark before adding any: explicit conflicting
    // vowels, shadda or silent-letter marks override the lexical reading.
    letters.forEach((letter, index) => {
        for (const mark of entry.letters[index].attributes.modifiers) {
            if (!letter.attributes.modifiers.some(modifier => sameLexicalMark(modifier, mark))) {
                letter.attributes.addRecoveredModifier(mark.character, "unconditional", 1, "recoverLexicalVowels");
            }
        }
    });
    parsedWord.menuqqad = true;
}

const dualJoiningRanges = [
    [0x0620, 0x0620], [0x0626, 0x0626], [0x0628, 0x0628],
    [0x062A, 0x062E], [0x0633, 0x063F], [0x0641, 0x0647],
    [0x0649, 0x064A], [0x066E, 0x066F], [0x0678, 0x0687],
    [0x069A, 0x06BF], [0x06C1, 0x06C2], [0x06CC, 0x06CC],
    [0x06CE, 0x06CE], [0x06D0, 0x06D1], [0x06FA, 0x06FC],
    [0x06FF, 0x06FF], [0x074E, 0x0758], [0x075C, 0x076A],
    [0x076D, 0x0770],
    [0x0772, 0x0772], [0x0775, 0x0777], [0x077A, 0x077F],
    [0x0886, 0x0886], [0x0889, 0x088D], [0x088F, 0x088F],
    [0x08A0, 0x08A9], [0x08AF, 0x08B0], [0x08B3, 0x08B8],
    [0x08BA, 0x08C8]
];

function joinsFollowing(character) {
    const normalized = Array.from(String(character).normalize('NFKC')).at(-1);
    const codePoint = normalized?.codePointAt(0);
    return codePoint === 0x0640 || codePoint === 0x200D ||
        codePoint >= 0x0883 && codePoint <= 0x0885 ||
        dualJoiningRanges.some(([start, end]) => codePoint >= start && codePoint <= end);
}

function isAllowedFirstLamMark(modifier) {
    return modifier.character === ar.kasrah || modifier.attributes?.kasrah;
}

function isAllowedSecondLamMark(modifier) {
    return modifier.character === ar.shadda || modifier.character === ar.fatha ||
        modifier.character === ar.dagger_alif || modifier.attributes?.shadda ||
        modifier.attributes?.fatha ||
        (modifier.attributes?.alif && modifier.attributes?.vowel);
}

function isAlefLike(character) {
    const attrs = character?.attributes || {};
    const normalized = String(character || '').normalize('NFKC');
    return !attrs.maksura && Boolean(
        attrs.alif || attrs.alif_madda || attrs.alif_hamza_above ||
        attrs.alif_hamza_below || attrs.wasla ||
        /^[آأإاٱ-ٵ]$/u.test(normalized)
    );
}

// Unicode TN46: recover the semantic marks displayed by an eligible Allah
// ligature before transliteration consumes the parsed character attributes.
function recoverMissingDaggerAlif(parsedWord) {
    const characters = Array.from(parsedWord);
    for (let firstLamIndex = 0; firstLamIndex + 2 < characters.length; firstLamIndex++) {
        const firstLam = characters[firstLamIndex];
        const secondLam = characters[firstLamIndex + 1];
        const heh = characters[firstLamIndex + 2];
        if (!firstLam.attributes.lam || !secondLam.attributes.lam ||
            !['ه', 'ہ'].includes(String(heh).normalize('NFKC')) ||
            firstLamIndex + 2 !== characters.length - 1) continue;

        const firstLamMarks = firstLam.attributes.modifiers;
        const secondLamMarks = secondLam.attributes.modifiers;
        if (!firstLamMarks.every(isAllowedFirstLamMark) ||
            !secondLamMarks.every(isAllowedSecondLamMark)) continue;

        const alefIndex = firstLamIndex - 1;
        const alef = characters[alefIndex];
        const isolatedAlef = isAlefLike(alef) &&
            (alefIndex === 0 || !joinsFollowing(characters[alefIndex - 1]));
        const hasShadda = Boolean(secondLam.attributes.shadda);
        const hasDaggerAlif = secondLamMarks.some(
            modifier => modifier.character === ar.dagger_alif
        );

        if (isolatedAlef && secondLamMarks.length === 0) {
            secondLam.attributes.addRecoveredModifier(ar.shadda, "unconditional", 1, "recoverMissingDaggerAlif");
            secondLam.attributes.addRecoveredModifier(ar.dagger_alif, "unconditional", 1, "recoverMissingDaggerAlif");
            parsedWord.menuqqad = true;
        } else if (hasShadda && !hasDaggerAlif) {
            secondLam.attributes.addRecoveredModifier(ar.dagger_alif, "unconditional", 1, "recoverMissingDaggerAlif");
            parsedWord.menuqqad = true;
        }
    }
}

// Restore the gemination of an initial sun letter only when morphology resolves
// a separate article lam. Do not guess shared-lam splits or overwrite sukun.
function recoverArticleShadda(parsedWord) {
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    const article = analysis.hasArticle === true ? analysis.article : null;
    if (!article || article.sharedLam !== false || !article.sunLetter) return;
    const attributes = parsedWord.at(article.stemIndex)?.attributes;
    if (!attributes || attributes.shadda || attributes.sukoon) return;
    attributes.addRecoveredModifier(ar.shadda, "unconditional", 1, "recoverArticleShadda");
    // Shadda is not a vowel: keep menuqqad as determined by the original marks.
}

function recoverFinalYud(parsedWord, finalYudEvidence) {
    if (!Array.from(parsedWord).some(character => character.attributes.maksura)) return;
    const analysis =
       parsedWord?.analysis || analyzeArabicWord(parsedWord, { finalYudEvidence });
    if (analysis.finalLetter !== 'yud') return;
    const finalCharacter = parsedWord.at(analysis.finalCharacterIndex);
    const modifiers = finalCharacter.attributes.modifiers.map(modifier => modifier.character).join('');
    const recoveredYud = parseWord(ar.yeh + modifiers).first;
    recoveredYud.attributes.copyRecoveredModifiers(finalCharacter.attributes, "recoverFinalYud");
    finalCharacter.char = recoveredYud.char;
    finalCharacter.setAttributes(recoveredYud.attributes);
}

export { recoverFinalYud, recoverMissingDaggerAlif, recoverArticleShadda, recoverLexicalVowels, recoverBoundPrepositionVowels,
    recoverGovernedEnding, recoverPreHamzaSukun, recoverMissingLongVowels, buildMissingVowelEvidence };
