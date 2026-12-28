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
import { parseWord } from './parsed-word.js';

// A pronunciation projection of the caller's PRIVATE character copies. Positions
// still refer to the source spelling: even an elided seat keeps its own record.
// Van Putten, Quranic Arabic (2022), Appendix A.3.2-A.3.3:
// https://brill.com/display/book/9789004506251/BP000009.pdf
// This phonological profile does not guess missing case, mood or construct state.
// Written endings are retained; uncertain hamza environments keep their reading.
const shortMarks = { a: ar.fatha, i: ar.kasrah, u: ar.damma };
const longSpellings = { a: heb.qamats, i: heb.hiriq, u: heb.waw + heb.shuruk,
    e: heb.tzeyre, o: heb.holam };
const wawLongOStems = new Set(['صلوة', 'زكوة', 'حيوة', 'منوة', 'غدوة', 'نجوة', 'مشكوة']);

function writtenVowels(a) {
    const values = new Set();
    for (const { attributes: mark } of a.modifiers) {
        const spelling = mark?.forward ? mark.h.slice(0, -1) : mark?.h;
        if (spelling === heb.patah || mark?.fatha || mark?.accusative) values.add('a');
        if (spelling === heb.hiriq || mark?.kasrah) values.add('i');
        if (spelling === heb.kubuts || mark?.damma) values.add('u');
    }
    return values;
}

function conflictingPointing(a) {
    const values = writtenVowels(a);
    return values.size > 1 || a.sukoon && values.size > 0;
}

function vowelOf(a) {
    const values = writtenVowels(a);
    if (values.size) return values.size === 1 ? [...values][0] : null;
    if (a.alif_madda || a.madda) return 'a';
    if (a.hamza_below) return 'i';
    return null;
}

function plainAlif(a) {
    return a.simpleAlif && !a.maksura && !a.wasla && !a.hasHamza;
}

function bareMater(a, vowel) {
    return a && !a.hasHamza && !a.shadda && !a.hasAnySoundingVowel && !a.a_dead_mother &&
        (vowel === 'a' ? plainAlif(a) : vowel === 'i' ? a.yud && !a.maksura : a.waw);
}

function seatOf(a) {
    if (a.hamza) return null;
    if (a.waw || a.hamza_above_waw) return 'و';
    if (a.yud || a.maksura || a.hamza_above_ya) return ar.yeh;
    return ar.alif;
}

