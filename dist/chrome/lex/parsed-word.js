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

// Retention is per parse, including all clones and replacement letters.
export function tokenHistoryMode(options) {
    const mode = options?.tokenHistoryMode;
    return mode === 'full' || mode === 'minimal' ? mode : 'standard';
}

// Missing shadda leaves gemination unknown. Only explicit singleton readings
// need extra storage. Positive readings reuse the mark and its provenance.
const singletonReadings = new WeakMap();
const emptyMarks = Object.freeze([]);
const tokenHistoryMetadataSymbol = Symbol("tokenHistoryMetadata");
let nextOriginTokenId = 1;

function snapshotMark(r, baseTableEntry = null) {
    const character = r.character;
    if (character === ar.hamza_above || character === ar.hamza_below) return null;
    if (r.tableEntry?.madda_above) return null; // Represented by the dedicated long-vowel state when its carrier is alif.
    if (character === ar.dagger_alif) return Object.freeze({ kind: 'long-vowel', value: '\u0101', phoneticValue: 'a\u02d0', source: r.source, confidence: r.confidence, realization: !r.realization || r.realization === 'unknown' ? 'pronounced' : r.realization, realizationConfidence: r.realizationConfidence ?? 1, realizationReason: r.realizationReason ?? null });
    const t = r.tableEntry;
    const recognized = Boolean(t && (t.vowel || t.sukoon || t.shadda || t.dagesh || t.antidagesh || t.geresh || t.silent_letter || t.a_dead_mother || t.damma || t.nol || t.syame || t.alif_wasla || t.marhetana_or_mtalqana));
    if (!recognized) return null;
    const kind = t?.shadda ? 'shadda' : t?.sukoon ? 'sukun' : isSemiticVowelMark(character) ? 'vowel' : 'modifier';
    return Object.freeze({ kind, value: character, source: r.source, confidence: r.confidence, realization: r.realization ?? 'unknown', realizationConfidence: r.realizationConfidence ?? null, realizationReason: r.realizationReason ?? null });
}

const ADD = 1, REMOVE = 2, SINGLE = 3, BASE = 4, RESET = 5;

class TokenChange {
    constructor(rule, parent, base, op, data) {
        Object.assign(this, { rule, parent, base, op, data });
        Object.freeze(this);
    }

    get input() { return this.parent?.state ?? this.base; }

    get state() {
        const stack = [];
        let root = this;
        while (root.parent) {
            stack.push(root);
            root = root.parent;
        }
        let { consonant, hamza, carrier, longVowel, marks, single } = root.base;
        marks = marks.slice();
        for (let step = root; step; step = stack.pop()) {
            const { op, data } = step;
            switch (op) {
                case ADD:
                    marks.push(data);
                    if (data.kind === "shadda") single = undefined;
                    break;
                case REMOVE:
                    for (let i = data.length - 1; i >= 0; --i) marks.splice(data[i], 1);
                    break;
                case SINGLE: single = data; break;
                case BASE: consonant = data; break;
                case RESET:
                    ({ consonant, hamza, carrier, longVowel, single } = data);
                    marks = data.marks.slice();
                    break;
            }
        }
        Object.freeze(marks);
        return Object.freeze(single ? { consonant, hamza, carrier, longVowel, marks, single } : { consonant, hamza, carrier, longVowel, marks });
    }

    toJSON() {
        return { rule: this.rule, input: this.input, parent: this.parent, state: this.state };
    }
}

export class CharacterAttributes {
    #tableEntry;
    #modifierCharacters;
    #baseAttributes;
    #origin;
    #history;
    #originToken;
    #base;
    #hamza;
    #carrier;
    #longVowel;

