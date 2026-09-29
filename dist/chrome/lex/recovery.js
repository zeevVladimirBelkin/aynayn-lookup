/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { ar } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";
import { analyzeArabicWord } from "./arabic-morphology.js";

export { buildFinalYudEvidence } from "./arabic-morphology.js";

// Closed lexical readings; these marks are not inferred from a hamza seat.
const lexicalVowels = new Map([
    ['أو', 'أَوْ'], ['في', 'فِي'], ['إلى', 'إِلَى'], ['على', 'عَلَى'],
    ['حتى', 'حَتَّى'], ['منذ', 'مُنْذُ'], ['مذ', 'مُذْ'], ['لدى', 'لَدَى'],
    ['ما', 'مَا'], ['لا', 'لَا'], ['ذا', 'ذَا'], ['ذو', 'ذُو'], ['يا', 'يَا'],
    ['أب', 'أَب'], ['أخ', 'أَخ'], ['أم', 'أُمّ', [[1, 'shadda']]],
    // Prefer the nominal stem kull; preserve, but never infer, its case vowel.
    ['كل', 'كُلّ', null, true],
    // These spellings have other readings: require a distinguishing mark.
    ['من', 'مِنْ', [[0, 'kasrah']]], ['عن', 'عَنْ', [[1, 'sukoon']]],
    ['رب', 'رُبَّ', [[0, 'damma'], [1, 'fatha']]]
].map(([word, vocalized, required, preserveCaseEnding = false]) =>
    [word, { letters: Array.from(parseWord(vocalized)), required, preserveCaseEnding }]));

function sameLexicalMark(actual, expected) {
    return actual.character === expected.character ||
        ['fatha', 'kasrah', 'damma', 'sukoon', 'shadda'].some(attribute =>
            actual.attributes?.[attribute] && expected.attributes?.[attribute]);
}

function recoverLexicalVowels(parsedWord) {
    const analysis = parsedWord.analysis || analyzeArabicWord(parsedWord);
    const normalized = analysis.finalLetter === 'yud'
        ? analysis.normalized.replace(/ى$/u, 'ي') : analysis.normalized;
    const entry = lexicalVowels.get(normalized);
    if (!entry) return;
    // The analyser validates the entire word and normalizes hamza spellings.
    // Retain the original letters, punctuation and formatting characters.
    const letters = Array.from(parsedWord).filter(character =>
        /^\p{L}$/u.test(String(character).normalize('NFKC')));
    if (letters.length !== entry.letters.length ||
        entry.required?.some(([index, attribute]) => !letters[index].attributes.modifiers.some(
            modifier => modifier.attributes?.[attribute]))) return;
    if (!letters.every((letter, index) => {
        const expected = entry.letters[index].attributes;
        const previous = entry.letters[index - 1]?.attributes;
        const caseEnding = entry.preserveCaseEnding && index === letters.length - 1;
        const mater = !expected.vowels && (expected.yud && previous?.modifiers.some(mark => mark.attributes?.kasrah) ||
            expected.simpleAlif && previous?.modifiers.some(mark => mark.attributes?.fatha));
        return (!letter.attributes.tanwin || caseEnding) && letter.attributes.modifiers.every(modifier =>
            modifier.attributes?.nol || modifier.character === ar.hamza_above || modifier.character === ar.hamza_below ||
            caseEnding && modifier.attributes?.vowel && !modifier.attributes?.sukoon ||
            expected.modifiers.some(mark => sameLexicalMark(modifier, mark)) ||
            mater && (modifier.attributes?.sukoon || expected.maksura && modifier.character === ar.dagger_alif));
    })) return;
    // Check every existing mark before adding any: explicit conflicting
    // vowels, shadda or silent-letter marks override the lexical reading.
    letters.forEach((letter, index) => {
        for (const mark of entry.letters[index].attributes.modifiers) {
            if (!letter.attributes.modifiers.some(modifier => sameLexicalMark(modifier, mark))) {
                letter.attributes.addModifierCharacter(mark.character);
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
            secondLam.attributes.addModifierCharacter(ar.shadda);
            secondLam.attributes.addModifierCharacter(ar.dagger_alif);
            parsedWord.menuqqad = true;
        } else if (hasShadda && !hasDaggerAlif) {
            secondLam.attributes.addModifierCharacter(ar.dagger_alif);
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
    attributes.addModifierCharacter(ar.shadda);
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
    finalCharacter.char = recoveredYud.char;
    finalCharacter.setAttributes(recoveredYud.attributes);
}

export { recoverFinalYud, recoverMissingDaggerAlif, recoverArticleShadda, recoverLexicalVowels };
