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
import { AynAyn } from "../common-module.js";
import { heb, ar, isSyr, isWordLetter, allHejazi } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";
import { analyzeSyriacMarks } from "./syriac-marks.js";
import { resolveAncientHejaziReading } from "./hejazi-reading.js";
import { resolveUrbanPalestinianReading } from "./urban-palestinian-reading.js";
import { prepareWordReading } from "./word-reading.js";
import { makeSofit, concat, restrictShvaToAlef } from "./word-helpers.js";

let wordsWhereFirstWaWIsSilent =
 [
    "أُولَٰئِكَ",
    "أُولاءِ",
    "أُولُو",
    "أُولِي",
    "أُولَات",
 ].map(word => String(parseWord(word)))
;

let AMR = String(parseWord("عَمْرٍو"));

const DEFAULT_TRANSLITERATION_OPTIONS = Object.freeze({
    replaceShadda: AynAyn.DEFAULT_PREFERENCES.replaceShadda,
    omitDageshFromUngeminatedDaletTav:
    AynAyn.DEFAULT_PREFERENCES.omitDageshFromUngeminatedDaletTav,
    suppressComments: false,
    omitSilentArticleLetters: AynAyn.DEFAULT_PREFERENCES.omitSilentArticleLetters,
    dontUseSofiyot: AynAyn.DEFAULT_PREFERENCES.dontUseSofiyot,
    useHatafPatah4AlifHamzaAbove:
    AynAyn.DEFAULT_PREFERENCES.useHatafPatah4AlifHamzaAbove,
    useHatafQamatz4WawHamzaAbove:
    AynAyn.DEFAULT_PREFERENCES.useHatafQamatz4WawHamzaAbove,
    useShvaForHamzaOnly:
    AynAyn.DEFAULT_PREFERENCES.useShvaForHamzaOnly,
    ignoreStandaloneMadda:
    AynAyn.DEFAULT_PREFERENCES.ignoreStandaloneMadda,
    arabicReadingProfile: AynAyn.DEFAULT_PREFERENCES.arabicReadingProfile,
    urbanPalestinianJimAsZh: AynAyn.DEFAULT_PREFERENCES.urbanPalestinianJimAsZh,
    urbanPalestinianShortO: AynAyn.DEFAULT_PREFERENCES.urbanPalestinianShortO,
    urbanPalestinianSuffixHolamMale: AynAyn.DEFAULT_PREFERENCES.urbanPalestinianSuffixHolamMale,
    taMarbutaSystem: "alternating",
    use4AlifHamzaBelow:
    AynAyn.DEFAULT_PREFERENCES.use4AlifHamzaBelow
});

// Dispatch selected pronunciation projections without changing their linguistic rules.
const ARABIC_READING_RESOLVERS = {
    ancientHejazi: (characters, analysis, options) => ({
        hejaziReadings: resolveAncientHejaziReading(characters, analysis, options)
    }),
    urbanPalestinian: (characters, analysis, options) => ({
        urbanReadings: resolveUrbanPalestinianReading(characters, analysis, options)
    })
};

