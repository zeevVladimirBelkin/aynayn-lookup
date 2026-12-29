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

import { assertAnalysisResult, projectAnalysisGroups } from "./morphosyntax-result.js";

function assertWords(words) {
    if (!Array.isArray(words)) throw new TypeError("Analyzer expects an array of parsed words");
    for (const word of words) assertParsedWord(word);
}

function assertParsedWord(word) {
    if (!word || !Number.isSafeInteger(word.length) || typeof word[Symbol.iterator] !== "function" ||
        Array.from(word).some(token => typeof token?.char !== "string" || !token.attributes)) {
        throw new TypeError("Expected a parsed AttributedString word");
    }
}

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
        analyzeWord(word, context = {}) {
            assertParsedWord(word);
            return backend.analyzeWord(word, context);
        },
        analyze(words) {
            assertWords(words);
            return assertAnalysisResult(backend.analyze(words), words);
        },
        // Deprecated diagnostic API, not a required backend method. Existing
        // grammar evaluation tools can still inspect whole complex sentences.
        analyzeCompatibility(words) {
            assertWords(words);
            if (backend.analyzeCompatibility) return backend.analyzeCompatibility(words);
            return projectAnalysisGroups(assertAnalysisResult(backend.analyze(words), words), words).map(group => {
                const { status, trees, treeScores } = group;
                return { ...group, trees: status === "complete" ? trees : [],
                    treeScores: status === "complete" ? treeScores : [],
                    fragments: status === "partial" ? [group] : [],
                    unresolved: status === "unparsed" ? [{ text: group.text, start: group.start, end: group.end,
                        punctuation: false }] : [], punctuation: [] };
            });
        },
        buildFinalYudEvidence(words) {
            const parsed = function* () {
                for (const word of words) {
                    assertParsedWord(word);
                    yield word;
                }
            };
            return backend.buildFinalYudEvidence(parsed());
        },
        hasAttestedNominalStem: reading => backend.hasAttestedNominalStem(reading),
        regularVerbCitation: (reading, vocalized) => backend.regularVerbCitation(reading, vocalized)
    });
}
