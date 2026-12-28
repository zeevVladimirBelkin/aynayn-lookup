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

import { parseWord } from "./parsed-word.js";
import { analysisTextFromWords } from "./morphosyntax-input.js";

/**
 * @typedef {Object} AnalysisWord
 * @property {string} text Written surface, independent of token transformations.
 * @property {number} start Inclusive UTF-16 source offset.
 * @property {number} end Exclusive UTF-16 source offset.
 * @property {ReturnType<typeof parseWord>} tokens Original parsed word, not a copy.
 * @property {boolean} punctuation
 *
 * @typedef {Object} SyntaxNode
 * @property {string} text
 * @property {number} start
 * @property {number} end
 * @property {string} partOfSpeech
 * @property {Record<string, unknown>} [features]
 * @property {number|null} wordIndex zero-based index in the input word array.
 * @property {number|null} tokenStart inclusive index in that word.
 * @property {number|null} tokenEnd exclusive index in that word.
 * @property {{role: string, node: SyntaxNode}[]} dependents
 *
 * @typedef {Object} AnalysisGroup
 * @property {string} text
 * @property {number} start
 * @property {number} end
 * @property {SyntaxNode[]} trees
 * @property {number[]} treeScores Parallel to trees; higher is better.
 * @property {boolean} limited
 *
 * @typedef {AnalysisGroup & {status: "complete"|"partial"|"unparsed",
 * fragments: AnalysisGroup[], unresolved: object[], punctuation: object[]}} SentenceAnalysis
 */

// All backends implement these operations. They may prepare asynchronously;
// analysis stays synchronous because recovery and transliteration are synchronous.
export function createArabicAnalyzer(backend) {
    for (const method of ["analyzeWord", "analyze", "buildFinalYudEvidence",
        "hasAttestedNominalStem", "regularVerbCitation"]) {
        if (typeof backend?.[method] !== "function") throw new TypeError("Missing analyzer method: " + method);
    }
    return Object.freeze({
        id: backend.id,
        prepare: (...args) => backend.prepare?.(...args),
        analyzeWord: (word, context = {}) =>
            backend.analyzeWord(typeof word === "string" ? parseWord(word) : word, context),
        analyze(words, options = {}) {
            if (!Array.isArray(words)) throw new TypeError("Analyzer expects an array of parsed word entries");
            const text = options.text ?? analysisTextFromWords(words);
            let end = 0;
            for (const word of words) {
                if (typeof word.text !== "string" || !word.text.length ||
                    !word.tokens || typeof word.tokens[Symbol.iterator] !== "function" ||
                    !Number.isSafeInteger(word.tokens.length) || typeof word.punctuation !== "boolean" ||
                    !Number.isSafeInteger(word.start) || word.start < end ||
                    word.end !== word.start + word.text.length || text.slice(word.start, word.end) !== word.text) {
                    throw new TypeError("Invalid parsed analysis word");
                }
                end = word.end;
            }
            return backend.analyze(words, { ...options, text });
        },
        buildFinalYudEvidence(words) {
            const parsed = function* () {
                for (const word of words) yield typeof word === "string" ? parseWord(word) : word;
            };
            return backend.buildFinalYudEvidence(parsed());
        },
        hasAttestedNominalStem: reading => backend.hasAttestedNominalStem(reading),
        regularVerbCitation: (reading, vocalized) => backend.regularVerbCitation(reading, vocalized)
    });
}
