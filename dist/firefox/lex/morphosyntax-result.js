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

import { legacyEntriesFromWords, tokenSurface } from "./morphosyntax-input.js";

// Version of the logical result schema, independent of token-history ABI v4.
// All ranges use the original request's word and flattened token indices.
export const MORPHOSYNTAX_RESULT_VERSION = 1;

function wordOffsets(words) {
    const offsets = [0];
    for (const word of words) offsets.push(offsets.at(-1) + word.length);
    return offsets;
}

function validRange(start, count, length) {
    return Number.isSafeInteger(start) && Number.isSafeInteger(count) &&
        start >= 0 && count >= 0 && start + count <= length;
}

export function assertAnalysisResult(result, words) {
    const { version, parseGroups, parseCandidates, syntaxNodes, dependencyEdges, morphAnalyses } = result ?? {};
    if (version !== MORPHOSYNTAX_RESULT_VERSION ||
        ![parseGroups, parseCandidates, syntaxNodes, dependencyEdges, morphAnalyses].every(Array.isArray)) {
        throw new TypeError("Invalid morphosyntax result schema/version");
    }
    const offsets = wordOffsets(words);
    let nextWord = 0, nextCandidate = 0;
    for (const group of parseGroups) {
        const { wordStart, wordCount, tokenStart, tokenCount, candidateStart, candidateCount, status, limited } = group;
        if (!validRange(wordStart, wordCount, words.length) || !wordCount || wordStart < nextWord ||
            tokenStart !== offsets[wordStart] || tokenCount !== offsets[wordStart + wordCount] - tokenStart ||
            !validRange(candidateStart, candidateCount, parseCandidates.length) || candidateStart !== nextCandidate ||
            !["complete", "partial", "unparsed"].includes(status) || (status === "unparsed") !== (candidateCount === 0) ||
            typeof limited !== "boolean") throw new TypeError("Invalid morphosyntax parse group");
        nextWord = wordStart + wordCount;
        nextCandidate = candidateStart + candidateCount;
    }
    if (nextCandidate !== parseCandidates.length) throw new TypeError("Ungrouped parse candidate");
    for (const { root, score } of parseCandidates) {
        if (!validRange(root, 1, syntaxNodes.length) || !Number.isFinite(score)) {
            throw new TypeError("Invalid morphosyntax candidate");
        }
    }
    const subtreeStarts = [], subtreeEnds = [];
    let nextEdge = 0;
    for (const [id, node] of syntaxNodes.entries()) {
        const { wordStart, wordCount, tokenStart, tokenCount, partOfSpeech, features, edgeStart, edgeCount } = node;
        if (!validRange(wordStart, wordCount, words.length) || !wordCount ||
            !(tokenStart === null && tokenCount === null ||
                validRange(tokenStart, tokenCount, offsets[wordStart + wordCount]) &&
                tokenCount > 0 && tokenStart >= offsets[wordStart]) ||
            typeof partOfSpeech !== "string" || !features || typeof features !== "object" ||
            Array.isArray(features) || !validRange(edgeStart, edgeCount, dependencyEdges.length) || edgeStart !== nextEdge) {
            throw new TypeError("Invalid morphosyntax syntax node");
        }
        let first = wordStart, last = wordStart + wordCount;
        for (let i = edgeStart; i < edgeStart + edgeCount; i++) {
            const { role, dependent } = dependencyEdges[i];
            // Postorder indices make cycles impossible, and allow consumers
            // to decode or traverse the flat graph without recursion.
            if (typeof role !== "string" || !validRange(dependent, 1, id)) {
                throw new TypeError("Invalid morphosyntax dependency edge");
            }
            first = Math.min(first, subtreeStarts[dependent]);
            last = Math.max(last, subtreeEnds[dependent]);
        }
        subtreeStarts.push(first);
        subtreeEnds.push(last);
        nextEdge += edgeCount;
    }
    if (nextEdge !== dependencyEdges.length) throw new TypeError("Ungrouped dependency edge");
    for (const group of parseGroups) {
        let previous = Infinity;
        for (let i = group.candidateStart; i < group.candidateStart + group.candidateCount; i++) {
            const { root, score } = parseCandidates[i];
            if (subtreeStarts[root] < group.wordStart || subtreeEnds[root] > group.wordStart + group.wordCount ||
                score > previous) throw new TypeError("Invalid morphosyntax candidate range/order");
            previous = score;
        }
    }
    let previousWord = -1;
    for (const { wordIndex, reading, score } of morphAnalyses) {
        if (!validRange(wordIndex, 1, words.length) || wordIndex < previousWord ||
            !reading || typeof reading !== "object" || Array.isArray(reading) ||
            !(score === null || Number.isFinite(score))) throw new TypeError("Invalid morphosyntax morphology analysis");
        previousWord = wordIndex;
    }
    return result;
}

// Offsets exist only on this compatibility side of the interface. Build an
// exact bidirectional mapping from the current parsed tokens, not their origins.
function surfaceCoordinates(entries) {
    const offsets = wordOffsets(entries.map(entry => entry.tokens));
    const starts = [], ends = [], indices = new Map();
    for (let i = 0; i < entries.length; i++) {
        let offset = entries[i].start;
        let index = offsets[i];
        for (const token of entries[i].tokens) {
            starts[index] = offset;
            indices.set(offset, index);
            offset += tokenSurface(token).length;
            ends[index++] = offset;
            indices.set(offset, index);
        }
    }
    return { offsets, starts, ends, indices };
}

