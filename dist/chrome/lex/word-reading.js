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
import { parseWord, tokenHistoryMode } from "./parsed-word.js";
import { analyzeArabicWord } from "./arabic-morphology.js";
import { readQuranicInitials } from "./quranic-initials.js";
import { applyTashkeelReading } from "./tashkeel/restore.js";
import { activeTashkeelMode } from "./tashkeel/modes.js";
import { dictionaryAgreementReading } from "./tashkeel/dictionary-agreement.js";
import {
    recoverArticleShadda, recoverBoundPrepositionVowels, recoverFinalYud, recoverGovernedEnding,
    recoverLexicalVowels, recoverMissingDaggerAlif, recoverMissingLongVowels, recoverPreHamzaSukun
} from "./recovery.js";

export function prepareWordReading(word, options, context) {
    const ignoreStandaloneMadda = options?.ignoreStandaloneMadda !== false;
    const mode = tokenHistoryMode(options);
    const reading = context?.wordReading;
    if (reading?.word === word && reading.ignoreStandaloneMadda === ignoreStandaloneMadda &&
        (!reading.parsedWord?.first || reading.parsedWord.first.attributes.historyMode === mode)) return reading;

    const initials = readQuranicInitials(word, context);
    if (initials) return { word, ignoreStandaloneMadda, initials };

    const evidence = context?.missingVowelEvidence?.get(context.partIndex);
    const cachedWord = evidence?.word === word && (evidence.ignoreStandaloneMadda ?? true) === ignoreStandaloneMadda
        && evidence.parsedWord?.first?.attributes.historyMode === mode ? evidence.parsedWord : null;
    // Later occurrences still need the original pointing as evidence.
    const parsedWord = cachedWord ? Object.assign(cachedWord.clone(), {
        menuqqad: cachedWord.menuqqad, numberOfConsonants: cachedWord.numberOfConsonants, tanwin: cachedWord.tanwin
    }) : parseWord(word, options);
    parsedWord.analysis = analyzeArabicWord(parsedWord, context);
    const canInferMissingVowels = recoverMissingLongVowels(parsedWord, context, word);
    recoverBoundPrepositionVowels(parsedWord);
    recoverLexicalVowels(parsedWord);
    recoverMissingDaggerAlif(parsedWord);
    recoverGovernedEnding(parsedWord, context);
    const tashkeelReading = options?.restoreArabicSourceHarakat === true
        ? context?.tashkeelReading : context?.certainSyntaxReading;
    const source = options?.restoreArabicSourceHarakat === true &&
        activeTashkeelMode(options) !== "unconditional" ? "statistical" : "unconditional";
    if (applyTashkeelReading(parsedWord, tashkeelReading, {
        source, provenance: context?.tashkeelReadingProvenance
    })) {
        parsedWord.analysis = analyzeArabicWord(parsedWord, context);
    }
    recoverFinalYud(parsedWord, context?.finalYudEvidence);
    recoverArticleShadda(parsedWord);
    recoverPreHamzaSukun(parsedWord);
    if (options?.restoreArabicSourceHarakat === true && options.arabicDictionaryAgreement === true &&
        activeTashkeelMode(options) !== "unconditional" && !context?.prosodySuppressed) {
        const current = sourceVocalization({ word, parsedWord })?.text ?? word;
        const reading = dictionaryAgreementReading(word, current);
        if (applyTashkeelReading(parsedWord, reading, { source: "statistical", rule: "dictionaryAgreement" })) {
            parsedWord.analysis = analyzeArabicWord(parsedWord, context);
        }
    }

    return { word, ignoreStandaloneMadda, parsedWord, canInferMissingVowels };
}

export function sourceVocalization({ word, parsedWord }) {
    if (!parsedWord) return undefined;

    const arabicLetter = /^\p{Script=Arabic}$/u;
    const letters = Array.from(parsedWord).filter(character => arabicLetter.test(String(character)) &&
        /^\p{L}$/u.test(String(character)));
    if (!letters.some(({ attributes }) => attributes.hasRecoveredModifier())) return undefined;

    // Match the source's base letters by position so composed hamza and final
    // yud recovery can inform the reading while the source keeps its spelling.
    const clusters = Array.from(word.matchAll(/\p{L}\p{M}*/gu))
        .filter(([cluster]) => arabicLetter.test(String.fromCodePoint(cluster.codePointAt(0))));
    if (clusters.length !== letters.length) return undefined;

    let text = '', start = 0;
    const recoveredModifiers = [];
    for (const [index, { 0: cluster, index: offset }] of clusters.entries()) {
        const end = offset + cluster.length;
        text += word.slice(start, end);
        const added = new Set(letters[index].attributes.modifiers.filter(({ character, attributes }) =>
            attributes?.recoveredModifier && /^\p{M}$/u.test(character) && !cluster.includes(character))
            .map(({ character }) => character));
        for (const vowel of added) {
            recoveredModifiers.push(text.length);
            text += vowel;
        }
        start = end;
    }
    return recoveredModifiers.length ? { text: text + word.slice(start), recoveredModifiers } : undefined;
}