// Resolve context from parsed letters and modifiers; serialize only after rendering.
function buildTransliterationSequence(text, options, context = undefined) {
    const arabicReadingProfile = AynAyn.resolveArabicReadingProfile(options);
    options=Object.assign({},DEFAULT_TRANSLITERATION_OPTIONS,options||{}, { arabicReadingProfile });
    const {
        replaceShadda, omitDageshFromUngeminatedDaletTav, suppressComments, dontUseSofiyot,
        useHatafPatah4AlifHamzaAbove, use4AlifHamzaBelow,
        useHatafQamatz4WawHamzaAbove,
        useShvaForHamzaOnly
    } = options;
    const word = typeof text === 'string' ? text : text ? String.fromCodePoint(...text) : '';
    const { initials, parsedWord, canInferMissingVowels } = prepareWordReading(word, options, context);
    if (initials) {
        // Initials name letters, so ordinary article/wasla rules do not apply
        // to the abbreviated source. Render each fully written name normally.
        return { options, segments: [
            ...(initials.prefix ? [buildTransliterationSequence(initials.prefix, options)] : []),
            ...initials.words.flatMap((name, index) => [
                ...(index ? [' '] : []), buildTransliterationSequence(name, options)
            ]),
            ...(initials.suffix ? [buildTransliterationSequence(initials.suffix, options)] : [])
        ] };
    }
    const { analysis } = parsedWord;
    const article = analysis.hasArticle === true ? analysis.article : null;
    const articleFoundAt = article ? (article.alifIndex >= 0 ? article.alifIndex : article.lamIndex) : -1;

    const characters = Array.from(parsedWord, character => character.clone());
    const firstLetterIndex = characters.findIndex(character => isWordLetter(String(character)));
    const sourceLetters = characters.map(String).filter(isWordLetter).join('');
    const arabicWord = sourceLetters.length > 0 && allHejazi(sourceLetters);
    // A bare orthographic alif cannot lengthen /i/ or /u/ before the
    // corresponding hamza seat (e.g. مِائَة). Omit it from pronunciation,
    // retaining source positions and permitting only its optional sukun.
    const omittedAlifIndices = new Set();
    if (arabicWord) {
        for (let index = 1; index < characters.length - 1; index++) {
            const attrs = characters[index].attributes;
            const previous = characters[index - 1].attributes, next = characters[index + 1].attributes;
            if (String(characters[index]).normalize('NFKC') !== ar.alif ||
                !attrs.bareAlif || previous.sukoon) continue;
            if (previous.hasOnlyKasrah && next.hamzaOnYud || previous.hasOnlyDamma && next.hamzaOnWaw) {
                omittedAlifIndices.add(index);
            }
        }
    }
    const consonantsOnly = String(parsedWord);
    const silentWawOffset = wordsWhereFirstWaWIsSilent
        .map(candidate => consonantsOnly.indexOf(candidate)).find(offset => offset >= 0) ?? -1;
    const silentWawIndex = silentWawOffset < 0 ? -1 : characters.findIndex((c, index) =>
        index > silentWawOffset && c.attributes.waw && !c.attributes.hamza_above);
    const sourceCharacters = characters.map(character => character.clone());
    const { urbanReadings = null, hejaziReadings = null } = arabicWord
        ? ARABIC_READING_RESOLVERS[arabicReadingProfile]?.(characters, analysis, {
            silentWawIndex, omittedAlifIndices, omitDageshFromUngeminatedDaletTav,
            jimAsZh: options.urbanPalestinianJimAsZh,
            shortOStyle: options.urbanPalestinianShortO,
            suffixHolamMale: options.urbanPalestinianSuffixHolamMale !== false,
            taMarbutaSystem: options.taMarbutaSystem,
            constructState: context?.constructState
        }) ?? {} : {};
    function neighbour(index, step, distance = 1) {
        while (distance-- > 0) {
            do { index += step; } while (omittedAlifIndices.has(index) || hejaziReadings?.get(index)?.kind === 'silent' ||
                urbanReadings?.get(index)?.kind === 'dialect-consumed');
        }
        return characters[index];
    }
    const syriacMarks = analyzeSyriacMarks(characters);
    const resolvedSyriacConsonants = new Set(Array.from(syriacMarks)
        .filter(([, reading]) => reading.kind !== 'unknown')
        .map(([index]) => characters[index].attributes));
    const groups = [];
    const leading = [];
    const wawDaggerAlifOwners = new WeakMap();
    const alifLengtheningOwners = new WeakSet();
    const maddaOwners = new WeakSet();
    const firstAttributes = characters[0]?.attributes || {};
    const hasPronouncedTanwin = attributes => (attributes?.modifiers || []).some(modifier =>
        (modifier.attributes?.tanwin ||
            (modifier.character.codePointAt(0) >= 0x064B && modifier.character.codePointAt(0) <= 0x064D)) &&
        modifier.realization !== 'silent');
    const tanwinOwner = characters.find(character => hasPronouncedTanwin(character.attributes));
    // Trailing controls and unattached marks are not additional word endings.
    const tanwinEndIndex = tanwinOwner
        ? characters.findLastIndex(character => isWordLetter(String(character))) : -1;
    const tanwin = tanwinOwner
        ? marks(tanwinOwner.attributes.tanwin, tanwinOwner.attributes)
            .filter(item => item.realization !== 'silent') : [];
    if (hejaziReadings?.get(characters.indexOf(tanwinOwner))?.transferredVowel) {
        for (const item of tanwin) item.attributes = { ...item.attributes, h: heb.nun_sofit, vowel: false };
    }
    let silentWawUsed = hejaziReadings?.get(silentWawIndex)?.reason === 'reuse-orthographic-waw';

    function literal(character, vowelOwner = null) {
        return { character, attributes: null, vowelOwner };
    }

    function mark(character, attributes, vowelOwner = null) {
        return { character, attributes, vowelOwner };
    }

    function marks(value, attributes, vowelOwner = attributes) {
        const modifiers = attributes.modifiers;
        return Array.from(value || '', character => {
            const modifier = modifiers.find(item => item.character === character);
            return modifier ? { ...modifier, vowelOwner } : literal(character, vowelOwner);
        });
    }

    function appendPreviousVowel(vowel) {
        (groups.at(-1)?.tokens || leading).push(vowel);
    }

    function isBareLengthener(candidate) {
        return candidate?.bareLengthener && !resolvedSyriacConsonants.has(candidate);
    }

    function isKasrahLengthener(candidate, preceding, following) {
        if (!candidate?.shadda && (following?.marbuta || following?.simpleAlif &&
            !following.hamza_above && !following.hamza_below && !following.madda && !following.wasla)) return false;
        const source = preceding?.sourceAttributes;
        const kasrah = preceding?.last_vowel === heb.hiriq ||
            preceding?.hamza_below && !preceding.vowels && !hasPronouncedTanwin(preceding) &&
            (source?.alif || source?.h === alef4);
        return candidate?.yud && kasrah &&
            (isBareLengthener(candidate) || isYudAfterSeatedHamza(candidate, preceding));
    }

    function isYudAfterSeatedHamza(candidate, preceding) {
        return candidate?.plainYud &&
            (!candidate.hasAnySoundingVowel || candidate.shadda) &&
            preceding?.hamzaOnYud;
    }

    const amrOffset = silentWawOffset<0 ? consonantsOnly.indexOf(AMR) : -1;


    for (let index = 0; index < characters.length; index++) {
        if (omittedAlifIndices.has(index)) continue;
        const character = characters[index];
        const attrs = character.attributes;
        const reading = urbanReadings?.get(index) || hejaziReadings?.get(index);
        if (reading?.kind === "dialect-consumed") {
            const comment = !suppressComments && reading.commentSpelling;
            const tokens = reading.annotationSpelling ? [literal(reading.annotationSpelling)] : marks(attrs.tail, attrs);
            if (comment) tokens.unshift(literal(comment));
            groups.push({ sourceIndex: index, source: sourceCharacters[index], attributes: attrs, reading,
                tokens,
                silent: true, consonantSukun: false,
                bracketed: Boolean(comment || !suppressComments && reading.bracketed === true),
                tanwin: [], tail: marks(attrs.nol, attrs) });
            continue;
        }
        const previous = neighbour(index, -1)?.attributes || {};
        if (reading?.kind === 'silent') {
            if (attrs.madda || attrs.madda_above) maddaOwners.add(previous);
            groups.push({ sourceIndex: index, source: sourceCharacters[index], attributes: attrs, reading,
                tokens: [mark('', { hejaziSilent: reading.spelling }), ...marks(attrs.tail, attrs)],
                silent: true, consonantSukun: false, bracketed: false,
                tanwin: index === tanwinEndIndex ? tanwin : [], tail: marks(attrs.nol, attrs) });
            continue;
        }
        const plainAlif = attrs.plainAlif;
        const articleAlif = index === article?.alifIndex || urbanReadings?.get(index)?.articleAlif === true;
        const syriacMark = syriacMarks.get(index);
        const reducedModifiers = new Set(syriacMark?.vowels.map(vowel => vowel.character));

//        if (attrs.hamza_below) attrs.addModifierCharacter(ar.kasrah);

        const next = neighbour(index, 1)?.attributes;
        const sourceNext = characters[index + 1]?.attributes;
        const transferWawDaggerAlif = attrs.waw &&
            !(attrs.shadda || attrs.hamza_above || attrs.hamza_below) &&
            attrs.hasDaggerAlif && previous.hasFatha;
        if (transferWawDaggerAlif) {
            wawDaggerAlifOwners.set(previous, attrs.hasRecoveredModifier(ar.dagger_alif));
            attrs.removeModifierByAttribute('alif', 'transferWawDaggerAlif');
        }

        { //remove sukoon above mothers of lecture
            if (
                attrs?.sukoon  && !attrs.shadda &&
                (
                  attrs.waw && previous.damma && isBareLengthener(attrs) ||
                  isKasrahLengthener(attrs, previous, next) ||
                  plainAlif && index > firstLetterIndex && !articleAlif
                )
            ) {
                attrs.removeModifierByAttribute('sukoon', 'omitSilentLengthenerSukun');
                //if (attrs.simpleAlif) attrs.addModifierCharacter(ar.a_dead_mother_mark);
            }
        }

        const endOfWord = Boolean(attrs.nol) || !sourceNext ||
            (!sourceNext.h && !sourceNext.sourceAttributes);
        const silentTanwinCarrier = index > 0 && endOfWord && plainAlif && !attrs.maksura &&
            tanwin.some(mark => mark.attributes?.accusative) &&
            (tanwinOwner === characters[index - 1] || tanwinOwner === character &&
                !characters[index - 1]?.attributes.hasFatha) &&
            !attrs.shadda && attrs.modifiers.every(mark => mark.attributes?.accusative ||
                mark.attributes?.sukoon || mark.attributes?.nol || mark.attributes?.a_dead_mother);
        const lengtheningMaksura = attrs.maksura && endOfWord && !attrs.shadda &&
            previous.hasFatha;
        const vowelOwner = plainAlif && !articleAlif && index > 0 ? previous : attrs;
        if (plainAlif && !articleAlif && !silentTanwinCarrier && (!attrs.maksura || lengtheningMaksura) && index > 0) {
            // Shadda/dagesh tokens must not separate this alif from the
            // preceding consonant's fatha when the output is rendered.
            alifLengtheningOwners.add(previous);
        }
        const lengtheningAndConsonantalYud = attrs.shadda && isKasrahLengthener(attrs, previous, next);
        if (lengtheningAndConsonantalYud && endOfWord && parsedWord.menuqqad &&
            !attrs.hasAnySoundingVowel && !attrs.sukoon) {
            attrs.addRecoveredModifier(ar.kasrah, 'unconditional', 1, 'restoreKasrahForKasrahLengthener');
        }

       if (attrs.waw && amrOffset>=0 && (index>amrOffset) && (index < (amrOffset+AMR.length))) {
            // واو عَمْرٍو
            //attrs.addModifierCharacter(ar.a_dead_mother_mark);
           attrs.a_dead_mother = true;
        }

        const syriac = isSyr(String(character));
        const syriacSilent = syriac && Boolean(syriacMark
            ? syriacMark.kind === 'mtalqana' : attrs.silent_letter);
        // The shared table contains a pre-bracketed wasla for legacy callers.
        // Here the group owns that annotation, including comment suppression.
        const baseAttributes = attrs.wasla
            ? { ...attrs.sourceAttributes, h: heb.alef } : attrs.sourceAttributes ||
                (String(character) === heb.alef ? { h: heb.alef } : null);
        // Shadda has already been recovered. Omit only the Arabic mapping's
        // plosive mark; gemination and independent source marks keep dagesh.
        if (baseAttributes && omitDageshFromUngeminatedDaletTav && !attrs.shadda &&
            /^[دتة]$/u.test(String(character))) {
            baseAttributes.h = baseAttributes.h.replace(heb.dagesh, '');
        }
        if (baseAttributes) {
            if (reading?.baseSpelling) baseAttributes.h = reading.baseSpelling;
            if (reading?.reconstructedHamza) baseAttributes.reconstructedHamza = true;
            if (reading?.taMarbutaState) baseAttributes.taMarbutaState = reading.taMarbutaState;
            baseAttributes.articleAlif = articleAlif;
            baseAttributes.tanwinCarrier = silentTanwinCarrier;
            baseAttributes.lengtheningMaksura = lengtheningMaksura;
            baseAttributes.pureLongAlif = plainAlif && !articleAlif && index > 0 && !attrs.maksura && !silentTanwinCarrier &&
                !(attrs.hasAnySoundingVowel || attrs.a_dead_mother || attrs.silent_letter ||
                  attrs.dagesh || attrs.antidagesh || attrs.geresh);
        }
        if (baseAttributes?.marbuta) {
            // Shadda/dagesh may follow the vowel in the rendered sequence.
            const previousGroup = groups.findLast(group => group.attributes === previous);
            baseAttributes.precedingVowel = Boolean(previous.vowels || previousGroup?.reading?.vowelSpelling);
        }
        const alifHamzaAbove = attrs.alifHamzaAbove;
        if (baseAttributes && (alifHamzaAbove || attrs.hamza || attrs.hamza_above || attrs.hamza_below)) {
            baseAttributes.hamzaConsonant = true;
            if (alifHamzaAbove) baseAttributes.alif = true;
            baseAttributes.lengthenedKasrah = Boolean(isKasrahLengthener(next, attrs, neighbour(index, 1, 2)?.attributes));
            baseAttributes.hamza_above = attrs.hamza_above || alifHamzaAbove;
            baseAttributes.hamza_below = attrs.hamza_below;
            // Missing pointing is not sukun. Resolve this before vowels can
            // move to shuruk; hamza-below already implies kasra. A final alif
            // can carry hamza's tanwin, and initial alef needs no extra mark.
            baseAttributes.unknownHamzaVowel = arabicWord && index !== firstLetterIndex &&
                !attrs.hasAnySoundingVowel && !attrs.sukoon && !attrs.hamza_below && !attrs.madda &&
                !(next?.plainAlif && hasPronouncedTanwin(next));
            // The extra alef carries a written vowel, not an unknown one.
            // An explicit sukun supplies shva through the modifier tokens.
            if (alifHamzaAbove && !attrs.hasAnySoundingVowel) {
                baseAttributes.h = heb.alef + (attrs.sukoon ? '' : heb.shva);
            }
            if (attrs.waw && attrs.hamza_above) baseAttributes.hamza_above_waw = true;
            if (attrs.yud && attrs.hamza_above) baseAttributes.hamza_above_ya = true;
        }
        if (baseAttributes && (baseAttributes.hamzaConsonant || attrs.madda)) {
            const preceding = groups.findLast(group => !group.silent || group.tail.length);
            baseAttributes.afterConsonantSukun = arabicWord && Boolean(preceding?.consonantSukun);
            if (baseAttributes.afterConsonantSukun) {
                if (baseAttributes.h === alef4) baseAttributes.alif = true;
                if (!attrs.madda) baseAttributes.h = heb.alef;
                for (const token of preceding.tokens) {
                    if (token.attributes?.sukoon) token.attributes.beforeHamzaSukun = true;
                }
            }
        }
        let base = mark(String(character), baseAttributes, vowelOwner);
        if (urbanReadings && reading?.baseSpelling) base.dialectChange = true;
        let vowels = marks(attrs.vowels_without_tanwin ??
            (attrs.tanwin ? '' : attrs.vowels), attrs, vowelOwner)
            .filter(item => item.realization !== 'silent');
        // A written fatha alongside dagger alif is one long /a:/, not a
        // separate short vowel plus an independent alef. Keep the dagger
        // alif token as the vowel carrier; otherwise its rendering can leak
        // an extra Hebrew alef when the source marks are in canonical order.
        if (attrs.hasDaggerAlif && attrs.hasFatha) {
            vowels = vowels.filter(vowel => !vowel.attributes?.fatha);
        }
        if (baseAttributes?.afterConsonantSukun) {
            vowels = vowels.filter(vowel => !vowel.attributes?.sukoon);
        }
        if (syriacMark?.kind === 'marhetana') {
            vowels = vowels.filter(vowel => !reducedModifiers.has(vowel.character) &&
                !vowel.attributes?.sukoon && vowel.character !== heb.shva);
            const spellings = syriacMark.vowels.length
                ? [...new Set(syriacMark.vowels.map(vowel => vowel.spelling))] : [heb.shva];
            vowels.push(...spellings.map(h => literal(h, vowelOwner)));
        }
        const silentDaggerWaw = transferWawDaggerAlif && !hasPronouncedTanwin(attrs) &&
            vowels.every(vowel => vowel.attributes?.sukoon || vowel.character === heb.shva);
        if (silentDaggerWaw) {
            attrs.removeModifierByAttribute('sukoon', 'omitSilentLengthenerSukun');
            vowels = [];
            // This token is the silent carrier of the preceding long vowel.
            // Retain that role for following letters such as ta marbuta.
            Object.assign(baseAttributes, { silentDaggerWaw: true, vowel: true });
        }
        let nextShuruk = !reading?.vowelSpelling && next?.waw && attrs.damma && !syriacMark?.vowels.length && isBareLengthener(next);
        if (nextShuruk && !silentWawUsed && silentWawOffset >= 0 && index >= silentWawOffset) {
            next.addModifierCharacter(ar.a_dead_mother_mark, true, false, 'rendering', null, 'renderShuruk');
            silentWawUsed = true;
            nextShuruk = false;
        }
        const shuruk = attrs.waw && previous.damma && !syriacMarks.get(index - 1)?.vowels.length && isBareLengthener(attrs);
        const recoveredShuruk = shuruk && previous.hasRecoveredModifier?.(ar.damma);
        // These are rendering choices; retain the original vowel on the parsed
        // preceding consonant so the following waw can still recognize shuruk.
        if (nextShuruk) {
            vowels = vowels.filter(vowel => !vowel.attributes?.damma);
            // Waw now carries the vowel, so hamza retains its consonantal shva.
            if (baseAttributes?.hamzaConsonant && baseAttributes.alif) {
                baseAttributes.h = heb.alef + (baseAttributes.afterConsonantSukun ? '' : heb.shva);
            }
        }
        // In ؤْوُو, the last waw carries shuruk. Mark the intermediate waw,
        // whose damma was transferred, separately from hamza's own waw seat.
        const wawCarrierAfterHamza = nextShuruk && attrs.waw &&
            previous.hamzaOnWaw &&
            !(attrs.shadda || attrs.hamza_above || attrs.hamza_below) &&
            vowels.every(vowel => vowel.attributes?.sukoon);
        if (shuruk) attrs.dagesh = true;

        if (attrs.madda || attrs.madda_above) {
            // A written lengthener can carry maddah while its vowel point is
            // on the preceding consonant. Shuruk keeps its point on waw.
            const precedingVowel = plainAlif && index > firstLetterIndex || silentDaggerWaw ||
                isKasrahLengthener(attrs, previous, next) || !shuruk &&
                (attrs.yud || attrs.waw || /^[\u06E5\u06E6]$/u.test(String(character))) &&
                isBareLengthener(attrs) && previous.hasAnySoundingVowel;
            maddaOwners.add(nextShuruk ? next : precedingVowel ? previous : attrs);
            if (!nextShuruk && !precedingVowel && !attrs.madda && !attrs.hasAnySoundingVowel &&
                !attrs.hamza_below && !shuruk) base.maddaCarrier = true;
        }

        if (reading?.vowelSpelling) {
            // Length supplied by a lost hamza needs no artificial alef/yud.
            // Keep the source attributes for neighbouring letters' vowel roles.
            // Shortening final /ī/ drops the yud while retaining the hiriq.
            const retainedPoint = urbanReadings && (reading.vowelFrom === reading.vowelQuality ||
                reading.vowelFrom === 'ī' && reading.vowelSpelling === heb.hiriq);
            const recoveredModifier = reading.recoveredModifier || retainedPoint && vowels.some(vowel =>
                vowel.attributes?.h === reading.vowelSpelling && vowel.attributes.recoveredModifier);
            vowels = reading.vowelSpelling === heb.qamats
                ? [mark(ar.dagger_alif, { h: heb.qamats, vowel: true, alif: true,
                    recoveredModifier }, vowelOwner)]
                : [{ ...literal(reading.vowelSpelling, vowelOwner), recoveredModifier,
                    dialectChange: Boolean(urbanReadings && !retainedPoint) }];
        }

        if (baseAttributes?.h === heb.alef) {
            // Use the remaining rendered vowels: damma transferred to shuruk
            // does not vocalize this alef. Gemination and final tanwin can.
            const vowelSpelling = vowels.map(vowel => vowel.attributes?.h ?? vowel.character).join('');
            baseAttributes.vocalizedAlef = !silentTanwinCarrier && Boolean(vowelSpelling ||
                attrs.shadda && replaceShadda || endOfWord && tanwin.length);
        }

        if (attrs.alif_madda && attrs.alif) {
            base = mark(ar.alif_madda, {
                h: heb.alef + heb.qamats + heb.metegOrSilluq, alif_madda: true,
                afterConsonantSukun: baseAttributes.afterConsonantSukun
            }, vowelOwner);
        }
        if (attrs.maksura && (attrs.shadda || !endOfWord)) {
            base = mark(ar.yeh, { h: heb.yud, yud: true }, vowelOwner);
        }
        if (syriac && attrs.geresh && attrs.kaf) base = literal(heb.tsadi, vowelOwner);

        // The first yud is the mater of long /i/, not a shadda duplicate.
        const tokens = lengtheningAndConsonantalYud ? [literal(heb.yud), base] : [base];
        const yudShadda = attrs.shadda && base.attributes?.yud && !base.attributes?.hamzaConsonant;
        if (attrs.shadda) {
            if (replaceShadda && !yudShadda) {
                tokens[0] = { ...base, attributes: { ...base.attributes, geminationFirstHalf: true } };
                tokens.push(mark(ar.sukoon, { h: heb.shva, vowel: true, sukoon: true, geminationShva: true }), base);
            } else if (!replaceShadda) {
                const recoveredModifier = attrs.modifiers.some(modifier =>
                    modifier.character === ar.shadda && modifier.attributes?.recoveredModifier);
                tokens.push(...vowels, mark(ar.shadda, { h: ar.shadda, shadda: true, recoveredModifier }));
                vowels = [];
            }
        }
        const reducedDagesh = attrs.modifiers.some(modifier =>
            modifier.attributes?.dagesh && reducedModifiers.has(modifier.character));
        if (attrs.dagesh && !reducedDagesh || yudShadda) {
            tokens.push({ ...literal(attrs.mem ? heb.patah : syriac && attrs.waw ? heb.holam : heb.dagesh, vowelOwner),
                maddaCarrier: shuruk, recoveredModifier: recoveredShuruk });
        }
        const antidagesh = marks(attrs.antidagesh, attrs)
            .filter(modifier => !reducedModifiers.has(modifier.character));
        if (antidagesh.length) {
            if (attrs.mem) tokens.push(literal(heb.hiriq));
            else if (syriac && attrs.waw) tokens.push(literal(heb.shuruk));
            else if (syriac && attrs.yud) appendPreviousVowel(literal(heb.hiriq));
            else tokens.push(...antidagesh);
        }
        const syriacGeresh = syriac && attrs.geresh && (attrs.gamal || attrs.kaf);
        if (attrs.geresh && !syriacGeresh) tokens.push(...marks(attrs.geresh, attrs));
        if (attrs.silent_letter && !syriac) tokens.push(...marks(attrs.silent_letter, attrs));
        tokens.push(...vowels);
        if (reading?.beforeSpelling) tokens.unshift(mark('', { hejaziSilent: reading.beforeSpelling }));
        if (attrs.hamza_above && !attrs.base_hamza_above && !baseAttributes?.hamzaConsonant) tokens.push(...marks(ar.hamza_above, attrs));
        if (attrs.hamza_below && !attrs.base_hamza_below && !baseAttributes?.hamzaConsonant) tokens.push(...marks(ar.hamza_below, attrs));
        tokens.push(...marks(attrs.tail, attrs));

        if (endOfWord) {
            // A pronounced final Syriac he is consonantal /h/: mark Hebrew
            // he with mappiq. Silence and unresolved readings cannot assert it.
            const syriacHe = syriac && baseAttributes?.h === heb.hey &&
                !syriacSilent && !attrs.a_dead_mother && syriacMark?.kind !== 'unknown';
            if ((attrs.arabic_hey && reading?.kind !== 'possessive-suffix') || (syriacHe && !attrs.dagesh)) {
                tokens.splice(1, 0, literal(heb.dagesh));
            }
            if (attrs.syame) {
                if (tokens.length === 1) {
                    if (!previous.last_vowel) appendPreviousVowel(literal(heb.tzeyre));
                    else if (previous.last_vowel !== heb.tzeyre) tokens.push(literal(heb.tzeyre));
                }
                if (!suppressComments) tokens.push(literal('(רבים)'));
            }
        }
        if (syriacGeresh) tokens.push(literal(heb.geresh));

        // Parser indices also cover prefixed/contracted articles. Never hide
        // a shared stem lam, or choose one of several article/no-article readings.
        const articleAssimilation = article?.sharedLam === false &&
            index === article.lamIndex && article.sunLetter ||
            urbanReadings?.articleAssimilation?.has(index) === true;

        const articleAssimilationCrutch =
            index === 1 &&
            (firstAttributes.simpleAlif || firstAttributes.wasla) &&
            !firstAttributes.hasKasrah &&
            attrs.lam && next?.sun && !next.lam &&
            parsedWord.menuqqad && !attrs.vowels && !(attrs.shadda && !replaceShadda);

        if (
            index === 1 &&
            //consonantsOnly.startsWith('ال') &&
            articleAssimilationCrutch && !articleAssimilation
        ) {
            console.log('article found at: '+articleFoundAt);
            console.log(text);
            console.log(analysis);
        }



        const wasla = attrs.wasla ||
            (index === 0 && plainAlif && !attrs.maksura && context?.prevWord && !context.standaloneWord);
        const initialVocalizedAlef = reading?.initialVowel || index === firstLetterIndex &&
            (baseAttributes?.hamzaConsonant || baseAttributes?.h?.startsWith(heb.alef)) &&
            (attrs.vowels || attrs.sukoon || attrs.madda || baseAttributes?.hamzaConsonant);
        const silent = !initialVocalizedAlef && !attrs.madda && Boolean(syriacSilent || articleAssimilation ||
            wawCarrierAfterHamza || wasla || attrs.a_dead_mother || lengtheningMaksura ||
            tanwin.length && attrs.maksura || silentDaggerWaw || silentTanwinCarrier);
        groups.push({
            sourceIndex: index, source: sourceCharacters[index], attributes: attrs, baseAttributes: base.attributes,
            reading, wasla, silentArticleLetter: arabicWord && silent && Boolean(wasla || articleAssimilation),
            shuruk, nextShuruk, recoveredShuruk, lengtheningYud: isKasrahLengthener(attrs, previous, next),
            lengtheningAndConsonantalYud, vowels, vowelOwner,
            tokens,
            silent,
            // Lengthening matres have already lost their sukun. An unresolved
            // bare waw/yud still needs a preceding vowel or sukun to prove its role.
            consonantSukun: !silent && isWordLetter(String(character)) && !attrs.nol && !attrs.madda &&
                Boolean(attrs.sukoon) && !attrs.hasAnySoundingVowel && !reading?.vowelQuality &&
                (!(attrs.waw || attrs.yud) || Boolean(attrs.shadda || previous.vowels || previous.sukoon)),
            bracketed: !suppressComments && (reading?.bracketed === true ||
                !silentDaggerWaw && !silentTanwinCarrier && silent),
            tanwin: index === tanwinEndIndex ? tanwin : [],
            tail: marks(attrs.nol, attrs)
        });
    }

    // Each item retains parser metadata. Boundaries and inserted Hebrew marks
    // are explicit literals, never characters recovered from an output string.
    const sequence = [...leading];
    for (const group of groups) {
        if (suppressComments && options.omitSilentArticleLetters && group.silentArticleLetter) {
            sequence.push(...group.tanwin, ...group.tail);
            continue;
        }
        if (group.bracketed) sequence.push({ boundary: 'open' });
        sequence.push(...group.tokens.map(item => ({ ...item, sourceBracketed: group.bracketed })));
        if (group.bracketed) sequence.push({ boundary: 'close' });
        sequence.push(...group.tanwin);
        sequence.push(...group.tail);
    }

    return { sequence, groups, characters, sourceCharacters, options, arabicWord,
        canInferMissingVowels, hejaziReadings, urbanReadings, wawDaggerAlifOwners, alifLengtheningOwners, maddaOwners };
}