function firstEndingAfter(entries, offset) {
    let lo = 0, hi = entries.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (entries[mid].end <= offset) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

function surfaceWordRange(entries, start, end) {
    const first = firstEndingAfter(entries, start);
    let last = first;
    while (last < entries.length && entries[last].start < end) last++;
    return { wordStart: first, wordCount: last - first };
}

// Legacy chart -> shared result. Retain only independent local groups;
// punctuation-only gaps have no parse group, and unknown words are explicit.
export function encodeLegacyAnalysis(sentences, entries, morphology = new Map()) {
    const result = { version: MORPHOSYNTAX_RESULT_VERSION,
        parseGroups: [], parseCandidates: [], syntaxNodes: [], dependencyEdges: [], morphAnalyses: [] };
    // Reuse the original word analyses already computed by the lexical chart,
    // including readings not selected in any tree. The legacy morphology
    // engine does not have numeric weights of its own; null means unknown.
    for (const [wordIndex, entry] of entries.entries()) {
        for (const reading of morphology.get(entry.tokens) ?? []) {
            result.morphAnalyses.push({ wordIndex, reading, score: null });
        }
    }
    const { offsets, indices } = surfaceCoordinates(entries);
    const nodeIds = new WeakMap();
    function encodeNode(node) {
        if (nodeIds.has(node)) return nodeIds.get(node);
        const range = surfaceWordRange(entries, node.start, node.end);
        const from = indices.get(node.start), to = indices.get(node.end);
        const aligned = from !== undefined && to !== undefined && to > from;
        const dependents = node.dependents.map(({ role, node }) => ({ role, dependent: encodeNode(node) }));
        const edgeStart = result.dependencyEdges.length;
        result.dependencyEdges.push(...dependents);
        const id = result.syntaxNodes.length;
        result.syntaxNodes.push({ ...range, tokenStart: aligned ? from : null, tokenCount: aligned ? to - from : null,
            partOfSpeech: node.partOfSpeech, features: node.features ?? {}, edgeStart, edgeCount: dependents.length });
        nodeIds.set(node, id);
        return id;
    }
    function addGroup(group, status, limited) {
        let { wordStart, wordCount } = surfaceWordRange(entries, group.start, group.end);
        // Terminal punctuation is not part of a clause; internal punctuation
        // can occur in a single clause (e.g. a fronted prepositional phrase).
        let end = wordStart + wordCount;
        while (wordStart < end && entries[wordStart].punctuation) wordStart++;
        while (end > wordStart && entries[end - 1].punctuation) end--;
        wordCount = end - wordStart;
        if (!wordCount) return;
        const candidateStart = result.parseCandidates.length;
        for (const [index, tree] of (group.trees ?? []).entries()) {
            result.parseCandidates.push({ root: encodeNode(tree), score: group.treeScores[index] });
        }
        result.parseGroups.push({ wordStart, wordCount, tokenStart: offsets[wordStart], tokenCount: offsets[end] - offsets[wordStart],
            candidateStart, candidateCount: result.parseCandidates.length - candidateStart, status, limited: Boolean(limited) });
    }
    for (const sentence of sentences) {
        if (sentence.trees.length) {
            addGroup(sentence, "complete", sentence.limited);
            continue;
        }
        const spans = [...sentence.fragments, ...sentence.unresolved.map(entry => ({ ...entry, status: "unparsed",
            limited: sentence.limited }))].sort((a, b) => a.start - b.start);
        for (const span of spans) addGroup(span, span.status ?? "partial", span.limited);
    }
    return result;
}

// Transitional projection for JS code that still uses UTF-16 offsets and
// surface strings. No backend-specific objects are needed; the result and
// the original request suffice. Unaligned nodes are not assigned fake offsets.
export function projectAnalysisGroups(result, words) {
    const { entries, text } = legacyEntriesFromWords(words);
    const { offsets, starts, ends } = surfaceCoordinates(entries);
    const cache = [];
    for (const node of result.syntaxNodes) {
        const { wordStart, wordCount, tokenStart, tokenCount, partOfSpeech, features, edgeStart, edgeCount } = node;
        const start = tokenStart === null ? -1 : starts[tokenStart];
        const end = tokenStart === null ? -1 : ends[tokenStart + tokenCount - 1];
        const single = wordCount === 1;
        const decoded = { text: start < 0 ? "" : text.slice(start, end), start, end,
            wordIndex: single ? wordStart : null,
            tokenStart: single && tokenStart !== null ? tokenStart - offsets[wordStart] : null,
            tokenEnd: single && tokenStart !== null ? tokenStart + tokenCount - offsets[wordStart] : null,
            partOfSpeech, features, dependents: result.dependencyEdges.slice(edgeStart, edgeStart + edgeCount)
                .map(({ role, dependent }) => ({ role, node: cache[dependent] })) };
        cache.push(decoded);
    }
    return result.parseGroups.map(group => {
        const { wordStart, wordCount, candidateStart, candidateCount } = group;
        const start = entries[wordStart].start, end = entries[wordStart + wordCount - 1].end;
        const candidates = result.parseCandidates.slice(candidateStart, candidateStart + candidateCount);
        return { ...group, start, end, text: text.slice(start, end),
            trees: candidates.map(({ root }) => cache[root]), treeScores: candidates.map(({ score }) => score) };
    });
}
