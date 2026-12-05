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
import { heb, isSyr, isWordLetter } from "../legacy/tables.js";

// These are readings of MARKED positions, not automatic pronunciation rules
// for unmarked words. Do not infer silence from membership in a letter list.
// A written vowel always takes precedence; an unknown reading changes nothing.
// Sources: Nöldeke, Compendious Syriac Grammar, §§17, 20, 23H, 28-32, 38, 63:
// https://en.wikisource.org/wiki/Compendious_Syriac_Grammar/Part_1/Chapter_1
// https://en.wikisource.org/wiki/Compendious_Syriac_Grammar/Part_1/Chapter_2
// https://en.wikisource.org/wiki/Page:Compendious_Syriac_Grammar.djvu/82
const silentPositions = new Map([
    ["ܗܘܐ", [0]], ["ܗܘ", [0]], ["ܗܝ", [0]], // marked enclitic forms
    ["ܒܪܬ", [1]], // daughter, construct; NOT the emphatic ܒܪܬܐ
    ["ܡܕܝܢܬܐ", [3]], ["ܣܦܝܢܬܐ", [3]], // city, ship
    ["ܙܒܢܬܐ", [2]], ["ܫܢܬܐ", [1]], // time, year
    ["ܓܢܒܪܐ", [1]], ["ܓܢܒ", [1]], ["ܓܢܒܝ", [1]], // hero, side, my side
    ["ܡܡܠܠܐ", [2]], ["ܡܛܠܠܐ", [2]], // speech, covering
    ["ܐܢܬ", [1]], ["ܐܢܬܝ", [1]], ["ܐܢܬܘܢ", [1]], ["ܐܢܬܝܢ", [1]],
    ["ܐܢܫ", [0]], ["ܐܢܫܐ", [0]], // person
    ["ܐܚܪܬܐ", [0]], ["ܐܚܪܝܐ", [0]], ["ܐܚܝܢܐ", [0]], // another, last, related
    ["ܐܝܟ", [1]], // as (§23C)
    ["ܝܗܒ", [1]], ["ܝܗܒܬ", [1]], ["ܝܗܒܬܘܢ", [1]], ["ܝܗܒܬܗ", [1]],
    ["ܝܗܘܕܐ", [1]], ["ܝܗܘܕܝܐ", [1]], // marked contracted forms of Judah/Jew
    // Modern reading supplied by the user, not a universal Classical Syriac rule:
    // https://chatgpt.com/share/6abcb76b-92b8-83eb-93c5-4a9992b28048
    ["ܒܬܪ", [1]]
]);

const pronouncedPositions = new Map([
    ["ܫܬܐ", [0]], ["ܫܬܝܢ", [0]], // six, sixty (§20)
    ["ܐܫܬܐ", [1]], ["ܐܫܬܝܢ", [1]], ["ܫܬܝܬܝܐ", [0]],
    ["ܚܕܐ", [0]], // one (f.), also in the user's examples
    ["ܠܚܡܝ", [1]], ["ܦܠܓܘ", [0]], // my bread, were divided (§17)
    ["ܒܪܬܐ", [1]] // the resh is pronounced in the emphatic state (§30)
]);

const reducedVowels = new Map([
    [heb.patah, heb.hataf_patah], [heb.qamats, heb.hataf_qamats],
    [heb.segol, heb.hataf_segol], [heb.tzeyre, heb.hataf_segol],
    [heb.hiriq, heb.shva + heb.hiriq],
    [heb.kubuts, heb.hataf_qamats], [heb.holam, heb.hataf_qamats],
    [heb.hataf_patah, heb.hataf_patah], [heb.hataf_segol, heb.hataf_segol],
    [heb.hataf_qamats, heb.hataf_qamats]
]);

function vowelValue(modifier, attrs) {
    const { character, attributes } = modifier;
    if (character === "\u073c") return attrs.waw ? heb.kubuts : heb.hiriq;
    // The existing renderer also accepts the consonantal dot encodings on
    // waw/yudh/mim as vowels. On bgadkpat, qushshaya/rukkakha stay consonantal.
    if (attributes?.dagesh && (attrs.waw || attrs.mem)) return attrs.waw ? heb.holam : heb.patah;
    if (attributes?.antidagesh && (attrs.waw || attrs.yud || attrs.mem)) {
        return attrs.waw ? heb.kubuts : heb.hiriq;
    }
    if (attrs.vowels?.includes(character)) return attributes?.h ?? character;
    return null;
}

function lexicalRole(word, index) {
    const readings = [];
    // Only complete known forms, optionally with attested proclitics (§23C).
    // No suffix guessing: e.g. ܡܕܝܢܬܝ need not share ܡܕܝܢܬܐ's silent nun.
    for (let offset = 0; offset <= Math.min(3, index); offset++) {
        if (!/^ܘ?ܕ?[ܒܠ]?$/.test(word.slice(0, offset))) continue;
        const stem = word.slice(offset), position = index - offset;
        if (silentPositions.get(stem)?.includes(position)) readings.push("mtalqana");
        if (pronouncedPositions.get(stem)?.includes(position)) readings.push("marhetana");
    }
    return readings.length && readings.every(reading => reading === readings[0]) ? readings[0] : "unknown";
}

function analyzeSyriacMarks(characters) {
    const results = new Map();
    if (!characters.some(character => character.attributes.marhetana_or_mtalqana)) return results;

    let segment = [];
    function resolveSegment() {
        const word = segment.map(({ character }) => String(character)).join("");
        segment.forEach(({ character, index }, position) => {
            const attrs = character.attributes;
            if (!attrs.marhetana_or_mtalqana) return;
            const vowels = attrs.modifiers.map(modifier => ({
                character: modifier.character,
                spelling: reducedVowels.get(vowelValue(modifier, attrs))
            })).filter(vowel => vowel.spelling);
            // An independent, unambiguous silence sign keeps its legacy meaning.
            const explicitSilence = attrs.modifiers.some(modifier =>
                modifier.attributes?.silent_letter && !modifier.attributes.marhetana_or_mtalqana);
            const kind = explicitSilence ? "mtalqana" : vowels.length ? "marhetana" : lexicalRole(word, position);
            results.set(index, {
                kind,
                evidence: explicitSilence ? "explicit-silence" : vowels.length ? "written-vowel" :
                    kind === "unknown" ? "unknown" : "lexicon",
                vowels: kind === "marhetana" ? vowels : []
            });
        });
        segment = [];
    }
    characters.forEach((character, index) => {
        if (!isSyr(String(character)) || !isWordLetter(String(character))) {
            resolveSegment();
            return;
        }
        segment.push({ character, index });
        if (character.attributes.nol) resolveSegment();
    });
    resolveSegment();
    return results;
}

export { analyzeSyriacMarks };
