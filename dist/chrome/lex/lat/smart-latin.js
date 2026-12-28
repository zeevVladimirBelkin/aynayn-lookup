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
import { buildTransliterationSequence } from "../transliterate-word.js";
import { letters, arabicVowels, signs, convertCluster } from "./latin-tables.js";

const longVowels = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };
// Hide Arabic no-vowel signs only in this renderer. Their parser attributes and
// the strict ISO table remain intact; Hebrew shewa and literal ° are unrelated.
const smartArabicVowels = Object.fromEntries(Object.entries(arabicVowels)
    .map(([character, spelling]) => [character, spelling === "°" ? "" : spelling]));

// Used only for display fragments after the contextual parser has run.
export function withoutArabicSukun(text) {
    return Array.from(text, character => arabicVowels[character] === "°" ? "" : character).join("");
}

function sourceSpelling(group) {
    const source = String(group.source).normalize("NFKC");
    const attrs = group.source.attributes;
    if (attrs.hasHamza) {
        if (source === "ء") return "ˌ";
        const base = source.normalize("NFD")[0];
        return (base === "و" ? "w" : base === "ي" || base === "ى" ? "y" : "ʾ") + "ˈ";
    }
    return letters[source] ?? "";
}

function literal(text) {
    return Array.from(text || "", character => signs[character] ?? smartArabicVowels[character] ??
        (/[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Hebrew}]/u.test(character) ? "" : character)).join("");
}

