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

import { createEngine } from "./urban-palestinian-program.js";
import { markConfidenceThreshold } from "../tashkeel/confidence.js";


const atom = value => ({ kind: "atom", value: String(value) });
const string = value => ({ kind: "string", value: String(value) });
const number = value => ({ kind: "number", value: Number(value) });
const boolean = value => atom(value ? "true" : "false");

function hasSingleFatha(a) {
    return a.hasFatha && !a.hasOnlyKasrah && !a.hasOnlyDamma &&
        !a.modifiers.some(m => m.attributes?.kasrah || m.attributes?.damma) &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
}
function hasSingleKasrah(a) {
    return a.hasOnlyKasrah && !a.hasFatha && !a.hasOnlyDamma &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
}
function hasSingleDamma(a) {
    return a.hasOnlyDamma && !a.hasFatha && !a.hasOnlyKasrah &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
}
function bareMater(a) {
    return a && !a.hasAnySoundingVowel && !a.shadda && !a.hasHamza &&
        !a.hasDaggerAlif && !a.a_dead_mother && !a.madda &&
        !a.madda_above && !a.tanwin;
}

function termValue(term) {
    return term?.value;
}
function numericBinding(bindings, name) {
    return Number(termValue(bindings[name]));
}
function stringBinding(bindings, name) {
    return String(termValue(bindings[name]));
}