// Hebrew serialization consumes the same source-aware reading sequence as Latin.
// Keep its spelling preferences and legacy mark ordering local to this renderer.
function renderHebrewSequence(readingSequence, onRecoveredModifier) {
    const { options } = readingSequence;
    if (readingSequence.segments) return readingSequence.segments.reduce((text, segment) =>
        text + (typeof segment === 'string' ? segment : renderHebrewSequence(segment,
            onRecoveredModifier && (index => onRecoveredModifier(text.length + index)))), '');
    const { sequence, groups, arabicWord, canInferMissingVowels, hejaziReadings, urbanReadings,
        wawDaggerAlifOwners, alifLengtheningOwners, maddaOwners } = readingSequence;
    const { suppressComments, dontUseSofiyot, use4AlifHamzaBelow,
        useHatafPatah4AlifHamzaAbove, useHatafQamatz4WawHamzaAbove, useShvaForHamzaOnly } = options;
    const lengthenedAOwners = new WeakSet(), expandedHamzaLongAOwners = new WeakSet(),
        renderedMaddaOwners = new WeakSet();
    function lengthenA(item) {
        const owner = item.vowelOwner;
        if (owner && lengthenedAOwners.has(owner)) return '';
        if (owner) lengthenedAOwners.add(owner);
        return heb.qamats;
    }

    function annotation(...children) {
        return { children };
    }

    function pointed(text, recoveredModifier, from = 0) {
        return text && recoveredModifier && onRecoveredModifier ? { text, recoveredModifier, from } : text;
    }

    function dialectSpelling(text) {
        return text && onRecoveredModifier ? { text, dialectChange: true } : text;
    }

    function tokenSpelling(item) {
        const text = item.attributes?.h ?? item.character;
        return item.dialectChange || item.source === 'dialect' ? dialectSpelling(text) :
            pointed(text, item.attributes?.recoveredModifier || item.recoveredModifier);
    }

    function hamzaKasrah(vowel, writtenVowel = true) {
        switch (use4AlifHamzaBelow) {
            case 'alefWithHatafHiriq': return heb.shva + heb.hiriq;
            case 'alefWithHatafSegol': return heb.hataf_segol;
            default: return (writtenVowel ? '' : heb.shva + heb.alef) + vowel.h;
        }
    }

    function hamzaVowel(vowel, lengthenedKasrah = false, afterConsonantSukun = false, writtenVowel = true) {
        const h = vowel.forward ? vowel.h.slice(0, -1) : vowel.h;
        if (afterConsonantSukun && [heb.patah, heb.hiriq, heb.kubuts].includes(h)) return h;
        if (lengthenedKasrah && !vowel.forward && h === heb.hiriq) {
            return (writtenVowel ? '' : heb.shva + heb.alef) + heb.hiriq;
        }
        if (h === heb.hiriq) return vowel.forward && use4AlifHamzaBelow === 'alefWithHatafSegol'
            ? heb.shva + heb.hiriq : hamzaKasrah({ h }, writtenVowel);
        if (h === heb.kubuts) return useHatafQamatz4WawHamzaAbove
            ? heb.hataf_qamats : h;
        if (h === heb.patah) return useHatafPatah4AlifHamzaAbove === true
            ? heb.hataf_patah : h;
        return null;
    }

    function simpleAlif(attrs) {
        return attrs?.alif && !attrs.vowel && !attrs.maksura &&
            !(attrs.articleAlif || attrs.hamzaConsonant || attrs.hamza_above || attrs.hamza_below || attrs.alif_madda);
    }

    let skip = 0;
    function nextUnbracketedAlefIsVocalized(index) {
        for (let nextIndex = index + 1; nextIndex < sequence.length; nextIndex++) {
            const item = sequence[nextIndex];
            if (item.boundary || item.sourceBracketed || item.attributes?.hejaziSilent) continue;
            const attrs = item.attributes;
            if (!attrs) return false;
            // Hamza normally has shva/hataf; maddah retains its pointed alef.
            // A silent seat annotation does not block this adjacency.
            return Boolean(attrs.hamzaConsonant && (!attrs.afterConsonantSukun || attrs.hamza_below) ||
                attrs.vocalizedAlef || attrs.alif_madda);
        }
        return false;
    }

    function renderToken(item, previous, next, afterNext, vocalizedAlefNext) {
        const attrs = item.attributes;
        if (!attrs) return tokenSpelling(item);
        if (attrs.hejaziSilent) return suppressComments ? '' : annotation(attrs.hejaziSilent);
        // Its own vowel identifies this alef as the pronounced glottal stop.
        if (attrs.alif_madda) return heb.alef + lengthenA(item);
        const knownFatha = item.vowelOwner?.hasFatha;
        const inferredFatha = !knownFatha || item.vowelOwner?.hasRecoveredModifier?.(ar.fatha);
        // Qamats already preserves /a:/. Omit only its bare source alif before
        // any vocalized alef; annotated letters do not block this.
        // Hamza and inserted vowel-carrier alefs have no pureLongAlif flag.
        const hasLongA = lengthenedAOwners.has(item.vowelOwner) || item.vowelOwner?.last_vowel === heb.qamats ||
            item.vowelOwner?.vowels?.includes(heb.qamats);
        if (attrs.pureLongAlif && hasLongA && vocalizedAlefNext) return '';
        if (attrs.geminationShva || attrs.beforeHamzaSukun) {
            return { preservedShva: true, recoveredModifier: attrs.recoveredModifier };
        }
        if (attrs.geminationFirstHalf && attrs.hamzaConsonant &&
            (attrs.alif || attrs.hamza || attrs.hamza_above_ya || attrs.hamza_above_waw || attrs.h === alef4)) {
            const seat = attrs.hamza_above_waw ? (suppressComments ? '' : annotation(heb.waw)) :
                attrs.hamza_above_ya && !suppressComments ? annotation(heb.yud) : '';
            return [seat, heb.alef];
        }
        if (attrs.unknownHamzaVowel) {
            const seat = attrs.hamza_above_ya ? heb.yud : attrs.hamza_above_waw && next ? heb.waw : '';
            const spelling = heb.alef + ar.hamza_above;
            return seat && !suppressComments ? [annotation(seat), spelling] : spelling;
        }
        if (simpleAlif(attrs) && expandedHamzaLongAOwners.has(item.vowelOwner)) return '';
        if (attrs.tanwinCarrier) return suppressComments ? '' : annotation(heb.alef);
        if (attrs.lengtheningMaksura) return attrs.h;
        if (attrs.silentDaggerWaw) return suppressComments ? heb.waw : annotation(heb.waw);
        if (attrs.fatha && (wawDaggerAlifOwners.has(item.vowelOwner) || alifLengtheningOwners.has(item.vowelOwner))) {
            return pointed(lengthenA(item), attrs.recoveredModifier || wawDaggerAlifOwners.get(item.vowelOwner));
        }
        if (next) {
            // The same hamza vowel policy applies to a short vowel and its
            // tanwin form. Retain nun separately from the hamza's vowel/seat.
            const accusativeCarrier = simpleAlif(next) && afterNext?.forward && afterNext.accusative;
            const hamzaMark = accusativeCarrier ? afterNext : next;
            const hamzaMarkSpelling = attrs.hamzaConsonant && hamzaMark.vowel
                ? hamzaVowel(hamzaMark, attrs.lengthenedKasrah, attrs.afterConsonantSukun) : null;
            if (hamzaMarkSpelling !== null) {
                skip += accusativeCarrier ? 2 : 1;
                let spelling = heb.alef + hamzaMarkSpelling;
                if (!hamzaMark.forward && hamzaMark.fatha &&
                    (simpleAlif(afterNext) || alifLengtheningOwners.has(item.vowelOwner) || wawDaggerAlifOwners.has(item.vowelOwner))) {
                    if (simpleAlif(afterNext)) skip++;
                    spelling = heb.alef + lengthenA(item);
                    expandedHamzaLongAOwners.add(item.vowelOwner);
                }
                if (!hamzaMark.forward && afterNext?.shadda && spelling.startsWith(heb.alef + heb.shva + heb.alef)) {
                    skip++;
                    spelling = heb.alef + heb.shva + ar.shadda + spelling.slice(2);
                }
                const nun = hamzaMark.forward ? heb.nun_sofit : '';
                const ending = accusativeCarrier && next.tanwinCarrier && !suppressComments
                    ? [annotation(heb.alef), nun] : [nun];
                const vocalized = pointed(spelling, hamzaMark.recoveredModifier ||
                    hamzaMark.fatha && wawDaggerAlifOwners.get(item.vowelOwner));
                if (attrs.hamza_above_waw) {
                    return [suppressComments ? '' : annotation(heb.waw), vocalized, ...ending];
                }
                if (attrs.hamza_above_ya && !suppressComments) return [annotation(heb.yud), vocalized, ...ending];
                return [vocalized, ...ending];
            }
            const shadda = attrs.shadda ? ar.shadda : '';
            if (attrs.fatha && next.alif && !(next.articleAlif || next.hamza_above || next.hamza_below)) {
                const result = [pointed(shadda + lengthenA(item), attrs.recoveredModifier)];
                if (next.maksura) {
                    skip++;
                    result.push(suppressComments ? heb.yud : annotation(heb.yud));
                }
                return result;
            }
            // Without a confirmed qamats, retain an unvocalized source alif.
            // The vocalized-alef cleanup above never guesses a missing vowel.
            // Resolve the legacy single carrier in ماء / ماءٌ here instead
            // of merging arbitrary alefs after the seat metadata is lost.
            if (simpleAlif(attrs) && next.hamzaConsonant && !next.hamza_above_ya) {
                if (afterNext?.vowel && hamzaVowel(afterNext) !== null) return knownFatha ? '' : attrs.h;
                // An unmarked terminal waw-hamza keeps its legacy bare
                // hamza spelling; it does not render a separate waw seat.
                const terminalWawHamza = next.hamza_above_waw && !afterNext && previous?.fatha;
                if ((canInferMissingVowels || knownFatha) && (!next.hamza_above_waw || terminalWawHamza) &&
                    !(next.hamza_below && use4AlifHamzaBelow === 'alefWithHatafSegol')) {
                    return pointed(lengthenA(item), inferredFatha);
                }
            }
            if (next.hamza_above_waw &&
                !(attrs.vowel || (attrs.alif && previous?.fatha && !(attrs.hamza_above || attrs.hamza_below)))) {
                // The seat alone cannot distinguish the two possible dammas.
                // Proven preceding damma was attached during source recovery.
                return tokenSpelling(item);
            }
            if (attrs.hamza_above_waw) {
                const seat = suppressComments ? '' : annotation(heb.waw);
                let result = heb.alef;
                if (next.vowel) {
                    if (next.fatha) {
                        skip++;
                        result += heb.hataf_patah;
                    } else if (next.damma) {
                        result += heb.shva + heb.alef;
                    } else if (next.kasrah) {
                        skip++;
                        result += hamzaKasrah(next);
                    }
                } else if (!attrs.afterConsonantSukun) result += heb.shva;
                return [seat, pointed(result, next.recoveredModifier && !next.damma)];
            }
            if (attrs.hamza_above_ya && next.vowel && !next.sukoon) {
                let result = heb.alef;
                if (next.fatha) {
                    skip++;
                    result += heb.hataf_patah;
                } else if (next.damma) {
                    skip++;
                    result += heb.shva + heb.alef;
                } else if (next.kasrah) {
                    skip++;
                    result += hamzaKasrah(next);
                }
                const vocalized = pointed(result, next.recoveredModifier);
                return suppressComments ? vocalized : [annotation(heb.yud), vocalized];
            }
            if (attrs.maksura) {
                if (next.alif && next.vowel) skip++;
                const result = attrs.h + shadda;
                return suppressComments ? result : annotation(result);
            }
            if (attrs.hamza && next.vowel) {
                if (previous?.h?.endsWith(heb.shva)) return heb.alef;
                if (next.fatha && afterNext?.alif && !(afterNext.hamza_below || afterNext.hamza_above)) {
                    skip += 2;
                    const base = attrs.h + heb.alef;
                    return pointed(base + lengthenA(item), next.recoveredModifier, base.length);
                }
                return attrs.h/* + heb.alef*/;
            }
            if (simpleAlif(attrs) && next.marbuta) {
                return previous?.fatha || !canInferMissingVowels && !knownFatha
                    ? attrs.h : pointed(lengthenA(item) + attrs.h, inferredFatha);
            }
            if (previous && !previous.vowel && attrs.alif && next.fatha && (canInferMissingVowels || knownFatha)) {
                skip++;
                return pointed(lengthenA(item) + heb.alef, next.recoveredModifier);
            }
        }
        if (attrs.alif && attrs.vowel && attrs.h === heb.qamats) {
            return pointed(lengthenA(item), attrs.recoveredModifier);
        }
        if (attrs.hamza_above_ya) {
            return [suppressComments ? '' : annotation(heb.yud), heb.alef + (attrs.afterConsonantSukun ? '' : heb.shva)];
        }
        if (attrs.marbuta && (attrs.precedingVowel || previous?.alif || previous?.vowel)) {
            const taMarbuta = attrs.h.substring(1);
            if (attrs.taMarbutaState === 'never' || attrs.taMarbutaState === 'silent' && suppressComments) {
                return dialectSpelling(heb.hey);
            }
            if (attrs.taMarbutaState === 'pronounced') return taMarbuta.replace('|', '');
            if (attrs.taMarbutaState === 'silent') {
                // The consonant is known to be silent: preserve it as an
                // annotation, without the uncertainty separator or vowel.
                return annotation(taMarbuta.replace('|', '').replace(heb.patah, '').replace(heb.dagesh, ''));
            }
            return urbanReadings && suppressComments ? taMarbuta.replace('|', '') : taMarbuta;
        }
        if (previous) {
            if (previous.hamza_below && attrs.kasrah) return '';
        }
        // Hamza-below's table spelling supplies an implicit kasra even when
        // no vowel mark was written. Resolve its option here, like explicit
        // kasra, so a later string replacement cannot contract a long /i/.
        if (attrs.hamza_below && (attrs.h === alef4 || attrs.alif)) {
            return heb.alef + hamzaVowel({ h: heb.hiriq }, attrs.lengthenedKasrah, attrs.afterConsonantSukun, false);
        }
        return tokenSpelling(item);
    }

    function addMadda(rendered, item) {
        const owner = item.vowelOwner;
        if (!owner || !maddaOwners.has(owner) || renderedMaddaOwners.has(owner)) return rendered;
        if (Array.isArray(rendered)) return rendered.map(part => addMadda(part, item));
        const spelling = typeof rendered === 'string' ? rendered : rendered?.text;
        if (!spelling) return rendered;
        const vowel = /[\u05B1-\u05BB\u05C7]/u.exec(spelling);
        if (!vowel && !item.maddaCarrier) return rendered;
        renderedMaddaOwners.add(owner);
        const end = vowel ? vowel.index + 1 : spelling.length;
        const prolonged = spelling.slice(0, end) + heb.metegOrSilluq + spelling.slice(end);
        return rendered.dialectChange ? dialectSpelling(prolonged) : pointed(prolonged, rendered.recoveredModifier,
            rendered.from > end ? rendered.from + 1 : rendered.from);
    }

    const output = [];
    const containers = [output];
    for (let index = 0; index < sequence.length; index++) {
        if (skip) { skip--; continue; }
        const item = sequence[index];
        const destination = containers.at(-1);
        if (item.boundary === 'open') {
            const bracket = annotation();
            destination.push(bracket);
            containers.push(bracket.children);
            continue;
        }
        if (item.boundary === 'close') {
            containers.pop();
            continue;
        }
        // A bracketed letter is an output annotation, regardless of which rule
        // created it. Attach only the tanwin vowel before it and nun after it.
        if (item.attributes?.forward && destination.at(-1)?.children) {
            destination.splice(destination.length - 1, 0, item.attributes.h.slice(0, -1));
            destination.push(item.attributes.h.slice(-1));
            continue;
        }
        let rendered = renderToken(item,
            sequence[index - 1]?.attributes, sequence[index + 1]?.attributes,
            sequence[index + 2]?.attributes, item.attributes?.pureLongAlif && nextUnbracketedAlefIsVocalized(index));
        rendered = addMadda(rendered, item);
        if (rendered && item.attributes?.reconstructedHamza && !suppressComments) {
            const parts = Array.isArray(rendered) ? rendered : [rendered];
            rendered = [{ children: [parts[0]], reconstructed: true }, ...parts.slice(1)];
        }
        if (rendered) destination.push(...(Array.isArray(rendered) ? rendered : [rendered]));
    }

    // Final Hebrew spelling/mark ordering; contextual rules above use parser records.
    function serialize(parts) {
        let text = '';
        const preservedShvaEnds = [], recoveredModifiers = [];
        for (const part of parts) {
            const bracketed = Boolean(part.children);
            const child = bracketed ? serialize(part.children) : {
                text: part.text ?? (part.preservedShva ? heb.shva : part),
                preservedShvaEnds: part.preservedShva ? [1] : [],
                recoveredModifiers: []
            };
            if (part.dialectChange) {
                for (const match of child.text.matchAll(/[^\u05BD]/gu)) child.recoveredModifiers.push(match.index);
            } else if (part.recoveredModifier && onRecoveredModifier) {
                for (const match of child.text.matchAll(/[\u05B0-\u05BC\u05C7\u0651]/gu)) {
                    if (match.index >= (part.from ?? 0)) child.recoveredModifiers.push(match.index);
                }
            }
            const fragment = bracketed ? (part.reconstructed ? '{' : '[') + child.text +
                (part.reconstructed ? '}' : ']') : child.text;
            const combined = concat(text, fragment);
            const offset = combined.length - fragment.length + (bracketed ? 1 : 0);
            preservedShvaEnds.push(...child.preservedShvaEnds.map(end => offset + end));
            // concat can move a vowel point before the previous letter's geresh.
            const movedBeforeGeresh = text.endsWith(heb.geresh) && combined[text.length] === heb.geresh &&
                combined[text.length - 1] !== heb.geresh;
            const positions = child.recoveredModifiers.map(index => offset + index - (index === 0 && movedBeforeGeresh ? 1 : 0));
            if (movedBeforeGeresh && recoveredModifiers.at(-1) === text.length - 1) {
                recoveredModifiers.pop();
                positions.splice(positions[0] === text.length - 1 ? 1 : 0, 0, text.length);
            }
            recoveredModifiers.push(...positions);
            text = combined;
        }
        return { text, preservedShvaEnds, recoveredModifiers };
    }
    const serialized = serialize(output);
    let res = serialized.text;

    if (res.length > 1) {
        const bracketedComment = urbanReadings && groups.some(group => group.bracketed && group.reading?.commentSpelling);
        res = makeSofit(res, dontUseSofiyot, Boolean(hejaziReadings || bracketedComment));
    }
    function cleanSpelling(spelling, points) {
        if (!arabicWord) return spelling;
        spelling = spelling.replace(rx02, rp02);
        spelling = replaceSpelling(spelling, points, rx1, heb.patah, 0);
        spelling = replaceSpelling(spelling, points, rx2, heb.qamats, 0);
        spelling = replaceSpelling(spelling, points, rx4, rp4, 1);
        spelling = replaceSpelling(spelling, points, alef3, alef3_rp, 0, 0);

        if (useHatafPatah4AlifHamzaAbove === true) {
            spelling = replaceSpelling(spelling, points, alef5, alef5_rp, 1, -1);
        }

        if (useHatafQamatz4WawHamzaAbove) {
            spelling = replaceSpelling(spelling, points, alef6, alef6_rp, 1, -1);
        }
        return spelling;
    }

    // Preserve shadda-generated shva and a consonant's sukun before hamza.
    // Cleanup boundaries keep their code-point positions available to filtering.
    const preservedShvas = new Set(), recoveredModifiers = [];
    let start = 0, characterOffset = 0, cleaned = '';
    function appendFragment(end, preserveShva = false) {
        const points = serialized.recoveredModifiers.filter(index => index >= start && index < end)
            .map(index => index - start);
        const fragment = cleanSpelling(res.slice(start, end), points);
        recoveredModifiers.push(...points.map(index => cleaned.length + index));
        cleaned += fragment;
        if (preserveShva) {
            const characters = Array.from(fragment);
            const shvaIndex = characters.lastIndexOf(heb.shva);
            if (shvaIndex >= 0) preservedShvas.add(characterOffset + shvaIndex);
            characterOffset += characters.length;
        }
        start = end;
    }
    for (const end of serialized.preservedShvaEnds) appendFragment(end, true);
    appendFragment(res.length);
    res = cleaned;

    if (arabicWord) {
        // This option describes Arabic hamza, not the resulting Hebrew script.
        // Syriac, Hebrew and mixed-script input must retain their own shvas.
        // Mater-letter sukuns were already suppressed independently above.
        if (useShvaForHamzaOnly) {
            res = restrictShvaToAlef(res, preservedShvas, Boolean(hejaziReadings), recoveredModifiers);
        }
        // Word-initial alef is consonantal, so an auxiliary Alef+Shva is redundant.
        // An alef with Arabic hamza is a separate source consonant, not a carrier.
        res = replaceSpelling(res, recoveredModifiers, rx3, '');
        // Omit plain initial shva, preserving the shva+hiriq hataf notation.
        res = replaceSpelling(res, recoveredModifiers, /^אְ(?!ִ)/, heb.alef, 0, 0);
    }
    if (onRecoveredModifier) recoveredModifiers.forEach(onRecoveredModifier);
    return res;

}

