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

const wordPattern = /\p{L}[\p{L}\p{M}\u200c\u200d]*|\p{Nd}+(?:[.,٫٬]\p{Nd}+)*|[^\s]/gu;

// A word entry carries the original surface span and the already parsed tokens.
// Offsets are UTF-16 offsets in the analysis text, not in a rewritten reading.
export function analysisWord(text, start, tokens = parseWord(text)) {
    return { text, start, end: start + text.length, tokens,
        punctuation: !/^[\p{L}\p{Nd}]/u.test(text) };
}

export function analysisWordsFromText(text) {
    return Array.from(text.matchAll(wordPattern), match => analysisWord(match[0], match.index));
}

// Convenience for callers that supply word entries but do not retain a source
// string. Explicit offsets must be ordered and nonoverlapping.
export function analysisTextFromWords(words) {
    let text = "";
    for (const word of words) {
        if (!Number.isSafeInteger(word.start) || word.start < text.length ||
            word.end !== word.start + word.text.length) {
            throw new TypeError("Invalid analysis word span");
        }
        text += " ".repeat(word.start - text.length) + word.text;
    }
    return text;
}

// Attach compact, request-local references without copying tokens/history onto
// every competing tree. A split within a word may be unalignable (e.g. ligature
// expansion); in that case retain the surface span and word index only.
export function referenceAnalysisTrees(sentences, words) {
    const ranges = new Map(), nodes = new WeakMap();
    function spans(word) {
        if (!ranges.has(word)) {
            const clusters = [...word.text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)];
            const tokens = Array.from(word.tokens);
            const aligned = clusters.length === tokens.length && clusters.every((cluster, i) =>
                String.fromCodePoint(cluster[0].codePointAt(0)) ===
                    (tokens[i].attributes.originToken ?? tokens[i]).char);
            ranges.set(word, aligned ? [...clusters.map(cluster => word.start + cluster.index), word.end] : null);
        }
        return ranges.get(word);
    }
    function reference(node) {
        if (nodes.has(node)) return nodes.get(node);
        let lo = 0, hi = words.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (words[mid].end <= node.start) lo = mid + 1;
            else hi = mid;
        }
        const word = words[lo];
        let ref = { wordIndex: null, tokenStart: null, tokenEnd: null };
        if (word && node.start >= word.start && node.end <= word.end) {
            let tokenStart = null, tokenEnd = null;
            if (node.start === word.start && node.end === word.end) {
                tokenStart = 0;
                tokenEnd = word.tokens.length;
            } else {
                const bounds = spans(word);
                const from = bounds?.indexOf(node.start) ?? -1;
                const to = bounds?.indexOf(node.end) ?? -1;
                if (from >= 0 && to > from) { tokenStart = from; tokenEnd = to; }
            }
            ref = { wordIndex: lo, tokenStart, tokenEnd };
        }
        const result = { ...node, ...ref, dependents: node.dependents.map(edge =>
            ({ ...edge, node: reference(edge.node) })) };
        nodes.set(node, result);
        return result;
    }
    return sentences.map(sentence => ({ ...sentence, trees: sentence.trees.map(reference),
        fragments: sentence.fragments.map(fragment => ({ ...fragment, trees: fragment.trees.map(reference) })) }));
}
