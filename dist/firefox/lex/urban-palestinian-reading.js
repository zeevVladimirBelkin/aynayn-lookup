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
import { ar, heb, isWordLetter } from '../legacy/tables.js';

// A conservative urban Palestinian pronunciation projection, not a translator.
// Sources and scope: docs/urban-palestinian-reading.md.
// Lexical gates deliberately avoid applying the urban reflex to unknown loans,
// homographs and learned words. Keys are exact stems (or confirmed article stems).
const consonantReflexes = {
    ق: [heb.alef, 'ʾ'], ث: [heb.tab + heb.dagesh, 't'],
    ذ: [heb.daleth + heb.dagesh, 'd'], ظ: [heb.tsadi + heb.upperDot, 'ḍ']
};
const inherited = new Set(['قلب', 'قمر', 'قال', 'قهوة', 'فوق', 'قدس', 'وقت',
    'قريب', 'قديم', 'طريق', 'ذهب', 'ثاني', 'ثلاثة', 'ثعلب', 'كثير', 'هذا', 'هذه', 'ظل']);
const consonantExceptions = {
    'ثقافة': { ث: [heb.samekh, 's'], ق: [heb.quf, 'q'] },
    'ذكي': { ذ: [heb.zayn, 'z'] },
    'نظام': { ظ: [heb.zayn + heb.upperDot, 'ẓ'] },
    'ظروف': { ظ: [heb.zayn + heb.upperDot, 'ẓ'] },
    'قرآن': { ق: [heb.quf, 'q'] }
};
const diphthongStems = new Set(['بيت', 'يوم', 'فوق', 'عين', 'ليل', 'كيف', 'وين', 'لون', 'صوت']);
// Common inherited feminine forms that the MSA morphology may not recognize.
// Final /r/ and /w/ are not regular raising environments without extra evidence.
const imalaStems = new Set(['مدرسة', 'غرفة', 'ثلاثة', 'جميلة', 'كبيرة', 'صغيرة',
    'مدينة', 'قهوة', 'جزيرة', 'جديدة', 'قديمة', 'طويلة', 'لطيفة', 'سهلة',
    'صعبة', 'حلوة', 'مكتبة', 'حبة', 'حكاية', 'مجلة', 'كتابة']);
const imalaFrontConsonants = new Set('بتثجدذزسشفكلمني');
// Lexically established /e/ variants of short /i/, not a general kasra replacement.
// Value is the stem-relative index of the consonant bearing a short kasra.
const shortEStems = new Map([['لازم', 2], ['كاتب', 2], ['واحد', 2], ['صاحب', 2]]);
const imalaExceptions = new Set(['هبة', 'صفة', 'سيارة']);