function transliterateWord2(text, options, context = undefined) {
    // The display callback shares positions for recovered marks and dialect changes.
    return renderHebrewSequence(buildTransliterationSequence(text, options, context), context?.onRecoveredModifier);
}

// Keep UTF-16 positions in sync with Hebrew spelling replacements. A replacement
// can inherit the point from one character of the match or from a run of vowels.
function replaceSpelling(text, points, pattern, replacement, targetPoint, sourcePoint) {
    if (!points.length) return text.replace(pattern, replacement);
    const previous = points.splice(0);
    let cursor = 0, shift = 0;
    const result = text.replace(pattern, (match, ...args) => {
        if (match === replacement) return match;
        const index = args.at(-2);
        while (previous[cursor] < index) points.push(previous[cursor++] + shift);
        const end = index + match.length;
        const vowelIndex = sourcePoint === -1 ? end - 1 : index + sourcePoint;
        let recovered = false;
        while (previous[cursor] < end) {
            if (sourcePoint === undefined || previous[cursor] === vowelIndex) recovered = true;
            cursor++;
        }
        if (recovered && targetPoint !== undefined) points.push(index + shift + targetPoint);
        shift += replacement.length - match.length;
        return replacement;
    });
    while (cursor < previous.length) points.push(previous[cursor++] + shift);
    return result;
}