export function deriveUrbanPalestinianActions({
    characters, indices, letters, baseStem, baseStemStart, fallbackStem,
    fallbackArticleCandidate = false, analysis, article,
    word, readings, jimAsZh = false, constructState, taMarbutaSystem = "alternating"
}) {
    const facts = [];
    const add = (predicate, ...args) => facts.push({
        predicate,
        args: args.map(value => value?.kind ? value : typeof value === "number" ? number(value) : string(value))
    });
    const feature = (position, name) => add("feature", position, atom(name));
    const candidates = analysis.analyses || [];

    add("word", word);
    add("ta_marbuta_system", taMarbutaSystem === "invariant-h" ? "invariant-h" : "alternating");
    if (constructState === "construct") add("syntax_construct_state");
    else if (constructState === "absolute") add("syntax_absolute_state");
    else if (constructState === "ambiguous") add("syntax_ambiguous_state");
    else if (constructState === "unknown") add("syntax_unknown_state");
    const hasResolvedMorphState = candidates.length && candidates.every(({ grammar = {} }) =>
        ["construct", "definite", "indefinite"].includes(grammar.state));
    if (letters.at(-1) === "ة" && constructState == null && !hasResolvedMorphState) {
        add("syntax_unknown_state");
    }
    add("base_stem", baseStem);
    if (baseStem.endsWith("ه")) add("base_stem_without_suffix", baseStem.slice(0, -1));
    if (fallbackStem) {
        add("fallback_stem", fallbackStem);
        if (fallbackStem.endsWith("ه")) add("fallback_stem_without_suffix", fallbackStem.slice(0, -1));
    }
    if (fallbackArticleCandidate) add("candidate_article");
    if (indices.length >= 3) add("min_three_letters");
    if (!candidates.length) add("no_analyses");

    for (const [id, candidate] of candidates.entries()) {
        const grammar = candidate.grammar || {};
        add("analysis", number(id), string(grammar.pos || "none"),
            string(grammar.gender || "none"), string(grammar.number || "none"),
            string(grammar.derivation || "none"),
            boolean(Boolean(candidate.root)),
            boolean(String(candidate.root || "").startsWith("و")),
            string(candidate.pronoun || "none"),
            boolean(grammar.inflectable !== false),
            boolean(Boolean(grammar.cases?.length)),
            string(grammar.aspect || "none"),
            string(grammar.person === undefined ? "none" : grammar.person));
        if (typeof candidate.lemma === "string" && candidate.lemma) add("analysis_lemma", number(id), string(candidate.lemma));
        if (typeof candidate.pattern === "string" && candidate.pattern) add("analysis_pattern", number(id), string(candidate.pattern));
        if (typeof candidate.suffix === "string" && candidate.suffix) add("analysis_suffix", number(id), string(candidate.suffix));
        if (typeof candidate.prefix === "string" && candidate.prefix) add("analysis_prefix", number(id), string(candidate.prefix));
        if (typeof candidate.stem === "string" && candidate.stem) add("analysis_stem", number(id), string(candidate.stem));
        if (typeof candidate.root === "string" && candidate.root) add("analysis_root", number(id), string(candidate.root));
        if (typeof grammar.state === "string" && grammar.state) add("analysis_state", number(id), string(grammar.state));
        if (grammar.hasArticle === true) add("analysis_has_article", number(id));
        if (candidate.pronoun) add("analysis_pronoun", number(id), string(candidate.pronoun));
        for (const grammaticalCase of grammar.cases || []) add("analysis_case", number(id), string(grammaticalCase));
    }

    for (let position = 0; position < indices.length; position++) {
        const sourceIndex = indices[position];
        const a = characters[sourceIndex].attributes;
        const beforeTaMarbuta = position === indices.length - 2 && letters.at(-1) === "ة";
        add("token", position, letters[position]);
        add("letter", position, letters[position]);
        if (position === 0) add("first", position);
        for (const modifier of a.modifiers) {
            const mark = modifier.character;
            const detail = modifier.attributes || {};
            const source = modifier.source || "original";
            const vowel = mark === "\u064e" ? "a" : mark === "\u0650" ? "i" :
                mark === "\u064f" ? "u" : mark === "\u064b" ? "a" :
                mark === "\u064c" ? "u" : mark === "\u064d" ? "i" : null;
            if (vowel) {
                add("vowel", position, string(vowel));
                add("vowel_source", position, string(vowel), string(source));
                if (typeof modifier.confidence === "number") {
                    add("vowel_confidence", position, string(vowel), number(modifier.confidence));
                    // Balanced carries corpus support for some Rawi proposals. Use it for imala.
                    const corpusEvidence = source === "statistical" ||
                        beforeTaMarbuta && source === "rawi_confirmed";
                    if (corpusEvidence && modifier.confidence >= markConfidenceThreshold) {
                        add("high_confidence_vowel", position, string(vowel));
                    }
                }
            }
            if (detail.sukoon || mark === "\u0652") {
                add("sukun", position);
                add("sukun_source", position, string(source));
            }
            if (detail.shadda || mark === "\u0651") {
                add("shadda", position);
                add("shadda_source", position, string(source));
            }
            if (mark === "\u064b") feature(position, "tanwin_fath");
            if (mark === "\u064c") feature(position, "tanwin_damm");
            if (mark === "\u064d") feature(position, "tanwin_kasr");
        }
        if (position >= baseStemStart) add("base_stem_position", position - baseStemStart, position);
        if (fallbackStem && position >= 2) add("fallback_stem_position", position - 2, position);
        if (position + 1 < indices.length) {
            add("next", position, position + 1);
            add("previous", position + 1, position);
        }
        if (hasSingleFatha(a)) feature(position, "single_fatha");
        if (hasSingleKasrah(a)) feature(position, "single_kasrah");
        if (hasSingleDamma(a)) feature(position, "single_damma");
        if (a.sukoon) feature(position, "sukoon");
        if (!a.sukoon) feature(position, "no_sukoon");
        if (a.shadda) feature(position, "shadda");
        if (!a.shadda) feature(position, "no_shadda");
        if (!a.hasAnySoundingVowel) feature(position, "no_sounding_vowel");
        if (!a.tanwin) feature(position, "no_tanwin");
        if (a.tanwin) feature(position, "tanwin");
        if (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin && !a.hasDaggerAlif) {
            feature(position, "unknown_vowel");
        }
        if (!a.hasHamza) feature(position, "no_hamza");
        if (!a.hasDaggerAlif) feature(position, "no_dagger_alif");
        if (!a.a_dead_mother) feature(position, "no_dead_mother");
        if (!a.madda) feature(position, "no_madda");
        if (!a.madda_above) feature(position, "no_madda_above");
        if (bareMater(a)) feature(position, "bare_mater");
        if (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin &&
            !a.hasDaggerAlif) feature(position, "unvowelled_article");
        if (!readings.has(sourceIndex)) feature(position, "no_existing_reading");
        if (!readings.get(sourceIndex)?.vowelQuality) feature(position, "no_vowel_quality");
        if (position === indices.length - 1) {
            const sounding = a.modifiers.filter(m => m.attributes?.fatha ||
                m.attributes?.kasrah || m.attributes?.damma || m.attributes?.tanwin ||
                m.attributes?.accusative || /^[\u064B-\u064D]$/u.test(m.character));
            if (sounding.length === 1) feature(position, "single_case_marker");
            if (!a.alif && !a.yud && !a.waw && !a.hasHamza &&
                !a.hasDaggerAlif && !a.sukoon) feature(position, "eligible_case_ending");
            add("last", position);
        }
    }

    if (article?.alifIndex != null) {
        const position = indices.indexOf(article.alifIndex);
        if (position >= 0) {
            const unprefixed = position === 0 && article.prefix === "ال";
            const prefixed = position > 0 && /^(?:[وف]?[بك]|[وف])ال$/u.test(article.prefix);
            if (unprefixed) add("article", atom("unprefixed"), number(position));
            else if (prefixed) add("article", atom("prefixed"), number(position));
            if (article.sharedLam === false) add("article_assimilation_allowed");
        }
    }
    if (fallbackArticleCandidate) add("article_assimilation_allowed");
    if (jimAsZh) add("option", atom("jim_as_zh"));

    const engine = createEngine({ maxProofsPerFact: 4096 });
    engine.applyChanges({ insert: facts });
    const query = goal => engine.query(goal).map(result => result.bindings);

    const position = (bindings, name) => indices[numericBinding(bindings, name)];



    const actions = {
        consonants: query("consonant_action(P, Letter, Latin, Rule)").map(b => ({
            index: position(b, "P"), letter: stringBinding(b, "Letter"),
            latin: stringBinding(b, "Latin"), rule: stringBinding(b, "Rule")
        })),
        lexicalShortE: query("lexical_short_e_action(P)").map(b => position(b, "P")),
        lexicalLongI: query("lexical_long_i_action(P)").map(b => position(b, "P")),
        vowels: query("vowel_action(P, Quality, Rule, From, Long)").map(b => ({
            index: position(b, "P"), quality: stringBinding(b, "Quality"),
            rule: stringBinding(b, "Rule"), from: stringBinding(b, "From"),
            long: termValue(b.Long) === "true"
        })),
        suffixes: query("suffix_action(P)").map(b => position(b, "P")),
        shortO: query("short_o_action(Owner, Waw, Rule, From)").map(b => ({
            owner: position(b, "Owner"), waw: position(b, "Waw"),
            rule: stringBinding(b, "Rule"), from: stringBinding(b, "From")
        })),
        feminineImala: query("feminine_imala_action(P, From)").map(b => ({
            index: position(b, "P"), from: stringBinding(b, "From")
        })),
        fallbackArticle: query("fallback_article(P)").map(b => position(b, "P")),
        articleInitial: query("article_initial(P)").map(b => position(b, "P")),
        articleAssimilation: query("article_assimilation(P)").map(b => position(b, "P")),
        silentTaMarbuta: query("silent_ta_marbuta(P)").map(b => position(b, "P")),
        taMarbutaStates: query("ta_marbuta_state(P, State)").map(b => ({
            index: position(b, "P"), state: stringBinding(b, "State")
        })),
        candidateVowels: query("candidate_vowel(P, Vowel, Rule)").map(b => ({
            index: position(b, "P"), vowel: stringBinding(b, "Vowel"), rule: stringBinding(b, "Rule")
        })),
        consumes: query("consume_action(P, Rule, Bracketed, Annotation)").map(b => ({
            index: position(b, "P"), rule: stringBinding(b, "Rule"),
            bracketed: termValue(b.Bracketed) === "true",
            annotation: stringBinding(b, "Annotation")
        })),
        endingRemovals: query("remove_ending_action(P, Rule)").map(b => ({
            index: position(b, "P"), rule: stringBinding(b, "Rule")
        })),
        finalShortening: query("final_shortening(Owner, Carrier, Quality, From)").map(b => ({
            owner: position(b, "Owner"), carrier: position(b, "Carrier"),
            quality: stringBinding(b, "Quality"), from: stringBinding(b, "From"),
            pluralAlif: null
        })),
        pluralShortening: query("final_shortening_plural(Owner, Waw, Alif)").map(b => ({
            owner: position(b, "Owner"), carrier: position(b, "Waw"),
            quality: "u", from: "ū", pluralAlif: position(b, "Alif")
        }))
    };
    return actions;
}
