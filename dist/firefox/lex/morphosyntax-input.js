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

const wordPattern = /\p{L}[\p{L}\p{M}\u200c\u200d]*|\p{Nd}+(?:[.,\u066b\u066c]\p{Nd}+)*|[^\s]/gu;

// Compatibility adapter for old tests/tools that still start from a string.
// The analyzer itself only accepts already parsed words.
export function analysisWordsFromText(text) {
    let previousEnd = 0;
    return Array.from(text.matchAll(wordPattern), match => {
        const word = parseWord(match[0]);
        // Preserve separators only for this deprecated string compatibility path.
        Object.defineProperty(word, "separatorBefore", { value: text.slice(previousEnd, match.index) });
        previousEnd = match.index + match[0].length;
        return word;
    });
}

export function tokenSurface(token) {
    return token.char + (token.attributes.modifiers ?? []).map(modifier => modifier.character).join("");
}

// The old JS grammar is surface-string based. Reconstruct its temporary view
// from the supplied token objects here, never in the public analyzer contract.
export function legacyEntriesFromWords(words) {
    let offset = 0, previous = "";
    const entries = words.map(tokens => {
        // AttributedString contains base consonant tokens; their modifiers are
        // attached to CharacterAttributes rather than stored as array items.
        const text = Array.from(tokens, tokenSurface).join("");
        const separator = tokens.separatorBefore ??
            (!previous || /^[,.;:!?\u060c\u061b\u061f\u00bb\u201d\u2019)}\]]/u.test(text) ||
                /[\u00ab\u201c({\[]$/u.test(previous) ? "" : " ");
        const start = offset + separator.length;
        const end = start + text.length;
        offset = end;
        previous = text;
        return { text, start, end, tokens, separator, punctuation: !/^[\p{L}\p{Nd}]/u.test(text) };
    });
    return { entries, text: entries.map(entry => entry.separator + entry.text).join("") };
}

// Attach compact, request-local references without copying tokens/history onto
// every competing tree. A split within a word may be unalignable (e.g. ligature
// expansion); in that case retain the surface span and word index only.
export function referenceAnalysisTrees(sentences, entries) {
    const words = entries;
    const ranges = new Map(), nodes = new WeakMap();
    function spans(word) {
        if (!ranges.has(word)) {
            // The temporary spelling was reconstructed from these exact
            // current tokens. Origin letters may differ after transformation.
            let offset = word.start;
            const bounds = [offset];
            for (const token of word.tokens) bounds.push(offset += tokenSurface(token).length);
            ranges.set(word, offset === word.end ? bounds : null);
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