    get historyMode() { return this.#originToken?.[tokenHistoryMetadataSymbol]?.mode; }
    get originId() { return this.#originToken?.[tokenHistoryMetadataSymbol]?.id; }
    get history() { return this.#history; }
    get tableCodePoints() { return this.#originToken?.[tokenHistoryMetadataSymbol]?.tableCodePoints ?? Object.freeze([]); }

    #ensureOrigin() {
        if (this.#origin || !this.#originToken) return;
        if (this.historyMode === 'minimal') {
            this.#origin = Object.freeze({ token: this.#originToken, mode: 'minimal' });
            return;
        }
        const consonant = this.consonantFeature;
        this.#origin = Object.freeze({ token: this.#originToken, mode: this.historyMode, consonant,
            hamza: this.hamzaFeature, carrier: this.carrierFeature, longVowel: this.longVowelFeature, marks: this.#marks() });
    }

    #record(rule, op, data) {
        if (!this.#originToken || this.historyMode === 'minimal') return;
        this.#ensureOrigin();
        const parent = this.historyMode === 'full' ? this.#history : undefined;
        const input = parent ? undefined : this.#history?.state ?? this.#origin;
        this.#history = new TokenChange(rule, parent, input, op, data);
    }

    bindOriginToken(token, mode) {
        if (this.#originToken) return;
        this.#originToken = token;
        // Keep exactly the codepoints declared by the extensible transliteration table.
        // Other attached marks remain available through the production token's tail.
        const tableCodePoints = Object.freeze([
            token.char.codePointAt(0),
            ...this.#modifierCharacters
                .filter(record => record.appendTail && transTable[charcode(record.character)] !== undefined)
                .map(record => record.character.codePointAt(0))
        ].filter(codePoint => transTable[codePoint] !== undefined));
        Object.defineProperty(token, tokenHistoryMetadataSymbol, {
            value: Object.freeze({ id: nextOriginTokenId++, mode, tableCodePoints })
        });
    }

    get originToken() { return this.#originToken; }

    get consonantFeature() {
        if (this.#base) return this.#base;
        if (this.hamzaFeature) return null;
        if (this.#origin?.mode !== 'minimal' && this.#origin?.consonant !== undefined) return this.#origin.consonant;
        return Object.freeze({ value: this.#originToken?.char, source: 'original', confidence: 1, realization: 'unknown', realizationConfidence: null, realizationReason: null });
    }

    get hamzaFeature() {
        if (this.#hamza) return this.#hamza;
        const t = this.#tableEntry;
        const mark = this.#modifierCharacters.find(r => r.appendTail && (r.character === ar.hamza_above || r.character === ar.hamza_below));
        if (!(t?.hamza || t?.hamza_above || t?.hamza_below || t?.alif_hamza_above || t?.alif_hamza_below || t?.hamza_above_waw || t?.hamza_above_ya || t?.alif_madda || mark)) return null;
        return Object.freeze({ kind: 'hamza', value: 'hamza', phoneticValue: '\u0294', source: mark?.source ?? 'original', confidence: mark?.confidence ?? 1, realization: 'pronounced', realizationConfidence: 1, realizationReason: null });
    }

    get carrierFeature() {
        if (this.#carrier) return this.#carrier;
        if (!this.hamzaFeature) return null;
        const t = this.#tableEntry;
        const hasHamzaMark = this.#modifierCharacters.some(r => r.appendTail && (r.character === ar.hamza_above || r.character === ar.hamza_below));
        const letter = t?.alif_hamza_above || t?.alif_hamza_below || t?.alif_madda || (t?.alif && (t?.hamza_above || t?.hamza_below || hasHamzaMark)) ? 'alif' :
            t?.hamza_above_waw || (t?.waw && (t?.hamza_above || t?.hamza_below || hasHamzaMark)) ? 'waw' :
            t?.hamza_above_ya || (t?.yud && (t?.hamza_above || t?.hamza_below || hasHamzaMark)) ? 'ya' :
            t?.hamza_below || t?.alif_hamza_below || t?.hamza_above || t?.alif_hamza_above ? 'alif' : null;
        return letter ? Object.freeze({ kind: 'carrier', value: letter, phoneticValue: letter === 'waw' ? 'w' : letter === 'ya' ? 'y' : null, source: 'original', confidence: 1, realization: 'silent', realizationConfidence: 1, realizationReason: Object.freeze({ code: 'orthographic', rule: 'hamza-seat', source: 'orthography', confidence: 1 }) }) : null;
    }

    get longVowelFeature() {
        if (this.#longVowel) return this.#longVowel;
        if (this.#tableEntry?.alif_madda) return Object.freeze({ kind: 'long-vowel', value: '\u0101', phoneticValue: 'a\u02d0', source: 'original', confidence: 1, realization: 'pronounced', realizationConfidence: 1, realizationReason: null });
        const madda = this.#modifierCharacters.find(r => r.appendTail && r.tableEntry?.madda_above);
        return madda && this.#tableEntry?.alif ? Object.freeze({ kind: 'long-vowel', value: '\u0101', phoneticValue: 'a\u02d0', source: madda.source, confidence: madda.confidence, realization: !madda.realization || madda.realization === 'unknown' ? 'pronounced' : madda.realization, realizationConfidence: madda.realizationConfidence ?? 1, realizationReason: madda.realizationReason ?? null }) : null;
    }

    setLongVowelRealization(realization, reason = null, source = 'rule', confidence = null, rule = 'longVowelRealization') {
        const allowed = ['unknown', 'pronounced', 'silent', 'merged'];
        if (!allowed.includes(realization)) throw new TypeError(`Invalid long-vowel realization: ${realization}`);
        if (['silent', 'merged'].includes(realization) && (!reason || typeof reason.code !== 'string')) throw new TypeError('A non-pronounced long vowel requires a reason code');
        if (!this.longVowelFeature) {
            const dagger = this.#modifierCharacters.find(r => r.appendTail && r.character === ar.dagger_alif);
            if (dagger) return this.setVowelRealization(dagger.character, realization, reason, source, confidence, rule);
            throw new RangeError('Long-vowel feature not found');
        }
        this.#ensureOrigin();
        this.#longVowel = Object.freeze({ ...this.longVowelFeature, realization, realizationConfidence: confidence, realizationReason: reason ? Object.freeze({ code: reason.code, rule: reason.rule ?? rule, source, confidence }) : null });
        this.#record(rule, RESET, this.tokenState);
        return this;
    }

    setHamzaRealization(realization, reason = null, source = 'rule', confidence = null, rule = 'hamzaRealization') {
        const allowed = ['unknown', 'pronounced', 'silent', 'assimilated', 'merged'];
        if (!allowed.includes(realization)) throw new TypeError(`Invalid hamza realization: ${realization}`);
        if (['silent', 'assimilated', 'merged'].includes(realization) && (!reason || typeof reason.code !== 'string')) throw new TypeError('A non-pronounced hamza requires a reason code');
        if (!this.hamzaFeature) throw new RangeError('Hamza feature not found');
        this.#ensureOrigin();
        this.#hamza = Object.freeze({ ...this.hamzaFeature, realization, realizationConfidence: confidence, realizationReason: reason ? Object.freeze({ code: reason.code, rule: reason.rule ?? rule, source, confidence }) : null });
        this.#record(rule, RESET, this.tokenState);
        return this;
    }

    setCarrierRealization(realization, reason = null, source = 'rule', confidence = null, rule = 'carrierRealization') {
        const allowed = ['unknown', 'pronounced', 'silent', 'assimilated', 'merged'];
        if (!allowed.includes(realization)) throw new TypeError(`Invalid carrier realization: ${realization}`);
        if (['silent', 'assimilated', 'merged'].includes(realization) && (!reason || typeof reason.code !== 'string')) throw new TypeError('A non-pronounced hamza carrier requires a reason code');
        if (!this.carrierFeature) throw new RangeError('Hamza carrier not found');
        this.#ensureOrigin();
        this.#carrier = Object.freeze({ ...this.carrierFeature, realization, realizationConfidence: confidence, realizationReason: reason ? Object.freeze({ code: reason.code, rule: reason.rule ?? rule, source, confidence }) : null });
        this.#record(rule, RESET, this.tokenState);
        return this;
    }

    setConsonantRealization(realization, reason = null, source = 'rule', confidence = null, rule = 'consonantRealization') {
        const allowed = new Set(['unknown', 'pronounced', 'silent', 'assimilated', 'merged']);
        if (!allowed.has(realization)) throw new TypeError(`Invalid consonant realization: ${realization}`);
        if (['silent', 'assimilated', 'merged'].includes(realization) && (!reason || typeof reason.code !== 'string')) {
            throw new TypeError('A non-pronounced consonant requires a reason code');
        }
        const previous = this.consonantFeature;
        if (!previous) throw new RangeError('Consonant feature not found; use setHamzaRealization for hamza');
        const consonant = Object.freeze({ ...previous, realization, realizationConfidence: confidence,
            realizationReason: reason ? Object.freeze({ code: reason.code, rule: reason.rule ?? rule, source, confidence }) : null });
        this.#ensureOrigin();
        this.#base = consonant;
        this.#record(rule, BASE, consonant);
        return this;
    }

    setVowelRealization(character, realization, reason = null, source = 'rule', confidence = null, rule = 'vowelRealization') {
        const allowed = new Set(['unknown', 'pronounced', 'silent', 'merged']);
        if (!allowed.has(realization)) throw new TypeError(`Invalid vowel realization: ${realization}`);
        if (['silent', 'assimilated', 'merged'].includes(realization) && (!reason || typeof reason.code !== 'string')) {
            throw new TypeError('A non-pronounced vowel requires a reason code');
        }
        const record = this.#modifierCharacters.find(r => r.appendTail && r.character === character && isSemiticVowelMark(r.character));
        if (!record) throw new RangeError(`Vowel modifier not found: ${character}`);
        this.#ensureOrigin();
        record.realization = realization;
        record.realizationConfidence = confidence;
        record.realizationReason = reason ? Object.freeze({ code: reason.code, rule: reason.rule ?? rule, source, confidence }) : null;
        this.#record(rule, RESET, this.tokenState);
        return this;
    }

    get origin() {
        this.#ensureOrigin();
        return this.#origin;
    }

    // Snapshot on demand. Unknown pointing is distinct from written sukun.
    get tokenState() {
        const consonant = this.consonantFeature;
        const hamza = this.hamzaFeature;
        const carrier = this.carrierFeature;
        const longVowel = this.longVowelFeature;
        const marks = this.#marks();
        const single = singletonReadings.get(this);
        return Object.freeze(single ? { consonant, hamza, carrier, longVowel, marks, single } : { consonant, hamza, carrier, longVowel, marks });
    }

    static geminationOf(state) {
        if (!state?.marks) return null;
        return state.single ?? state.marks.find(mark => mark.kind === "shadda") ?? null;
    }

    get gemination() {
        const single = singletonReadings.get(this);
        if (single) return single;
        if (!this.shadda) return null;
        const record = this.#modifierCharacters.find(r => r.appendTail && r.tableEntry?.shadda);
        return record ? Object.freeze({ kind: "shadda", value: record.character,
            source: record.source, confidence: record.confidence }) : null;
    }

    recordSingleton(source, confidence = null, rule = source) {
        if (this.shadda) throw new Error("Remove shadda before asserting a singleton");
        this.#ensureOrigin();
        singletonReadings.set(this, Object.freeze({ kind: "single", source, confidence }));
        this.#record(rule, SINGLE, singletonReadings.get(this));
        return this;
    }

    #marks() {
        if (!this.#modifierCharacters.some(r => r.appendTail)) return emptyMarks;
        const marks = [];
        for (const r of this.#modifierCharacters) {
            if (!r.appendTail) continue;
            const mark = snapshotMark(r, this.#tableEntry);
            if (mark) marks.push(mark);
        }
        return Object.freeze(marks);
    }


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
            confidence: record.confidence === undefined ? 1 : record.confidence,
            realization: record.realization ?? "unknown",
            realizationConfidence: record.realizationConfidence ?? null,
            realizationReason: record.realizationReason ?? null
        }));
    }

    hasRecoveredModifier(character) {
        return this.#modifierCharacters.some(record => record.recoveredModifier &&
            (character === undefined || record.character === character));
    }

    copyRecoveredModifiers(source, rule = "replacement") {
        const sourceOrigin = source.origin;
        const sourceOriginToken = sourceOrigin?.token;
        const sourceBase = sourceOriginToken ? source.tokenState.consonant : null;
        if (sourceOriginToken) {
            const current = this.#base ?? this.#origin?.consonant ??
                Object.freeze({ value: this.#originToken?.char, source: 'original', confidence: 1, realization: 'unknown', realizationConfidence: null, realizationReason: null });
            this.#origin = sourceOrigin;
            this.#originToken = sourceOriginToken;
            this.#base = current?.value === sourceBase?.value ? sourceBase : current ? Object.freeze({ ...current, source: 'replacement', confidence: null, realization: 'unknown', realizationConfidence: null, realizationReason: null }) : null;
            this.#hamza = source.tokenState.hamza;
            this.#carrier = source.tokenState.carrier;
            this.#longVowel = source.tokenState.longVowel;
        }
        const single = singletonReadings.get(source);
        if (single && !this.shadda) singletonReadings.set(this, single);
        else singletonReadings.delete(this);
        const sourceModifiers = source.modifiers;
        for (const record of this.#modifierCharacters) {
            if (!record.appendTail) continue;
            const sourceRecord = sourceModifiers.find(candidate =>
                candidate.character === record.character && candidate.attributes?.recoveredModifier);
            if (!sourceRecord) continue;
            record.recoveredModifier = true;
            record.source = sourceRecord.source ?? "unconditional";
            record.confidence = sourceRecord.confidence === undefined ? 1 : sourceRecord.confidence;
        }
        if (sourceOriginToken && source !== this) {
            this.#history = source.history;
            const currentMarks = this.modifiers;
            const sameMarks = currentMarks.length === sourceModifiers.length &&
                currentMarks.every((m, i) => m.character === sourceModifiers[i].character &&
                    m.source === sourceModifiers[i].source && m.confidence === sourceModifiers[i].confidence);
            if (!sameMarks || singletonReadings.get(this) !== single) {
                // A replacement can also rewrite several marks at once.
                this.#record(rule, RESET, this.tokenState);
            } else if (this.#base !== sourceBase || rule !== "replacement") {
                this.#record(rule, BASE, this.#base);
            }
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

    addRecoveredModifier(character, source = "unconditional", confidence = source === "unconditional" ? 1 : null, rule = source) {
        return this.addModifierCharacter(character, true, true, source, confidence, rule);
    }

    addModifierCharacter(modifierCharacter, appendTail = true, recoveredModifier = false,
        source = recoveredModifier ? "unconditional" : "original", confidence = 1, rule = "addModifier") {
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
            confidence,
            realization: 'unknown',
            realizationReason: null
        };
        this.#ensureOrigin();
        if (character === ar.shadda || record.tableEntry?.shadda) singletonReadings.delete(this);
        this.#modifierCharacters.push(record);
        this.#applyModifierCharacter(record);
        if (appendTail && this.#originToken && this.historyMode !== "minimal") {
            const mark = snapshotMark(record, this.#tableEntry);
            if (mark) this.#record(rule, ADD, mark);
            else if (character === ar.hamza_above || character === ar.hamza_below || (record.tableEntry?.madda_above && this.#tableEntry?.alif)) this.#record(rule, RESET, this.tokenState);
        }
        return this;
    }

    removeModifierByAttribute(attr, rule = "removeByAttribute:" + attr) {
        const retained = [];
        const removedIndices = [];
        const hadHamza = Boolean(this.hamzaFeature);
        const hadLongVowel = Boolean(this.longVowelFeature);
        let phonologicalIndex = 0;
        for (const record of this.#modifierCharacters) {
            if (!record?.tableEntry?.[attr]) {
                retained.push(record);
                if (record.appendTail && snapshotMark(record, this.#tableEntry)) phonologicalIndex++;
                continue;
            }
            if (record.appendTail) {
                const mark = snapshotMark(record, this.#tableEntry);
                if (mark) {
                    removedIndices.push(phonologicalIndex);
                    phonologicalIndex++;
                }
            }
        }
        if (retained.length === this.#modifierCharacters.length) return this;
        this.#ensureOrigin();
        this.#modifierCharacters = retained;
        this.#recalculateModifierAttributes();
        if (hadHamza !== Boolean(this.hamzaFeature) || hadLongVowel !== Boolean(this.longVowelFeature)) this.#record(rule, RESET, this.tokenState);
        else if (removedIndices.length) this.#record(rule, REMOVE, Object.freeze(removedIndices));
        return this;
    }

    removeModifierCharacter(modifierCharacter, rule = "removeModifier") {
        let index = -1;
        for (let i = this.#modifierCharacters.length - 1; i >= 0; i--) {
            if (this.#modifierCharacters[i].modifierCharacter === modifierCharacter) {
                index = i;
                break;
            }
        }
        if (index < 0) return this;
        const removedRecord = this.#modifierCharacters[index];
        const removedMark = removedRecord.appendTail ? snapshotMark(removedRecord, this.#tableEntry) : null;
        const removedHamza = removedRecord.appendTail &&
            (removedRecord.character === ar.hamza_above || removedRecord.character === ar.hamza_below);
        const hadHamza = Boolean(this.hamzaFeature);
        const hadLongVowel = Boolean(this.longVowelFeature);
        let position = 0;
        for (let i = 0; i < index; i++) {
            const record = this.#modifierCharacters[i];
            if (record.appendTail && snapshotMark(record, this.#tableEntry)) position++;
        }
        this.#ensureOrigin();
        this.#modifierCharacters.splice(index, 1);
        this.#recalculateModifierAttributes();
        if ((removedHamza && hadHamza !== Boolean(this.hamzaFeature)) || hadLongVowel !== Boolean(this.longVowelFeature)) this.#record(rule, RESET, this.tokenState);
        else if (removedMark) this.#record(rule, REMOVE, Object.freeze([position]));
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
        const result = new CharacterAttributes(
            this,
            this.#tableEntry,
            this.#modifierCharacters,
            this.#baseAttributes
        );
        result.#origin = this.#origin;
        result.#history = this.#history;
        result.#originToken = this.#originToken;
        result.#base = this.#base;
        result.#hamza = this.#hamza;
        result.#carrier = this.#carrier;
        result.#longVowel = this.#longVowel;
        const single = singletonReadings.get(this);
        if (single) singletonReadings.set(result, single);
        return result;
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

    const mode = tokenHistoryMode(options);
    characters.forEach(token => token.attributes.bindOriginToken(token, mode));
    const parsedWord = new AttributedString(characters);

    parsedWord.numberOfConsonants = numberOfConsonants;
    parsedWord.menuqqad = menuqqad;
    parsedWord.tanwin = parsedWord.find((v)=>v?.attributes.tanwin)?.attributes?.tanwin;

    return parsedWord;
}

export { expandLigatures, parseWord };

// Binary ABI v4 uses separate typed tables (SoA). All references are numeric
// IDs; zero is null. Identity and realization confidence use separate Float64Arrays.
// State mark references preserve source order; consonant and gemination have
// independent columns. The same feature ID may be referenced by both.
const HISTORY_ABI_MAGIC = 0x31594e41;
const HISTORY_ABI_VERSION = 4;
const FEATURE_REALIZATIONS = Object.freeze({ unknown: 0, pronounced: 1, silent: 2, assimilated: 3, merged: 4 });
const FEATURE_KINDS = Object.freeze({ consonant: 1, vowel: 2, gemination: 3, sukun: 4, modifier: 5, hamza: 6, carrier: 7, 'long-vowel': 8 });
const FEATURE_KIND_NAMES = Object.freeze([null, 'consonant', 'vowel', 'gemination', 'sukun', 'modifier', 'hamza', 'carrier', 'long-vowel']);

function historyStateParts(state) {
    const marks = state?.marks ?? [];
    let gemination = state?.single ?? null;
    if (!gemination) gemination = marks.find(mark => mark.kind === 'shadda') ?? null;
    return { consonant: state?.consonant ?? null, hamza: state?.hamza ?? null, carrier: state?.carrier ?? null, longVowel: state?.longVowel ?? null, gemination, marks };
}

export function packTokenHistory(words) {
    const strings = new Map(), origins = new Map(), originCodePointRanges = new Map(), stepIds = new Map(), featureIds = new Map(), stateIds = new Map();
    const wordIndex = [], tokens = [], graphemes = [], originTokenRefs = [], rawCodePoints = [], states = [], stateMarkRefs = [], stateVowelRefs = [];
    const features = [], featureConfidence = [], realizationConfidence = [], steps = [], removeIndices = [];
    const stringIndex = [], stringCodePoints = [];

    const internString = value => {
        if (value == null) return 0;
        value = String(value);
        if (strings.has(value)) return strings.get(value);
        const id = strings.size + 1;
        strings.set(value, id);
        const points = Array.from(value, c => c.codePointAt(0));
        stringIndex.push(stringCodePoints.length, points.length);
        stringCodePoints.push(...points);
        return id;
    };
    const internFeature = (feature, forcedKind = null) => {
        if (!feature) return 0;
        const kind = forcedKind ?? (feature.kind === 'shadda' ? 'gemination' : feature.kind ?? 'modifier');
        const kindId = FEATURE_KINDS[kind] ?? FEATURE_KINDS.modifier;
        const valueId = internString(feature.kind === 'single' ? 'single' : feature.value);
        const phoneticValueId = internString(feature.phoneticValue);
        const sourceId = internString(feature.source);
        const confidence = feature.confidence == null ? NaN : Number(feature.confidence);
        const realization = FEATURE_REALIZATIONS[feature.realization ?? 'unknown'] ?? 0;
        const reason = feature.realizationReason ?? null;
        const reasonCodeId = internString(reason?.code);
        const reasonRuleId = internString(reason?.rule);
        const reasonSourceId = internString(reason?.source);
        const realizationConfValue = feature.realizationConfidence ?? reason?.confidence;
        const realizationConf = realizationConfValue == null ? NaN : Number(realizationConfValue);
        const key = `${kindId}/${valueId}/${phoneticValueId}/${sourceId}/${Number.isNaN(confidence) ? 'NaN' : confidence}/${realization}/${reasonCodeId}/${reasonRuleId}/${reasonSourceId}/${Number.isNaN(realizationConf) ? 'NaN' : realizationConf}`;
        if (featureIds.has(key)) return featureIds.get(key);
        const id = features.length / 8 + 1;
        features.push(kindId, valueId, phoneticValueId, sourceId, realization, reasonCodeId, reasonRuleId, reasonSourceId);
        featureConfidence.push(confidence);
        realizationConfidence.push(realizationConf);
        featureIds.set(key, id);
        return id;
    };
    const internState = state => {
        if (!state) return 0;
        const parts = historyStateParts(state);
        const consonantId = internFeature(parts.consonant, 'consonant');
        const hamzaId = internFeature(parts.hamza, 'hamza');
        const carrierId = internFeature(parts.carrier, 'carrier');
        const longVowelId = internFeature(parts.longVowel, 'long-vowel');
        const geminationId = internFeature(parts.gemination, 'gemination');
        const markIds = parts.marks.map(mark => internFeature(mark,
            mark.kind === 'shadda' ? 'gemination' : mark.kind === 'vowel' ? 'vowel' :
                mark.kind === 'long-vowel' ? 'long-vowel' : mark.kind === 'sukun' ? 'sukun' : 'modifier'));
        const key = `${consonantId}|${hamzaId}|${carrierId}|${longVowelId}|${geminationId}|${markIds.join(',')}`;
        if (stateIds.has(key)) return stateIds.get(key);
        const id = states.length / 9 + 1;
        const offset = stateMarkRefs.length;
        const vowelOffset = stateVowelRefs.length;
        stateMarkRefs.push(...markIds);
        if (longVowelId) stateVowelRefs.push(longVowelId);
        stateVowelRefs.push(...markIds.filter(id => [FEATURE_KINDS.vowel, FEATURE_KINDS['long-vowel']].includes(features[(id - 1) * 8])));
        states.push(consonantId, hamzaId, carrierId, longVowelId, geminationId, offset, markIds.length, vowelOffset, stateVowelRefs.length - vowelOffset);
        stateIds.set(key, id);
        return id;
    };
    const internHistory = head => {
        if (!head) return 0;
        const pending = [];
        for (let h = head; h && !stepIds.has(h); h = h.parent) pending.push(h);
        while (pending.length) {
            const h = pending.pop();
            let payloadType = 0, payload = 0, payloadCount = 0;
            if (h.op === REMOVE) {
                payloadType = 3;
                payload = removeIndices.length;
                payloadCount = h.data.length;
                removeIndices.push(...h.data);
            } else if (h.op === RESET) {
                payloadType = 2;
                payload = internState(h.data);
            } else if (h.op === ADD || h.op === SINGLE || h.op === BASE) {
                payloadType = 1;
                payload = internFeature(h.data, h.op === BASE ? 'consonant' :
                    h.op === SINGLE ? 'gemination' : null);
            }
            const id = steps.length / 7 + 1;
            steps.push(stepIds.get(h.parent) ?? 0, internString(h.rule), h.op,
                payloadType, payload, payloadCount, h.parent ? 0 : internState(h.base));
            stepIds.set(h, id);
        }
        return stepIds.get(head);
    };

    for (const word of words) {
        const start = tokens.length / 8;
        for (let i = 0; i < word.length; ++i) {
            const token = word.at(i);
            const a = token.attributes;
            const originToken = a.originToken ?? token;
            if (!origins.has(originToken)) {
                const id = origins.size + 1;
                origins.set(originToken, id);
                graphemes.push(internString(originToken.char));
                originTokenRefs.push(originToken);
                const sourceCodePoints = a.tableCodePoints;
                originCodePointRanges.set(originToken, Object.freeze({ offset: rawCodePoints.length, count: sourceCodePoints.length }));
                rawCodePoints.push(...sourceCodePoints);
            }
            const origin = a.origin;
            const originState = origin?.mode === 'minimal' ? null :
                origin ? { consonant: origin.consonant, hamza: origin.hamza, carrier: origin.carrier, longVowel: origin.longVowel, marks: origin.marks } : a.tokenState;
            const mode = a.historyMode === 'full' ? 2 : a.historyMode === 'standard' ? 1 : 0;
            const sourceCodePointRange = originCodePointRanges.get(originToken);
            tokens.push(origins.get(originToken), internString(token.char), internState(originState),
                internState(a.tokenState), internHistory(a.history), mode, sourceCodePointRange.offset, sourceCodePointRange.count);
        }
        wordIndex.push(start, tokens.length / 8 - start);
    }

    return Object.freeze({
        magic: HISTORY_ABI_MAGIC, version: HISTORY_ABI_VERSION,
        originTokenRefs: Object.freeze(originTokenRefs),
        wordCount: wordIndex.length / 2, tokenCount: tokens.length / 8,
        graphemeCount: graphemes.length, featureCount: featureConfidence.length,
        stateCount: states.length / 9, stepCount: steps.length / 7,
        wordIndex: Uint32Array.from(wordIndex), tokens: Uint32Array.from(tokens),
        graphemes: Uint32Array.from(graphemes), rawCodePoints: Uint32Array.from(rawCodePoints), states: Uint32Array.from(states),
        stateMarkRefs: Uint32Array.from(stateMarkRefs), stateVowelRefs: Uint32Array.from(stateVowelRefs),
        features: Uint32Array.from(features), featureConfidence: Float64Array.from(featureConfidence),
        realizationConfidence: Float64Array.from(realizationConfidence),
        steps: Uint32Array.from(steps), removeIndices: Uint32Array.from(removeIndices),
        stringIndex: Uint32Array.from(stringIndex), stringCodePoints: Uint32Array.from(stringCodePoints)
    });
}

const HISTORY_SECTIONS = Object.freeze([
    'wordIndex', 'tokens', 'graphemes', 'rawCodePoints', 'states', 'stateMarkRefs', 'stateVowelRefs', 'features',
    'featureConfidence', 'realizationConfidence', 'steps', 'removeIndices', 'stringIndex', 'stringCodePoints'
]);

// Copy all tables into one aligned WebAssembly.Memory allocation. Header words:
// magic, version, total bytes, section count, then (byte offset, byte length) pairs.
export function writeTokenHistoryToMemory(packet, memory, byteOffset = 0) {
    if (!memory || typeof memory.grow !== 'function' || !memory.buffer || !Number.isInteger(memory.buffer.byteLength)) throw new TypeError('Expected WebAssembly.Memory');
    if (packet?.magic !== HISTORY_ABI_MAGIC || packet?.version !== HISTORY_ABI_VERSION ||
        HISTORY_SECTIONS.some(name => !ArrayBuffer.isView(packet[name]))) throw new TypeError('Invalid token history packet');
    if (!Number.isSafeInteger(byteOffset) || byteOffset < 0 || byteOffset % 8) throw new RangeError('byteOffset must be 8-byte aligned');
    const headerBytes = (4 + HISTORY_SECTIONS.length * 2) * 4;
    let cursor = byteOffset + headerBytes;
    const sections = [];
    for (const name of HISTORY_SECTIONS) {
        cursor = (cursor + 7) & ~7;
        const data = packet[name];
        sections.push({ name, offset: cursor, byteLength: data.byteLength, data });
        cursor += data.byteLength;
    }
    const totalBytes = cursor - byteOffset;
    const requiredPages = Math.ceil(cursor / 65536);
    if (requiredPages > memory.buffer.byteLength / 65536) memory.grow(requiredPages - memory.buffer.byteLength / 65536);
    const view = new DataView(memory.buffer);
    const header = [HISTORY_ABI_MAGIC, HISTORY_ABI_VERSION, totalBytes, HISTORY_SECTIONS.length];
    for (const section of sections) header.push(section.offset, section.byteLength);
    header.forEach((value, i) => view.setUint32(byteOffset + i * 4, value, true));
    for (const section of sections) {
        new Uint8Array(memory.buffer, section.offset, section.byteLength).set(
            new Uint8Array(section.data.buffer, section.data.byteOffset, section.byteLength));
    }
    return Object.freeze({ byteOffset, byteLength: totalBytes, sections: Object.freeze(
        Object.fromEntries(sections.map(({ name, offset, byteLength }) => [name, { offset, byteLength }]))
    ) });
}

export function readTokenHistoryFromMemory(memory, byteOffset = 0) {
    if (!memory || typeof memory.grow !== 'function' || !memory.buffer) {
        throw new TypeError('Expected WebAssembly.Memory');
    }
    if (!Number.isSafeInteger(byteOffset) || byteOffset < 0 || byteOffset % 8) throw new RangeError('byteOffset must be 8-byte aligned');
    if (byteOffset + 16 > memory.buffer.byteLength) throw new RangeError('Truncated token history memory block');
    const view = new DataView(memory.buffer);
    const magic = view.getUint32(byteOffset, true), version = view.getUint32(byteOffset + 4, true);
    const totalBytes = view.getUint32(byteOffset + 8, true);
    const sectionCount = view.getUint32(byteOffset + 12, true);
    if (magic !== HISTORY_ABI_MAGIC || version !== HISTORY_ABI_VERSION || sectionCount !== HISTORY_SECTIONS.length) {
        throw new TypeError('Unsupported token history memory block');
    }
    if (byteOffset + totalBytes > memory.buffer.byteLength) throw new RangeError('Truncated token history memory block');
    const packet = { magic, version };
    let previousEnd = byteOffset + (4 + sectionCount * 2) * 4;
    for (let i = 0; i < HISTORY_SECTIONS.length; ++i) {
        const offset = view.getUint32(byteOffset + (4 + i * 2) * 4, true);
        const byteLength = view.getUint32(byteOffset + (5 + i * 2) * 4, true);
        const name = HISTORY_SECTIONS[i];
        const Float = name === 'featureConfidence' || name === 'realizationConfidence';
        const bytesPerElement = Float ? 8 : 4;
        if (byteLength % bytesPerElement || offset % bytesPerElement ||
            offset < previousEnd || offset + byteLength > byteOffset + totalBytes) {
            throw new RangeError(`Invalid ${name} section in token history memory block`);
        }
        packet[name] = Float
            ? new Float64Array(memory.buffer, offset, byteLength / 8)
            : new Uint32Array(memory.buffer, offset, byteLength / 4);
        previousEnd = offset + byteLength;
    }
    packet.wordCount = packet.wordIndex.length / 2;
    packet.tokenCount = packet.tokens.length / 8;
    packet.graphemeCount = packet.graphemes.length;
    packet.featureCount = packet.features.length / 8;
    packet.stateCount = packet.states.length / 9;
    packet.stepCount = packet.steps.length / 7;
    return packet;
}

export function unpackTokenHistory(packet) {
    if (packet?.magic !== HISTORY_ABI_MAGIC || packet?.version !== HISTORY_ABI_VERSION) {
        throw new TypeError('Unsupported token history ABI');
    }
    if (HISTORY_SECTIONS.some(name => !ArrayBuffer.isView(packet[name]))) {
        throw new TypeError('Incomplete token history packet');
    }
    const stringAt = id => {
        if (!id) return null;
        const offset = packet.stringIndex[(id - 1) * 2], count = packet.stringIndex[(id - 1) * 2 + 1];
        return String.fromCodePoint(...packet.stringCodePoints.subarray(offset, offset + count));
    };
    const featureCache = [null];
    const featureAt = id => {
        if (!id) return null;
        if (featureCache[id]) return featureCache[id];
        const i = (id - 1) * 8;
        const realization = Object.keys(FEATURE_REALIZATIONS).find(key => FEATURE_REALIZATIONS[key] === packet.features[i + 4]) ?? 'unknown';
        const reasonCode = packet.features[i + 5] ? stringAt(packet.features[i + 5]) : null;
        const realizationConfidence = Number.isNaN(packet.realizationConfidence[id - 1]) ? null : packet.realizationConfidence[id - 1];
        const realizationReason = reasonCode ? Object.freeze({ code: reasonCode,
            rule: stringAt(packet.features[i + 6]), source: stringAt(packet.features[i + 7]),
            confidence: realizationConfidence }) : null;
        return featureCache[id] = Object.freeze({
            kind: FEATURE_KIND_NAMES[packet.features[i]], value: stringAt(packet.features[i + 1]),
            phoneticValue: stringAt(packet.features[i + 2]), source: stringAt(packet.features[i + 3]), confidence: Number.isNaN(packet.featureConfidence[id - 1])
                ? null : packet.featureConfidence[id - 1], realization, realizationConfidence, realizationReason
        });
    };
    const stateCache = [null];
    const stateAt = id => {
        if (!id) return null;
        if (stateCache[id]) return stateCache[id];
        const i = (id - 1) * 9;
        const consonant = featureAt(packet.states[i]);
        const hamza = featureAt(packet.states[i + 1]);
        const carrier = featureAt(packet.states[i + 2]);
        const longVowel = featureAt(packet.states[i + 3]);
        const gemination = featureAt(packet.states[i + 4]);
        const offset = packet.states[i + 5], count = packet.states[i + 6];
        const vowelOffset = packet.states[i + 7], vowelCount = packet.states[i + 8];
        const marks = Object.freeze(Array.from(packet.stateMarkRefs.subarray(offset, offset + count), id => {
            const feature = featureAt(id);
            return feature?.kind === 'gemination' && feature.value === ar.shadda
                ? Object.freeze({ ...feature, kind: 'shadda' }) : feature;
        }));
        const single = gemination?.value === 'single' ? gemination : undefined;
        const vowels = Object.freeze(Array.from(packet.stateVowelRefs.subarray(vowelOffset, vowelOffset + vowelCount), featureAt));
        return stateCache[id] = Object.freeze(single ? { consonant, hamza, carrier, longVowel, marks, single, vowels } : { consonant, hamza, carrier, longVowel, marks, vowels });
    };
    const historyCache = [null];
    const historyAt = id => {
        if (!id) return undefined;
        const pending = [];
        for (let current = id; current && !historyCache[current];
            current = packet.steps[(current - 1) * 7]) pending.push(current);
        while (pending.length) {
            const current = pending.pop();
            const i = (current - 1) * 7;
            const parentId = packet.steps[i], rule = stringAt(packet.steps[i + 1]), op = packet.steps[i + 2];
            const payloadType = packet.steps[i + 3], payload = packet.steps[i + 4];
            const count = packet.steps[i + 5], baseId = packet.steps[i + 6];
            const parent = parentId ? historyCache[parentId] : undefined;
            const base = parent ? undefined : stateAt(baseId);
            const feature = payloadType === 1 ? featureAt(payload) : null;
            const data = payloadType === 1 ? (op === ADD && feature?.kind === 'gemination' && feature.value === ar.shadda
                ? Object.freeze({ ...feature, kind: 'shadda' }) : feature) : payloadType === 2 ? stateAt(payload) :
                payloadType === 3 ? Array.from(packet.removeIndices.subarray(payload, payload + count)) : undefined;
            historyCache[current] = new TokenChange(rule, parent, base, op, data);
        }
        return historyCache[id];
    };
    const words = [];
    for (let w = 0; w < packet.wordCount; ++w) {
        const start = packet.wordIndex[w * 2], count = packet.wordIndex[w * 2 + 1], tokens = [];
        for (let n = start; n < start + count; ++n) {
            const i = n * 8;
            const originState = stateAt(packet.tokens[i + 2]);
            const state = stateAt(packet.tokens[i + 3]);
            const phonology = value => {
                if (!value) return null;
                const gemination = value.single ?? value.marks.find(mark => mark.kind === 'shadda') ?? null;
                const phonemeInstances = gemination?.value === 'single' ? Object.freeze([
                    Object.freeze({ position: 'singleton', graphemeId: packet.tokens[i] })
                ]) : gemination?.kind === 'shadda' ? Object.freeze([
                    Object.freeze({ position: 'first', graphemeId: packet.tokens[i] }),
                    Object.freeze({ position: 'second', graphemeId: packet.tokens[i] })
                ]) : null;
                return Object.freeze({
                    consonant: value.consonant, hamza: value.hamza, carrier: value.carrier, longVowel: value.longVowel,
                    vowels: value.vowels,
                    gemination,
                    phonemeInstances,
                    modifiers: Object.freeze(value.marks.filter(mark => mark.kind !== 'vowel' && mark.kind !== 'long-vowel' && mark.kind !== 'shadda'))
                });
            };
            const rawOffset = packet.tokens[i + 6], rawCount = packet.tokens[i + 7];
            const tableCodePoints = Object.freeze(Array.from(packet.rawCodePoints.subarray(rawOffset, rawOffset + rawCount)));
            tokens.push(Object.freeze({
                graphemeId: packet.tokens[i], originTokenId: packet.tokens[i], grapheme: stringAt(packet.graphemes[packet.tokens[i] - 1]),
                tableCodePoints, // exactly the source codepoints declared by transliteration_table
                text: stringAt(packet.tokens[i + 1]), originState, state,
                originPhonology: phonology(originState), phonology: phonology(state),
                history: historyAt(packet.tokens[i + 4]),
                historyMode: ['minimal', 'standard', 'full'][packet.tokens[i + 5]]
            }));
        }
        words.push(Object.freeze(tokens));
    }
    return Object.freeze(words);
}