function resolveAncientHejaziReading(characters, analysis, { silentWawIndex = -1, omittedAlifIndices = new Set() } = {}) {
    const source = characters.map(c => c.clone());
    const indices = source.map((c, index) => isWordLetter(String(c)) ? index : -1)
        .filter(i => i >= 0 && !omittedAlifIndices.has(i));
    const word = indices.map(i => String(source[i]).normalize('NFKC')).join('').replace(/ٱ/gu, ar.alif);
    const lexicalStem = word.replace(/^[وف]/u, '').replace(/^(?:بال|كال|لل|ال|ب|ك|ل)/u, '');
    const readings = new Map();
    const update = (index, values) => readings.set(index, { ...readings.get(index), ...values });
    const silent = (index, reason, transferredVowel = false) => {
        const seat = seatOf(source[index].attributes);
        update(index, { kind: 'silent', reason, transferredVowel,
            spelling: seat === 'و' ? heb.waw : seat === ar.yeh ? heb.yud :
                seat ? heb.alef : heb.alef + heb.shva });
    };
    const replace = (index, base, keepVowels = true) => {
        const a = characters[index].attributes;
        const replacement = parseWord(base).first;
        if (a.madda || a.alif_madda) replacement.attributes.addModifierCharacter('\u06E4', true, false, 'hejazi', null, 'hejaziMadda');
        for (const m of a.modifiers) {
            if (m.character === ar.hamza_above || m.character === ar.hamza_below ||
                m.attributes?.alif_madda ||
                !keepVowels && m.attributes?.vowel) continue;
            replacement.attributes.addModifierCharacter(m.character, true, false, m.source, m.confidence, "hejaziReplacementModifier");
        }
        replacement.attributes.copyRecoveredModifiers(a, "hejaziReplacement");
        characters[index] = replacement;
        return replacement.attributes;
    };
    const recoveredSoundingVowel = owner => owner.modifiers.find(({ attributes }) =>
            attributes?.recoveredModifier && attributes.vowel && !attributes.sukoon);
    const vowel = (index, quality, long = false, owner = source[index].attributes) => {
        const a = characters[index].attributes;
        const recovered = recoveredSoundingVowel(owner);
        const recoveredModifier = Boolean(recovered);
        a.removeModifierByAttribute('vowel', 'hejaziVowelReplacement');
        const spelling = shortMarks[quality] || longSpellings[quality];
        if (recovered) a.addRecoveredModifier(spelling, recovered.source, recovered.confidence, 'hejaziVowel');
        else a.addModifierCharacter(spelling, true, false, 'hejazi', null, 'hejaziVowel');
        update(index, { vowelSpelling: long ? longSpellings[quality] : null,
            vowelQuality: quality, longVowel: long, recoveredModifier });
    };
    const lengthen = (before, index, quality, followingMater = false, owner = source[before].attributes) => {
        const seat = seatOf(source[index].attributes);
        const matching = quality === 'a' ? ar.alif : quality === 'i' ? ar.yeh : 'و';
        if (seat === matching && !followingMater) {
            replace(index, matching, false);
            vowel(before, quality, false, owner);
            update(index, { kind: 'mater', longVowel: true, vowelQuality: quality });
        } else {
            vowel(before, quality, !followingMater, owner);
            silent(index, 'vowel-contraction');
        }
    };
    const glideReading = (index, base, quality, long = false) => {
        const seat = seatOf(source[index].attributes);
        replace(index, base);
        if (quality) vowel(index, quality, long);
        characters[index].attributes.hejaziConsonant = true;
        update(index, { kind: 'glide', beforeSpelling: seat === base ? null :
            seat === 'و' ? heb.waw : seat === ar.yeh ? heb.yud : seat ? heb.alef : heb.alef + heb.shva });
    };

    for (let position = 0; position < indices.length; position++) {
        const index = indices[position], a = source[index].attributes;
        const before = indices[position - 1], after = indices[position + 1];
        const previous = source[before]?.attributes, next = source[after]?.attributes;
        const key = String(source[index]).normalize('NFKC');
        if (key === 'ج') update(index, { baseSpelling: heb.gimel });

        // A dagger alif over an existing long alif is the same vowel, not a
        // second qamats. Keep daggers on consonants (including Allah) intact.
        if (plainAlif(a) && previous && vowelOf(previous) === 'a' &&
            a.modifiers.some(m => m.character === ar.dagger_alif)) {
            characters[index].attributes.removeModifierByAttribute('alif', 'hejaziDaggerAlifMerge');
        }

        // Only a confirmed maqsurah gets /e:/. A recovered dotless yud must
        // remain /y, i:/; unknown final-yud/maqsurah analyses stay untouched.
        if (a.maksura && !a.hasHamza && analysis.finalLetter === 'maksura' &&
            index === analysis.finalCharacterIndex && before !== undefined &&
            !a.shadda && !a.tanwin && !previous.tanwin && vowelOf(previous) === 'a') {
            vowel(before, 'e', true);
            update(index, { kind: 'silent', spelling: heb.yud, reason: 'maqsurah-e' });
        }

        // Distinctive Quranic -wh spellings have a bounded lexical /o:/
        // reading. A separately vocalized waw, e.g. صلوات, stays consonantal.
        if (a.waw && !a.hasHamza && !a.shadda && !a.tanwin && previous && next?.marbuta &&
            vowelOf(previous) === 'a' && a.hasDaggerAlif &&
            a.modifiers.every(m => m.character === ar.dagger_alif || m.attributes?.sukoon) &&
            (wawLongOStems.has(word) || wawLongOStems.has(lexicalStem))) {
            vowel(before, 'o', true);
            update(index, { kind: 'silent', spelling: heb.waw, reason: 'lexical-waw-o' });
        }

        if (!a.hasHamza || a.a_dead_mother || a.silent_letter) continue;
        if (conflictingPointing(a) || previous && conflictingPointing(previous)) continue;
        const accusativeCarrier = next && plainAlif(next) && position === indices.length - 2 &&
            (a.modifiers.some(m => m.attributes?.accusative) || next.modifiers.some(m => m.attributes?.accusative));
        const ownVowel = vowelOf(a);
        const own = ownVowel || (accusativeCarrier ? vowelOf(next) : null);
        const ownVowelOwner = ownVowel ? a : next;
        const precedingVowel = previous && vowelOf(previous);
        const ownLong = Boolean(a.madda || a.alif_madda ||
            after !== silentWawIndex && own && bareMater(next, own));
        const previousLongA = previous && (bareMater(previous, 'a') || previous.alif_madda || previous.madda ||
            previous.modifiers.some(m => m.character === ar.dagger_alif));
        const terminal = position === indices.length - 1 || accusativeCarrier;

        // Final /a:ʔ/ survives. The braces identify a retained standalone
        // hamza in this reconstruction, not a claim about a specific manuscript.
        if (a.shadda || previousLongA && terminal) {
            if (a.hamza) update(index, { reconstructedHamza: true, reason: 'retained-hamza' });
            continue;
        }
        if (position === 0) {
            if (own) {
                replace(index, ar.alif);
                vowel(index, own, ownLong && !bareMater(next, own));
                update(index, { initialVowel: true, kind: 'vowel-carrier' });
            } else if (a.hamza) update(index, { reconstructedHamza: true, reason: 'unresolved' });
            continue;
        }
        // Word-final /u:ʔ/ becomes /uww/: the waw is now a geminate consonant,
        // not a shuruk. Preserve any explicitly written ending on that consonant.
        const beforePrevious = source[indices[position - 2]]?.attributes;
        if (terminal && previous && bareMater(previous, 'u') && beforePrevious && vowelOf(beforePrevious) === 'u') {
            if (own) vowel(before, own, false, ownVowelOwner);
            else characters[before].attributes.removeModifierByAttribute('sukoon', 'hejaziMonophthongization');
            characters[before].attributes.addModifierCharacter(ar.shadda, true, false, "hejazi", null, "hejaziGemination");
            characters[before].attributes.hejaziConsonant = true;
            update(before, { kind: 'consonant' });
            silent(index, 'final-long-u-hamza', Boolean(own));
            if (own && accusativeCarrier && next.tanwin) update(after, { transferredVowel: true });
            continue;
        }
        if (previous?.sukoon && !previous.hasAnySoundingVowel && !previous.shadda &&
            !(previous.alif || previous.waw && vowelOf(source[indices[position - 2]]?.attributes || { modifiers: [] }) === 'u' ||
                previous.yud && vowelOf(source[indices[position - 2]]?.attributes || { modifiers: [] }) === 'i')) {
            if (own) {
                if ((a.madda || a.alif_madda) && !bareMater(next, own)) {
                    replace(index, ar.alif, false);
                    vowel(before, 'a', false, a);
                    update(index, { kind: 'mater', longVowel: true, vowelQuality: 'a' });
                } else {
                    vowel(before, own, false, ownVowelOwner);
                    silent(index, 'post-consonantal-hamza', true);
                    if (accusativeCarrier && next.tanwin) update(after, { transferredVowel: true });
                }
            } else silent(index, 'post-consonantal-hamza');
            continue;
        }
        if (precedingVowel && !previousLongA && !previous.tanwin &&
            (a.sukoon || terminal && !own)) {
            lengthen(before, index, precedingVowel);
            continue;
        }
        if (!a.tanwin && own && precedingVowel && !previousLongA && !previous.tanwin) {
            if (ownLong && ['i', 'u'].includes(precedingVowel) && ['i', 'u'].includes(own)) {
                lengthen(before, index, own, bareMater(next, own), ownVowelOwner);
                continue;
            }
            if (precedingVowel === 'a' && own === 'a') {
                lengthen(before, index, 'a', bareMater(next, 'a'), recoveredSoundingVowel(a) ? a : previous);
                continue;
            }
            const glide = precedingVowel === 'i' ? ar.yeh : precedingVowel === 'u' ? 'و' : own === 'i' ? ar.yeh : 'و';
            if (glide === 'و' && after === silentWawIndex && bareMater(next, 'u')) {
                // In prefixed أولئك/أولو/etc. the spelling already provides a
                // waw for the new glide. Reuse it with short /u/, rather than
                // emitting a synthetic waw followed by a second bracketed one.
                vowel(after, own, false, ownVowelOwner);
                characters[after].attributes.hejaziConsonant = true;
                update(after, { kind: 'glide', reason: 'reuse-orthographic-waw' });
                silent(index, 'hamza-before-orthographic-waw');
            } else glideReading(index, glide, own, Boolean(a.madda || a.alif_madda));
            continue;
        }
        if (previousLongA && ['i', 'u'].includes(own) && !a.tanwin) {
            glideReading(index, own === 'i' ? ar.yeh : 'و', own);
            continue;
        }
        // Madda states the long vowel even when the preceding consonant's
        // pointing is omitted; do not invent short vowels for other hamzas.
        if ((a.madda || a.alif_madda) && !precedingVowel && !previousLongA &&
            previous && !previous.waw && !previous.yud && !previous.hasHamza) {
            replace(index, ar.alif, false);
            vowel(before, 'a', false, a);
            update(index, { kind: 'mater', longVowel: true, vowelQuality: 'a' });
            continue;
        }
        if (a.hamza) update(index, { reconstructedHamza: true, reason: 'unresolved' });
    }
    return readings;
}

export { resolveAncientHejaziReading };
