/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { parseWord } from "./parsed-word.js";
import { analyzeArabicWord } from "./arabic-morphology.js";
import { readQuranicInitials } from "./quranic-initials.js";
import { applyTashkeelReading } from "./tashkeel/restore.js";
import {
    recoverArticleShadda, recoverBoundPrepositionVowels, recoverFinalYud, recoverGovernedEnding,
    recoverLexicalVowels, recoverMissingDaggerAlif, recoverMissingLongVowels, recoverPreHamzaSukun
} from "./recovery.js";

export function prepareWordReading(word, options, context) {
    const ignoreStandaloneMadda = options?.ignoreStandaloneMadda !== false;
    const reading = context?.wordReading;
    if (reading?.word === word && reading.ignoreStandaloneMadda === ignoreStandaloneMadda) return reading;

    const initials = readQuranicInitials(word, context);
    if (initials) return { word, ignoreStandaloneMadda, initials };

    const evidence = context?.missingVowelEvidence?.get(context.partIndex);
    const cachedWord = evidence?.word === word && (evidence.ignoreStandaloneMadda ?? true) === ignoreStandaloneMadda
        ? evidence.parsedWord : null;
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
    if (options?.restoreArabicSourceHarakat === true && applyTashkeelReading(parsedWord, context?.tashkeelReading)) {
        parsedWord.analysis = analyzeArabicWord(parsedWord, context);
    }
    recoverFinalYud(parsedWord, context?.finalYudEvidence);
    recoverArticleShadda(parsedWord);
    recoverPreHamzaSukun(parsedWord);

    return { word, ignoreStandaloneMadda, parsedWord, canInferMissingVowels };
}

export function sourceVocalization({ word, parsedWord }) {
    if (!parsedWord) return undefined;

    const arabicLetter = /^\p{Script=Arabic}$/u;
    const letters = Array.from(parsedWord).filter(character => arabicLetter.test(String(character)) &&
        /^\p{L}$/u.test(String(character)));
    if (!letters.some(({ attributes }) => attributes.hasRecoveredVowel())) return undefined;

    // Match the source's base letters by position so composed hamza and final
    // yud recovery can inform the reading while the source keeps its spelling.
    const clusters = Array.from(word.matchAll(/\p{L}\p{M}*/gu))
        .filter(([cluster]) => arabicLetter.test(String.fromCodePoint(cluster.codePointAt(0))));
    if (clusters.length !== letters.length) return undefined;

    let text = '', start = 0;
    const recoveredVowels = [];
    for (const [index, { 0: cluster, index: offset }] of clusters.entries()) {
        const end = offset + cluster.length;
        text += word.slice(start, end);
        const added = new Set(letters[index].attributes.modifiers.filter(({ character, attributes }) =>
            attributes?.recoveredVowel && /^\p{M}$/u.test(character) && !cluster.includes(character))
            .map(({ character }) => character));
        for (const vowel of added) {
            recoveredVowels.push(text.length);
            text += vowel;
        }
        start = end;
    }
    return recoveredVowels.length ? { text: text + word.slice(start), recoveredVowels } : undefined;
}