function resolveUrbanPalestinianReading(characters, analysis, { omittedAlifIndices = new Set(),
    omitDageshFromUngeminatedDaletTav = false, jimAsZh = false } = {}) {
    const readings = new Map();
    const indices = characters.map((c, i) => isWordLetter(String(c)) && !omittedAlifIndices.has(i) ? i : -1)
        .filter(i => i >= 0);
    const letters = indices.map(i => String(characters[i]).normalize('NFKC').replace('ٱ', 'ا'));
    let article = analysis.hasArticle === true ? analysis.article : null;
    // The MSA parser deliberately rejects initial kasra as definite article
    // evidence. Accept the explicit dialect il- spelling only for known moon-
    // letter stems, without an independent MSA analysis or a competing article.
    const candidateStem = letters.slice(2).join('');
    if (!article && analysis.hasArticle === false && !analysis.analyses?.length &&
        letters[0] === 'ا' && letters[1] === 'ل' &&
        characters[indices[0]].attributes.hasOnlyKasrah &&
        !characters[indices[0]].attributes.hasFatha &&
        !characters[indices[0]].attributes.sukoon &&
        !characters[indices[0]].attributes.tanwin &&
        !characters[indices[0]].attributes.hasDaggerAlif &&
        characters[indices[1]].attributes.sukoon &&
        !characters[indices[1]].attributes.hasAnySoundingVowel &&
        /^[ابجحخعغفقكمهوي]/u.test(candidateStem) &&
        (imalaStems.has(candidateStem) || ['ولد', 'بيت', 'يوم', 'قلب', 'قمر'].includes(candidateStem))) {
        article = { prefix: 'ال', alifIndex: indices[0], stemIndex: indices[2] };
    }
    const stemStart = article?.stemIndex != null ? indices.indexOf(article.stemIndex) : 0;
    const stem = letters.slice(Math.max(0, stemStart)).join('');
    const update = (index, value) => readings.set(index, { ...readings.get(index), ...value });
    const vowel = (index, quality, spelling, rule, long = false, from = 'a') => update(index, {
        vowelQuality: quality, vowelSpelling: spelling, longVowel: long,
        changes: [...(readings.get(index)?.changes || []), { kind: 'vowel', rule, from, to: quality, long }]
    });
    const hasSingleFatha = a => a.hasFatha && !a.hasOnlyKasrah && !a.hasOnlyDamma &&
        !a.modifiers.some(m => m.attributes?.kasrah || m.attributes?.damma) &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
    const hasSingleKasrah = a => a.hasOnlyKasrah && !a.hasFatha && !a.hasOnlyDamma &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
    const candidates = analysis.analyses || [];
    const stemOffset = Math.max(0, stemStart);

    // The known stem جزيرة contains medial long ī even when its kasra is absent.
    // Recover it on the cloned pronunciation tokens, never the Arabic source.
    if (stem === 'جزيرة') {
        const owner = indices[stemOffset + 1], mater = indices[stemOffset + 2];
        const a = characters[owner].attributes, y = characters[mater].attributes;
        if (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin && !a.shadda &&
            !y.hasAnySoundingVowel && !y.sukoon && !y.shadda && !y.hasHamza) {
            a.addModifierCharacter(ar.kasrah);
            update(owner, { changes: [{ kind: 'vowel', rule: 'lexical-long-i',
                from: '', to: 'ī' }] });
        }
    }
    const shortE = shortEStems.get(stem);
    if (shortE !== undefined) {
        const owner = indices[stemOffset + shortE], a = characters[owner].attributes;
        if (hasSingleKasrah(a) && !a.shadda)
            vowel(owner, 'e', heb.segol, 'lexical-short-e', false, 'i');
    }

    for (let p = Math.max(0, stemStart); p < indices.length; p++) {
        const i = indices[p], a = characters[i].attributes, letter = letters[p];
        const choice = jimAsZh && letter === 'ج' ? [heb.zayn + heb.geresh, 'ž'] :
            consonantExceptions[stem]?.[letter] || (inherited.has(stem) ? consonantReflexes[letter] : null);
        if (choice && choice[1] !== 'q') {
            const [spelling, latinConsonant] = choice;
            const baseSpelling = omitDageshFromUngeminatedDaletTav && !a.shadda
                ? spelling.replace(heb.dagesh, '') : spelling;
            update(i, { baseSpelling, latinConsonant,
                changes: [...(readings.get(i)?.changes || []),
                    { kind: 'consonant', rule: letter === 'ج' ? 'urban-jim-zh' : 'urban-consonant-reflex',
                        from: letter, to: latinConsonant }] });
        }
        const j = indices[p + 1], next = characters[j]?.attributes;
        if (diphthongStems.has(stem) && next && p + 2 < indices.length && hasSingleFatha(a) &&
            (letters[p + 1] === 'ي' || letters[p + 1] === 'و') && next.sukoon &&
            !next.shadda && !next.hasHamza && !next.hasAnySoundingVowel && !next.a_dead_mother) {
            const y = letters[p + 1] === 'ي';
            vowel(i, y ? 'e' : 'o', y ? heb.tzeyre + heb.yud : heb.waw + heb.holam,
                'diphthong-monophthongization', true);
            update(j, { kind: 'dialect-consumed', changes: [
                { kind: 'consonant', rule: 'diphthong-monophthongization', from: letters[p + 1], to: '' }
            ] });
        }
    }
    const last = indices.at(-1), previous = indices.at(-2);
    // Productive feminine raising is safe for regular native derivations where
    // every analysis agrees on a feminine nominal. Unknown names, loans,
    // weak-root /w/ exceptions and ambiguous morphology are not guessed.
    const regularFeminine = candidates.length > 0 && candidates.every(({ grammar, pronoun, root }) =>
        !pronoun && grammar.gender === 'feminine' && grammar.number === 'singular' &&
        ['noun', 'adjective', 'participle'].includes(grammar.pos) &&
        (grammar.derivation === 'nisba' ||
            (root && !root.startsWith('و') && ['participle', 'place'].includes(grammar.derivation))));
    const beforeSuffix = letters.at(-2);
    const frontR = beforeSuffix === 'ر' && letters.at(-3) === 'ي' &&
        indices.length >= stemOffset + 4 &&
        !characters[indices.at(-3)].attributes.shadda &&
        !characters[indices.at(-3)].attributes.hasAnySoundingVowel &&
        !characters[indices.at(-3)].attributes.hasHamza &&
        hasSingleKasrah(characters[indices.at(-4)].attributes);
    const canRaise = !imalaExceptions.has(stem) &&
        (imalaStems.has(stem) && (beforeSuffix !== 'ر' || frontR) || regularFeminine &&
            (imalaFrontConsonants.has(beforeSuffix) || frontR));
    if (canRaise && letters.at(-1) === 'ة' && previous != null) {
        const a = characters[previous].attributes;
        // In colloquial input, kasra is also conventionally used for suffix /e/.
        if (hasSingleFatha(a) || hasSingleKasrah(a))
            vowel(previous, 'e', heb.segol, 'feminine-imala', false, hasSingleKasrah(a) ? 'i' : 'a');
    }
    // Select the documented el variant for a confirmed unprefixed article.
    // Clitic boundaries and cross-word elision are not reconstructed here.
    if (article?.prefix === 'ال' && article.alifIndex === indices[0]) {
        const a = characters[article.alifIndex].attributes;
        if (hasSingleFatha(a) || hasSingleKasrah(a) ||
            (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin)) {
            vowel(article.alifIndex, 'e', heb.segol, 'definite-article', false,
                hasSingleKasrah(a) ? 'i' : hasSingleFatha(a) ? 'a' : '');
            update(article.alifIndex, { initialVowel: true, latinConsonant: '' });
        }
    }
    // Erase overt nominal case endings only when the morphology agrees.
    // Do not touch written accusative carriers, pronominal suffixes, etc.
    const nominalCase = candidates.length && candidates.every(({ grammar, pronoun }) =>
        ['noun', 'adjective', 'participle'].includes(grammar.pos) && !pronoun &&
        grammar.inflectable !== false && grammar.cases?.length);
    const articleNominal = article?.prefix === 'ال' && (regularFeminine ||
        !candidates.length && (imalaStems.has(stem) ||
            ['ولد', 'بيت', 'يوم', 'قلب', 'قمر'].includes(stem)));
    const perfect3ms = candidates.length && candidates.every(({ grammar, pronoun }) =>
        grammar.pos === 'verb' && grammar.aspect === 'perfect' && grammar.person === 3 &&
        grammar.gender === 'masculine' && grammar.number === 'singular' && !pronoun);
    const ending = characters[last]?.attributes;
    if (ending && !ending.alif && !ending.yud && !ending.waw && !ending.hasHamza &&
        !ending.hasDaggerAlif && !ending.sukoon) {
        const sounding = ending.modifiers.filter(m => m.attributes?.fatha ||
            m.attributes?.kasrah || m.attributes?.damma || m.attributes?.tanwin ||
            m.attributes?.accusative || /^[\u064B-\u064D]$/u.test(m.character));
        if (sounding.length === 1 &&
            (nominalCase || articleNominal || perfect3ms && hasSingleFatha(ending))) {
            const rule = perfect3ms ? 'perfect-3ms-ending' : 'nominal-case-ending';
            update(last, { changes: [...(readings.get(last)?.changes || []),
                { kind: 'vowel', rule, from: sounding[0].character, to: '' }] });
            ending.removeModifierByAttribute('vowel');
        }
    }
    return readings;
}

export { resolveUrbanPalestinianReading };
