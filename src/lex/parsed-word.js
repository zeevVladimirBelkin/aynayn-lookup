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
import { AttributedChar, AttributedString } from "../utils/attributed_strings.js";
import { preprocessInputText } from "../input-preprocessor.js";
import { legacyUtils as utils } from "../legacy/utils-module.js";
import { heb, ar, anySemitic, isWordLetter, transTable } from "../legacy/tables.js";
import { hebConsonants, niqud } from "./word-helpers.js";

const { charcode, decodeUnicode } = utils;
const hebrewVowels = new Set(
    [...niqud].filter(char => char !== heb.dagesh && char !== ar.shadda)
);

function isSemiticVowelMark(character) {
    const t = transTable[charcode(character)];

    return hebrewVowels.has(character) ||
        (anySemitic(character) && Boolean(t?.vowel));
}

function isSemiticConsonant(character) {
    const t = transTable[charcode(character)];

    if (!anySemitic(character)) return false;
    if (hebConsonants.has(character)) return true;
    if (!isWordLetter(character)) return false;

    return !t || Boolean(t.h && !t.opt && !t.nol);
}

class CharacterAttributes {
    #tableEntry;
    #modifierCharacters;
    #baseAttributes;

    static #modifierAttributeNames = new Set([
        "vowels", "vowels_without_tanwin", "last_vowel", "tanwin",
        "dagesh", "antidagesh", "geresh", "silent_letter", "a_dead_mother", "damma",
        "sukoon", "nol", "shadda", "hamza_above", "hamza_below",
        "madda", "madda_above", "wasla", "syame", "tail", "marhetana_or_mtalqana"
    ]);

    constructor(
        attributes = {},
        tableEntry = null,
        modifierCharacters = [],
        baseAttributes = attributes
    ) {
        Object.assign(this, attributes);
        this.#tableEntry = tableEntry;
        this.#modifierCharacters = modifierCharacters.map(
            modifierCharacter => ({ ...modifierCharacter })
        );
        this.#baseAttributes = { ...baseAttributes };
    }

    static forConsonant(t) {
        if (!t) return new CharacterAttributes();

        return new CharacterAttributes({
            ...t,
            t,
            base_hamza_above: Boolean(
                t.hamza_above || t.alif_hamza_above ||
                t.hamza_above_waw || t.hamza_above_ya
            ),
            base_hamza_below: Boolean(t.hamza_below || t.alif_hamza_below)
        }, t);
    }

    static forModifier(t) {
        return new CharacterAttributes(t ? { t } : {}, t);
    }

    // Rendering consumes these snapshots without looking up characters again.
    // Keep the base letter separate from flags accumulated from its modifiers.
    get sourceAttributes() {
        return this.#tableEntry ? { ...this.#tableEntry } : null;
    }

    get modifiers() {
        return this.#modifierCharacters.filter(record => record.appendTail).map(record => ({
            character: record.character,
            attributes: record.recoveredModifier ? { ...record.tableEntry, recoveredModifier: true }
                : record.tableEntry ? { ...record.tableEntry } : null,
            source: record.source ?? (record.recoveredModifier ? "unconditional" : "original"),
            confidence: record.confidence === undefined ? 1 : record.confidence
        }));
    }

    hasRecoveredModifier(character) {
        return this.#modifierCharacters.some(record => record.recoveredModifier &&
            (character === undefined || record.character === character));
    }

    copyRecoveredModifiers(source) {
        for (const record of this.#modifierCharacters) {
            if (!record.appendTail) continue;
            const sourceRecord = source.#modifierCharacters.find(candidate =>
                candidate.character === record.character && candidate.recoveredModifier);
            if (!sourceRecord) continue;
            record.recoveredModifier = true;
            record.source = sourceRecord.source ?? "unconditional";
            record.confidence = sourceRecord.confidence === undefined ? 1 : sourceRecord.confidence;
        }
    }

    hasTableHamzaOrMadda() {
        const t = this.#tableEntry;

        return Boolean(t?.hamza_above || t?.hamza_below || t?.alif_madda);
    }

    get hasAnySoundingVowel() {
        return this.#modifierCharacters.some(({ character, tableEntry }) =>
            character !== heb.shva && !tableEntry?.sukoon && isSemiticVowelMark(character));
    }

    get simpleAlif() {
        const t = this.#tableEntry;
        return t?.alif &&  !Boolean(t?.hamza_above || t?.hamza_below || t?.alif_madda);
    }

    // Base identity stays separate from the current pointing. These getters
    // are recomputed from retained modifiers, so edits and clones cannot
    // leave stale vowel/hamza classifications behind.
    get plainAlif() {
        return Boolean(this.simpleAlif &&
            !(this.hamza_above || this.hamza_below || this.madda || this.wasla || this.shadda));
    }

    get hasOnlySukunModifiers() {
        return this.#modifierCharacters.every(record => !record.appendTail || record.tableEntry?.sukoon);
    }

    get bareAlif() {
        return this.plainAlif && !this.maksura && this.hasOnlySukunModifiers;
    }

    get hasHamza() {
        return Boolean(this.hamza || this.hamza_above || this.hamza_below || this.madda || this.alif_madda);
    }

    get alifHamzaAbove() {
        return Boolean(this.alif_hamza_above || this.alif && this.hamza_above);
    }

    get hamzaOnYud() {
        return Boolean(this.hamza_above_ya || this.yud && this.hamza_above);
    }

    get hamzaOnWaw() {
        return Boolean(this.hamza_above_waw || this.waw && this.hamza_above);
    }

    get plainYud() {
        return Boolean(this.yud && !(this.hamza_above || this.hamza_below || this.a_dead_mother));
    }

    // A neighbour still has to establish whether this candidate lengthens a
    // vowel; a resolved Syriac reading is also a rendering-context decision.
    get bareLengthener() {
        return !this.hejaziConsonant && !(this.hasAnySoundingVowel || this.shadda ||
            this.hamza_above || this.hamza_below || this.a_dead_mother);
    }

    get hasFatha() {
        return this.#modifierCharacters.some(record => record.appendTail && record.tableEntry?.fatha);
    }

    get hasKasrah() {
        return this.#modifierCharacters.some(record => record.appendTail && record.tableEntry?.kasrah);
    }

    get hasDaggerAlif() {
        return this.#modifierCharacters.some(record => record.appendTail && record.character === ar.dagger_alif);
    }

    #hasOnlyVowel(attribute) {
        let found = false;
        for (const record of this.#modifierCharacters) {
            const t = record.tableEntry;
            if (!record.appendTail || !t?.vowel || t.sukoon) continue;
            if (!t[attribute]) return false;
            found = true;
        }
        return found;
    }

    get hasOnlyKasrah() { return this.#hasOnlyVowel('kasrah'); }
    get hasOnlyDamma() { return this.#hasOnlyVowel('damma'); }

    appendString(name, value) {
        this[name] = (this[name] || "") + value;
        return this;
    }

    addRecoveredModifier(character, source = "unconditional", confidence = 1) {
        return this.addModifierCharacter(character, true, true, source, confidence);
    }

    addModifierCharacter(modifierCharacter, appendTail = true, recoveredModifier = false,
        source = recoveredModifier ? "unconditional" : "original", confidence = 1) {
        if (this.#modifierCharacters.length === 0) {
            this.#baseAttributes = { ...this };
        }
        if (this.#modifierCharacters.some(
            record => record.modifierCharacter === modifierCharacter
        )) {
            return this;
        }

        const character = String(modifierCharacter);
        const record = {
            modifierCharacter,
            character,
            tableEntry: modifierCharacter?.attributes?.t ??
                transTable[charcode(character)],
            appendTail,
            recoveredModifier,
            source,
            confidence
        };
        this.#modifierCharacters.push(record);
        this.#applyModifierCharacter(record);
        return this;
    }

    removeModifierByAttribute(attr) {
       // Some modifier attributes (e.g. dagger alif's "alif") are not copied
       // onto the consonant. Match the modifier records themselves.
       if (this.#modifierCharacters) {
         let ac=[];
         for (let c of this.#modifierCharacters) if (!c?.tableEntry?.[attr]) {
             ac.push(c);
         }
         this.#modifierCharacters = ac;
         this.#recalculateModifierAttributes();
       }
    }

    removeModifierCharacter(modifierCharacter) {
        let index = -1;

        for (let i = this.#modifierCharacters.length - 1; i >= 0; i--) {
            const record = this.#modifierCharacters[i];
            if (record.modifierCharacter === modifierCharacter) {
                index = i;
                break;
            }
        }
        if (index < 0) return this;

        this.#modifierCharacters.splice(index, 1);
        this.#recalculateModifierAttributes();
        return this;
    }

    #applyModifierCharacter({ character, tableEntry: t, appendTail }) {
        const isShadda = character === ar.shadda || Boolean(t?.shadda);
        const isTanwin = Boolean(t?.forward) ||
            (character >= "\u064B" && character <= "\u064D");
        const isVowel = !isShadda &&
            (hebrewVowels.has(character) || Boolean(t?.vowel));
        const isDagesh = character === heb.dagesh || Boolean(t?.dagesh);
        const isAntidagesh = Boolean(t?.antidagesh);
        const isGeresh = Boolean(t?.geresh);
        const isSilentLetter = Boolean(t?.silent_letter);
        const isADeadMother = Boolean(t?.a_dead_mother);
        const isDamma = Boolean(t?.damma);
        const isSukoon = Boolean(t?.sukoon);
        const isNol = Boolean(t?.nol);
        const isHamzaAbove = character === ar.hamza_above ||
            Boolean(t?.hamza_above || t?.alif_hamza_above ||
                t?.hamza_above_waw || t?.hamza_above_ya);
        const isHamzaBelow = character === ar.hamza_below ||
            Boolean(t?.hamza_below || t?.alif_hamza_below);
        const isMadda = Boolean( /*t?.madda_above&&t?.alif ||*/ t?.alif_madda);
        const isMaddaAbove = Boolean(t?.madda_above);
        const isWasla = Boolean(t?.alif_wasla);
        const isSyame = Boolean(t?.syame);

        if (isVowel) {
            this.appendString("vowels", character);
            if (!isTanwin) {
                this.appendString("vowels_without_tanwin", character);
                if (t?.h) this.last_vowel = t.h;
            }
        }
        if (isTanwin) this.appendString("tanwin", character);
        if (isDagesh) this.dagesh = isDagesh;
        if (isAntidagesh) this.appendString("antidagesh", character);
        if (isGeresh) this.appendString("geresh", character);
        if (isSilentLetter) this.appendString("silent_letter", character);
        if (t?.marhetana_or_mtalqana) this.marhetana_or_mtalqana = true;
        if (isADeadMother) this.appendString("a_dead_mother", character);
        if (isDamma) this.damma = isDamma;
        if (isSukoon) this.sukoon = isSukoon;
        if (isNol) this.appendString("nol", character);
        if (isShadda) this.shadda = isShadda;
        if (isHamzaAbove) this.hamza_above = isHamzaAbove;
        if (isHamzaBelow) this.hamza_below = isHamzaBelow;
        if (isMadda) this.madda = isMadda;
        if (isMaddaAbove) this.madda_above = true;
        if (isWasla) this.wasla = isWasla;
        if (isSyame) this.syame = isSyame;

        if (
            appendTail &&
            !isVowel && !isTanwin && !isDagesh && !isAntidagesh &&
            !isGeresh && !isSilentLetter && !isADeadMother && !isNol && !isShadda &&
            !isHamzaAbove && !isHamzaBelow && !isMadda && !isMaddaAbove && !isWasla && !isSyame
        ) {
            this.appendString("tail", character);
        }
    }

    #recalculateModifierAttributes() {
        const attributes = { ...this.#baseAttributes };

        for (const [name, value] of Object.entries(this)) {
            if (!CharacterAttributes.#modifierAttributeNames.has(name)) {
                attributes[name] = value;
            }
        }
        for (const name of Object.keys(this)) delete this[name];
        Object.assign(this, attributes);
        for (const record of this.#modifierCharacters) {
            this.#applyModifierCharacter(record);
        }
    }

    clone() {
        return new CharacterAttributes(
            this,
            this.#tableEntry,
            this.#modifierCharacters,
            this.#baseAttributes
        );
    }
}

