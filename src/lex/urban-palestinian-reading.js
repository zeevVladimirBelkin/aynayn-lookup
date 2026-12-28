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
import { deriveUrbanPalestinianActions } from './palestinian/urban-palestinian-datalog.js';

function resolveUrbanPalestinianReading(characters, analysis, {
    omittedAlifIndices = new Set(),
    omitDageshFromUngeminatedDaletTav = false,
    jimAsZh = false,
    shortOStyle = 'holamHaser',
    suffixHolamMale = true,
    constructState,
    taMarbutaSystem = 'alternating'
} = {}) {
    const readings = new Map();
    const indices = characters.map((character, index) =>
        isWordLetter(String(character)) && !omittedAlifIndices.has(index) ? index : -1
    ).filter(index => index >= 0);
    const letters = indices.map(index =>
        String(characters[index]).normalize('NFKC').replace('ٱ', 'ا')
    );
    if (!indices.length) return readings;

    const article = analysis.hasArticle === true ? analysis.article : null;
    const stemStart = article?.stemIndex != null ? Math.max(0, indices.indexOf(article.stemIndex)) : 0;
    const baseStem = letters.slice(stemStart).join('');
    const candidateStem = letters.slice(2).join('');
    const first = characters[indices[0]].attributes;
    const second = characters[indices[1]]?.attributes;
    const fallbackArticleCandidate = !article && analysis.hasArticle === false &&
        !(analysis.analyses || []).length && letters[0] === 'ا' && letters[1] === 'ل' &&
        first.hasOnlyKasrah && !first.hasFatha && !first.sukoon && !first.tanwin &&
        !first.hasDaggerAlif && second?.sukoon && !second.hasAnySoundingVowel;

    const shortO = ({
        holamHaser: heb.holam,
        qamatsQatan: '\u05C7',
        hatafQamats: heb.hataf_qamats
    })[shortOStyle] ?? heb.holam;
    const update = (index, value) => readings.set(index, { ...readings.get(index), ...value });
    const vowel = (index, quality, spelling, rule, long = false, from = 'a') => update(index, {
        vowelQuality: quality,
        vowelSpelling: spelling,
        vowelFrom: from,
        longVowel: long,
        changes: [...(readings.get(index)?.changes || []), {
            kind: 'vowel', rule, from, to: quality, long
        }]
    });
    const actions = deriveUrbanPalestinianActions({
        characters, indices, letters, baseStem, baseStemStart: stemStart,
        fallbackStem: fallbackArticleCandidate ? candidateStem : null,
        fallbackArticleCandidate, analysis, article,
        word: letters.join(''), readings, jimAsZh, constructState, taMarbutaSystem
    });
    readings.candidateVowels = actions.candidateVowels;
    if (letters.at(-1) === 'ة') {
        const index = indices.at(-1);
        const state = actions.taMarbutaStates.find(action => action.index === index)?.state ?? 'unknown';
        const change = state === 'silent'
            ? { kind: 'consonant', rule: 'R07-ta-marbuta-absolute', from: 't', to: '' }
            : state === 'pronounced'
                ? { kind: 'consonant', rule: 'R08-ta-marbuta-construct', from: 't', to: 't' }
                : state === 'never'
                    ? { kind: 'consonant', rule: 'R07-ta-marbuta-invariant-h', from: 't', to: '' }
                    : null;
        update(index, {
            taMarbutaState: state,
            changes: [...(readings.get(index)?.changes || []), ...(change ? [change] : [])]
        });
    }

    const consonantSpellings = {
        'ق': heb.alef,
        'ث': heb.tab + heb.dagesh,
        'ت': heb.tab + heb.dagesh,
        'ذ': heb.daleth + heb.dagesh,
        'ظ': heb.tsadi + heb.upperDot,
        'س': heb.samekh,
        'ز': heb.zayn,
        'ج': heb.zayn + heb.geresh
    };
    for (const action of actions.consonants) {
        const attributes = characters[action.index].attributes;
        let spelling = consonantSpellings[action.letter];
        if (!spelling) continue;
        if (omitDageshFromUngeminatedDaletTav && !attributes.shadda) {
            spelling = spelling.replace(heb.dagesh, '');
        }
        update(action.index, {
            baseSpelling: spelling,
            latinConsonant: action.latin,
            changes: [...(readings.get(action.index)?.changes || []), {
                kind: 'consonant', rule: action.rule,
                from: letters[indices.indexOf(action.index)], to: action.latin
            }]
        });
    }

    for (const index of actions.lexicalLongI) {
        characters[index].attributes.addModifierCharacter(ar.kasrah, true, false, 'dialect', null, 'urbanPalestinianLexicalLongI');
        update(index, { changes: [{
            kind: 'vowel', rule: 'lexical-long-i', from: '', to: 'ī'
        }] });
    }
    for (const index of actions.lexicalShortE) {
        vowel(index, 'e', heb.segol, 'lexical-short-e', false, 'i');
    }

    const vowelSpelling = (quality, long) => {
        if (long && quality === 'e') return heb.tzeyre + heb.yud;
        if (long && quality === 'o') return heb.waw + heb.holam;
        return ({
            a: heb.patah,
            e: heb.segol,
            i: heb.hiriq,
            o: shortO,
            u: heb.kubuts
        })[quality];
    };
    for (const action of actions.vowels) {
        const spelling = action.rule === 'masculine-possessive-suffix' && suffixHolamMale
            ? heb.waw + heb.holam
            : vowelSpelling(action.quality, action.long);
        if (spelling) vowel(action.index, action.quality, spelling,
            action.rule, action.long, action.from);
    }

    for (const action of actions.suffixes) {
        const position = indices.indexOf(action);
        const previous = indices[position - 1];
        const suffix = characters[action]?.attributes;
        if (previous == null || !suffix) continue;
        suffix.removeModifierByAttribute('vowel', 'urbanPalestinianSuffix');
        update(action, {
            kind: 'possessive-suffix',
            bracketed: true,
            latinConsonant: '',
            changes: [...(readings.get(action)?.changes || []), {
                kind: 'suffix', rule: 'masculine-possessive-suffix', from: 'ه', to: 'o'
            }]
        });
    }

    for (const action of actions.shortO) {
        vowel(action.owner, 'o', shortO, action.rule, false, action.from);
    }

    for (const index of actions.articleInitial) {
        update(index, { articleAlif: true, initialVowel: true, latinConsonant: '' });
    }
    readings.articleAssimilation = new Set(actions.articleAssimilation);

    for (const action of actions.endingRemovals) {
        const attributes = characters[action.index]?.attributes;
        if (!attributes) continue;
        const sounding = attributes.modifiers.filter(modifier =>
            modifier.attributes?.fatha || modifier.attributes?.kasrah ||
            modifier.attributes?.damma || modifier.attributes?.tanwin ||
            modifier.attributes?.accusative || /^[\u064B-\u064D]$/u.test(modifier.character)
        );
        if (sounding.length !== 1) continue;
        const mark = sounding[0];
        attributes.setVowelRealization(mark.character, 'silent',
            { code: 'dialect-case-ending', rule: action.rule },
            'dialect', 1, action.rule);
        update(action.index, {
            changes: [...(readings.get(action.index)?.changes || []), {
                kind: 'vowel', rule: action.rule, from: mark.character, to: '',
                realization: 'silent'
            }]
        });
    }

    for (const action of [...actions.finalShortening, ...actions.pluralShortening]) {
        const spelling = ({
            a: heb.patah,
            i: heb.hiriq,
            u: heb.kubuts
        })[action.quality];
        if (spelling) vowel(action.owner, action.quality, spelling,
            'unstressed-final-vowel', false, action.from);
        if (action.quality === 'i') update(action.carrier, { commentSpelling: heb.yud });
    }

    for (const action of actions.consumes) {
        const index = action.index;
        const rule = action.rule;
        const consonantChange = rule === 'diphthong-monophthongization' ||
            rule === 'short-o-orthographic-waw';
        update(index, {
            kind: 'dialect-consumed',
            ...(action.bracketed ? { bracketed: true } : {}),
            ...(action.annotation ? { annotationSpelling: heb.waw } : {}),
            changes: [...(readings.get(index)?.changes || []), {
                kind: consonantChange ? 'consonant' : 'vowel',
                rule,
                from: rule === 'short-o-orthographic-waw' ? 'و' : String(characters[index]),
                to: ''
            }]
        });
    }

    // Keep dialect evidence separate from source pointing and serialized output.
    for (const [index, reading] of readings) {
        const attributes = characters[index].attributes;
        const input = attributes.tokenState;
        if (!input) continue;
        let consonant = input.consonant;
        let vowel = input.marks.filter(m => m.kind === 'vowel' || m.kind === 'sukun').at(-1) ?? null;
        const mode = attributes.historyMode;
        const steps = [];
        let previous = input;
        const project = (kind, value, rule, confidence = null) => {
            if (mode === 'standard' && steps.length) {
                previous = Object.freeze({ consonant, vowel });
                steps.length = 0;
            }
            const feature = Object.freeze({ value, source: 'urbanPalestinian', rule, confidence });
            if (kind === 'consonant') consonant = feature;
            else vowel = feature;
            if (mode !== 'minimal') steps.push(Object.freeze({ rule, consonant, vowel }));
        };
        if (reading.articleAlif) project('consonant', '', 'article-alif');
        for (const change of reading.changes ?? []) {
            if (change.kind === 'suffix') project('consonant', '', change.rule);
            project(change.kind, change.to, change.rule, change.confidence);
        }
        Object.defineProperty(reading, 'tokenHistory', { value: Object.freeze({
            origin: attributes.origin, mode, consonant, vowel, steps: Object.freeze(steps),
            input: mode === 'minimal' ? undefined : previous,
            msaHistory: mode === 'full' || !steps.length && mode === 'standard' ? attributes.history : undefined
        }) });
    }
    return readings;
}

export { resolveUrbanPalestinianReading };