// Read source records and semantic roles, never the generated Hebrew string.
// Annotation kind, source identity, and vowel ownership survive both renderers.
export function renderLatinSequence(sequence, preferences = sequence.options, onRecoveredModifier) {
    if (sequence.segments) return sequence.segments.reduce((text, segment) =>
        text + (typeof segment === "string" ? segment : renderLatinSequence(segment, preferences,
            onRecoveredModifier && (index => onRecoveredModifier(text.length + index)))), "");
    const { groups, arabicWord, urbanReadings, alifLengtheningOwners, wawDaggerAlifOwners } = sequence;
    const suppress = preferences.suppressComments === true;
    const vowelLengths = new Map();
    if (arabicWord) {
        for (let index = 0; index < groups.length; index++) {
            const group = groups[index], attrs = group.attributes, reading = group.reading;
            if (alifLengtheningOwners.has(attrs) || wawDaggerAlifOwners.has(attrs)) vowelLengths.set(attrs, "a");
            if (group.lengtheningYud && index) vowelLengths.set(groups[index - 1].attributes, "i");
            if (reading?.longVowel) {
                const owner = reading.kind === "mater" && index ? groups[index - 1].attributes : attrs;
                vowelLengths.set(owner, reading.vowelQuality);
            }
            if (attrs.hasDaggerAlif || attrs.alif_madda) vowelLengths.set(attrs, "a");
        }
    }
    const output = [];
    const annotate = (text, retain = false, reconstructed = false) => {
        if (!text) return;
        output.push({ text, annotation: true, retain, reconstructed });
    };
    const prolongedOwners = new Set();
    const alifMaddaOwners = new Set(groups.filter(group => group.source.attributes.alif_madda)
        .map(group => group.attributes));
    const append = (text, vowel = false, owner = null, highlighted = false) => {
        if (!text) return;
        const prolonged = vowel && sequence.maddaOwners.has(owner) &&
            !alifMaddaOwners.has(owner) && !prolongedOwners.has(owner);
        if (prolonged) prolongedOwners.add(owner);
        output.push({ text: text + (prolonged ? "\u0302" : ""), vowel, prolonged, highlighted });
    };
    for (let index = 0; index < groups.length; index++) {
        const group = groups[index], attrs = group.attributes, base = group.baseAttributes || {};
        const reading = group.reading, next = groups[index + 1];
        const source = String(group.source).normalize("NFKC");
        const modifiers = attrs.modifiers || [];
        const tail = () => append(literal(group.tail?.map(item => item.character).join("")));
        if (reading?.kind === "dialect-consumed") {
            if (reading.commentSpelling) annotate(sourceSpelling(group));
            tail();
            continue;
        }
        if (reading?.kind === "silent") {
            annotate(sourceSpelling(group));
            appendTanwin(group);
            tail();
            continue;
        }
        const silent = group.silent || base.tanwinCarrier || base.silentDaggerWaw;
        if (silent) {
            annotate(sourceSpelling(group), Boolean(group.silentArticleLetter && !preferences.omitSilentArticleLetters));
            appendTanwin(group);
            tail();
            continue;
        }
        if (!arabicWord) {
            // Syriac keeps its consonantal alaph and existing ISO-like spelling.
            const marks = modifiers.filter(modifier => !modifier.attributes?.silent_letter)
                .map(modifier => modifier.character);
            append(Object.hasOwn(letters, source) ? convertCluster(source, marks) : literal(source));
            tail();
            continue;
        }
        let consonant = letters[source];
        const currentBase = String(sequence.characters[group.sourceIndex]).normalize("NFKC");
        if (reading?.latinConsonant !== undefined) consonant = reading.latinConsonant;
        else if (reading?.baseSpelling && source === "ج") consonant = "g";
        else if (reading?.kind === "glide" || reading?.kind === "consonant") consonant = letters[currentBase];
        else if (base.hamzaConsonant || attrs.alif_madda) consonant = "ʾ";
        else if (reading?.kind === "vowel-carrier") consonant = "";
        else consonant = letters[currentBase] ?? consonant ?? literal(currentBase);
        const silentTaMarbuta = base.marbuta &&
            (reading?.taMarbutaState === "silent" || reading?.taMarbutaState === "never");
        if (base.marbuta && reading?.taMarbutaState === "pronounced") consonant = "t";
        else if (silentTaMarbuta) consonant = "";
        else if (base.marbuta) consonant = "\u1e97";
        if (reading?.beforeSpelling) annotate(sourceSpelling(group));

        // The source seat remains an orthographic annotation, with its ISO hamza.
        if (base.hamza_above_ya || base.hamza_above_waw &&
            (next || attrs.hasAnySoundingVowel || attrs.sukoon)) annotate(sourceSpelling(group));

        const length = vowelLengths.get(attrs);
        const recoveredLongA = attrs.hasRecoveredModifier("ٰ") || wawDaggerAlifOwners.get(attrs);
        const precedingLength = vowelLengths.get(group.vowelOwner);
        const longAlif = base.pureLongAlif && precedingLength === "a";
        if (group.shuruk) {
            append("ū", true, attrs, group.recoveredShuruk);
            appendTanwin(group);
            tail();
            continue;
        }
        if (group.lengtheningYud && !group.lengtheningAndConsonantalYud || longAlif ||
            reading?.kind === "mater") {
            appendTanwin(group);
            tail();
            continue;
        }
        if (attrs.shadda && consonant && !group.lengtheningAndConsonantalYud) {
            consonant = preferences.replaceShadda ? consonant + consonant : consonant + "\u0304";
        }
        if (base.reconstructedHamza) annotate(consonant, true, true);
        else append(consonant, false, null, urbanReadings &&
            (reading?.baseSpelling || reading?.taMarbutaState === "pronounced"));
        const emittedQualities = new Set();
        if (reading?.vowelQuality && !group.nextShuruk) {
            const highlighted = reading.recoveredModifier || urbanReadings &&
                (reading.vowelFrom !== reading.vowelQuality || modifiers.some(modifier =>
                    modifier.attributes?.recoveredModifier && smartArabicVowels[modifier.character] === reading.vowelQuality));
            append(reading.longVowel || length ? longVowels[reading.vowelQuality] : reading.vowelQuality,
                true, attrs, highlighted);
            emittedQualities.add(reading.vowelQuality);
        }
        for (const modifier of modifiers) {
            const mark = modifier.attributes || {};
            if (modifier.realization === "silent") continue;
            if (mark.forward || mark.shadda || mark.silent_letter || mark.dagesh || mark.antidagesh ||
                mark.geresh || mark.hamza_above || mark.hamza_below || mark.nol) continue;
            if (mark.damma && group.nextShuruk || mark.sukoon && group.lengtheningAndConsonantalYud) continue;
            const quality = mark.fatha ? "a" : mark.kasrah ? "i" : mark.damma ? "u" :
                modifier.character === "ٰ" ? "a" : null;
            if (quality) {
                if (reading?.changes && reading.vowelQuality) continue;
                if (!emittedQualities.has(quality)) {
                    append(length === quality ? longVowels[length] : quality, true, attrs,
                        mark.recoveredModifier || modifier.source === "dialect" || quality === "a" && recoveredLongA);
                }
                emittedQualities.add(quality);
            } else if (Object.hasOwn(smartArabicVowels, modifier.character)) {
                append(smartArabicVowels[modifier.character]);
            }
        }
        if (!emittedQualities.size && attrs.hamza_below && !group.nextShuruk) {
            append(length ? longVowels[length] : "i", true, attrs);
            emittedQualities.add("i");
        }
        if (!emittedQualities.size && attrs.alif_madda) append("ā", true, attrs);
        appendTanwin(group);
        if (silentTaMarbuta && !suppress) annotate("ẗ");
        tail();
    }
    function appendTanwin(group) {
        for (const item of group.tanwin || []) {
            if (item.realization === "silent") continue;
            const text = arabicVowels[item.character] || "";
            if (!text) continue;
            // Hejazi may move the vowel away from hamza before tanwin is emitted.
            // Accent that surviving vowel rather than emitting the same vowel twice.
            if (item.attributes?.vowel === false || groups.some(item => item.reading?.transferredVowel)) {
                const vowel = output.findLast(item => item.vowel);
                if (vowel) {
                    vowel.text = text + (vowel.prolonged ? "\u0302" : "");
                    vowel.highlighted = false;
                    continue;
                }
            }
            const position = output.at(-1)?.annotation ? output.length - 1 : output.length;
            output.splice(position, 0, { text });
        }
    }
    let spelling = "";
    for (const item of output) {
        if (item.highlighted && onRecoveredModifier) {
            const offset = spelling.normalize("NFC").length;
            for (const match of item.text.normalize("NFC").matchAll(/\P{M}/gu)) onRecoveredModifier(offset + match.index);
        }
        spelling += item.annotation ? suppress ? item.retain ? item.text : "" :
            (item.reconstructed ? "{" : "[") + item.text + (item.reconstructed ? "}" : "]") : item.text;
    }
    return spelling.normalize("NFC");
}

export function transliterateSmartLatinWord(text, preferences = {}, context = undefined, onRecoveredModifier) {
    // Build annotations even when hidden: removal and the wasla exception are
    // rendering decisions, not changes to the source reading.
    return renderLatinSequence(buildTransliterationSequence(text,
        { ...preferences, suppressComments: false }, context), preferences, onRecoveredModifier);
}