function expandLigatures(s) {
    var rv='';
    for (const c of preprocessInputText(s)) {
        var t=transTable[charcode(c)];
        rv+=(t&&t.ligature)?t.ligature:c;
    }
    return rv;
}

function parseWord(word, options = undefined) {
    if (typeof word !== 'string') {
        throw new TypeError('parseWord expects a plain string');
    }

    const characters = [];
    let numberOfConsonants = 0;
    let previousConsonant = null;
    let parserInput = expandLigatures(word);
    const menuqqad = [...parserInput].some(isSemiticVowelMark);

    // Keep Quranic elongation distinct from hamza-bearing alif madda. The
    // legacy option controls composition, not whether elongation is retained.
    // An alif after written fatha is already a vowel's mater in either mode.
    parserInput = parserInput.replace(/[\u0627\u0648\u064A]\p{M}*[\u0653-\u0655]\p{M}*/gu,
        (cluster, offset) => {
            const preserveMadda = options?.ignoreStandaloneMadda !== false ||
                /\u064E\p{M}*$/u.test(parserInput.slice(0, offset));
            if (!preserveMadda) return cluster.normalize('NFC');
            return cluster.replace(/\u0653/gu, '').normalize('NFC') +
                (cluster.match(/\u0653/gu) || []).join('');
        });
    const codePoints = decodeUnicode(parserInput);
    for (const codePoint of codePoints) {
        const character = String.fromCodePoint(codePoint);
        const t = transTable[codePoint];
        if (t?.madda_above && !previousConsonant) continue;
        if (isSemiticConsonant(character)) {
            const attributedCharacter = new AttributedChar(
                character,
                CharacterAttributes.forConsonant(t)
            );
            if (t?.maksura) attributedCharacter.attributes.maksura = t.maksura;
            characters.push(attributedCharacter);
            numberOfConsonants++;
            previousConsonant = attributedCharacter;
            attributedCharacter.attributes.addModifierCharacter(
                attributedCharacter,
                false
            );
            continue;
        }

        const attributedCharacter = new AttributedChar(
            character,
            CharacterAttributes.forModifier(t)
        );
        if (previousConsonant && (t || anySemitic(character))) {
            previousConsonant.attributes.addModifierCharacter(
                attributedCharacter
            );
            continue;
        }

        characters.push(attributedCharacter);
        previousConsonant = null;
    }

    const parsedWord = new AttributedString(characters);

    parsedWord.numberOfConsonants = numberOfConsonants;
    parsedWord.menuqqad = menuqqad;
    parsedWord.tanwin = parsedWord.find((v)=>v?.attributes.tanwin)?.attributes?.tanwin;

    return parsedWord;
}

export { expandLigatures, parseWord };