// A vowel carrier after hamza is selected by the vowel preferences.
// Do not collapse it after a preceding consonant with shva.
const alef3=new RegExp(heb.shva+heb.alef+heb.shva+heb.alef+
        "(?!["+heb.kubuts+heb.hiriq+heb.patah+"])","g"),
    alef3_rp=heb.shva+heb.alef,

    alef4 = heb.alef+heb.shva+heb.alef+heb.hiriq,
    alef5 = heb.alef+heb.shva+heb.alef+heb.patah,
    alef5_rp = heb.alef+heb.hataf_patah,
    alef6 = heb.alef+heb.shva+heb.alef+heb.kubuts,
    alef6_rp = heb.alef+heb.hataf_qamats,

    allah0 =heb.alef+heb.lamed+heb.lamed+heb.hey,
    allah1 =heb.alef+heb.patah+heb.lamed+heb.lamed+heb.qamats+heb.hey,

    rx1=new RegExp(heb.patah+"+","g"),
    rx2=new RegExp(
        heb.patah+'*'+heb.qamats+'+'+heb.patah+'*',
        // "("+heb.patah+heb.qamats+")|("+heb.qamats+heb.patah+")|("+heb.qamats+")+",
        "g"
    ),
    rx3 = new RegExp("^"+heb.alef+heb.shva+"(?="+heb.alef+"(?!"+ar.hamza_above+"))"),
    rx4 = new RegExp("("+heb.alef+heb.shva+")+","g"),
    rp4 =heb.alef+heb.shva,

    rx02 =new RegExp(heb.shva+'('+heb.geresh+')?'+heb.alef+heb.shva,"g"),
    rp02 =heb.shva+'$1'+heb.alef+heb.shva
;


export { transliterateWord2, buildTransliterationSequence, renderHebrewSequence };
