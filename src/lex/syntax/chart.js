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

import { analysisWordsFromText, legacyEntriesFromWords } from "../morphosyntax-input.js";

const MAX_CHART_TOKENS = 96;
const MAX_CANDIDATES_PER_KIND = 12;
const MAX_TREES = 8;
// Comparison is internal to segmentation; returned tree scores are unchanged.
// Prefer one connected clause on ties, and require evidence for an extra split.
const CLAUSE_SPLIT_COST = 2;
const sentenceEnd = /^[.!?…。]$/u;
const closingPunctuation = /^[»”’)\]}]$/u;

function* sentences(text, words, grammar) {
    let tokens = [], ended = false, end = 0;
    for (const token of words) {
        const { text: value, start } = token;
        const lineBreak = /[\r\n\u2028\u2029]/u.test(text.slice(end, start));
        const terminal = sentenceEnd.test(value) || grammar.endsSentence?.(value);
        if (tokens.length && (lineBreak || ended && !closingPunctuation.test(value) && !terminal)) {
            yield tokens;
            tokens = [];
            ended = false;
        }
        end = token.end;
        tokens.push(token);
        ended ||= terminal;
    }
    if (tokens.length) yield tokens;
}

export function leaf(token, partOfSpeech) {
    return { text: token.text, start: token.start, end: token.end, partOfSpeech, dependents: [] };
}

export function attach(head, role, node) {
    const dependents = [...head.dependents, { role, node }];
    dependents.sort((a, b) => a.node.start - b.node.start);
    return { ...head, dependents };
}

function byScore(a, b) {
    return (b.score ?? 0) - (a.score ?? 0);
}

function updateFloor(group) {
    group.floor = Infinity;
    for (const [key, candidate] of group.readings) {
        const score = candidate.score ?? 0;
        if (score < group.floor) {
            group.floor = score;
            group.lowest = key;
        }
    }
}

function parseSpan(text, tokens, grammar, keepBoundaryCandidates) {
    const chart = tokens.map(() => []);
    const unknown = [0];
    const truncated = tokens.map(() => []);
    const nodeIds = new WeakMap();
    const structures = new Map();
    let limited = false;
    function nodeId(node) {
        const cached = nodeIds.get(node);
        if (cached !== undefined) return cached;
        const { dependents, ...fields } = node;
        const key = JSON.stringify([fields, dependents.map(edge => [edge.role, nodeId(edge.node)])]);
        let id = structures.get(key);
        if (id === undefined) {
            id = structures.size;
            structures.set(key, id);
        }
        nodeIds.set(node, id);
        return id;
    }
    function trees(entries, bounds) {
        const unique = new Map();
        const ranked = [...entries].sort(byScore);
        for (const { node, score = 0 } of ranked) {
            const id = nodeId(node);
            // Keep the old ordering and representative, but retain the best score.
            unique.set(id, { node, score: unique.get(id)?.score ?? score });
        }
        bounds.limited ||= unique.size > MAX_TREES;
        limited ||= bounds.limited;
        const retained = [...unique.values()].slice(0, MAX_TREES);
        return { trees: retained.map(item => item.node), treeScores: retained.map(item => item.score) };
    }
    // Each chart cell holds distinct readings of one span. Subtrees can be
    // referenced by multiple candidates without repeating their construction.
    for (let length = 1; length <= tokens.length; length++) {
        for (let start = 0; start + length <= tokens.length; start++) {
            if (length > 1 && unknown[start + length] !== unknown[start]) {
                chart[start][length] = [];
                continue;
            }
            const groups = new Map();
            let cellLimited = false;
            for (let split = 1; split < length; split++) {
                cellLimited ||= Boolean(truncated[start][split] || truncated[start + split][length - split]);
            }
            function add(candidate) {
                if (!groups.has(candidate.kind)) groups.set(candidate.kind, { readings: new Map(), floor: -Infinity });
                const group = groups.get(candidate.kind);
                const score = candidate.score ?? 0;
                const atCapacity = group.readings.size === MAX_CANDIDATES_PER_KIND;
                // Once pruning is known, a candidate below the floor cannot
                // affect the retained readings, even if it is a duplicate.
                if (atCapacity && cellLimited && score <= group.floor) return;
                const { node, score: _score, ...state } = candidate;
                const key = JSON.stringify([state, nodeId(node)]);
                const previous = group.readings.get(key);
                if (previous && score <= (previous.score ?? 0)) return;
                if (!previous && atCapacity) {
                    limited = cellLimited = true;
                    if (score <= group.floor) return;
                    group.readings.delete(group.lowest);
                }
                group.readings.set(key, candidate);
                if (group.readings.size === MAX_CANDIDATES_PER_KIND) updateFloor(group);
            }
            if (length === 1) {
                for (const candidate of grammar.lexical(tokens[start])) add(candidate);
                unknown.push(unknown[start] + Number(groups.size === 0));
            } else {
                for (let leftLength = 1; leftLength < length; leftLength++) {
                    for (const left of chart[start][leftLength]) {
                        for (const right of chart[start + leftLength][length - leftLength]) {
                            const score = (left.score ?? 0) + (right.score ?? 0);
                            grammar.combine(left, right, (candidate, adjustment = 0) =>
                                add({ ...candidate, score: score + adjustment }));
                        }
                    }
                }
            }
            truncated[start][length] = cellLimited;
            chart[start][length] = [...groups.values()].flatMap(group => [...group.readings.values()]);
        }
    }
    const entire = chart[0][tokens.length];
    const complete = entire.filter(grammar.isSentence);
    const boundaryCandidates = keepBoundaryCandidates
        ? entire.filter(item => grammar.isSentence(item) || grammar.isBoundaryFragment?.(item)).sort(byScore)
        : [];
    limited ||= boundaryCandidates.length > MAX_CANDIDATES_PER_KIND;
    boundaryCandidates.length = Math.min(boundaryCandidates.length, MAX_CANDIDATES_PER_KIND);
    function wholeClause() {
        const bounds = { limited: Boolean(truncated[0][tokens.length]) };
        const result = trees(complete, bounds);
        return { ...result, fragments: [], unresolved: [], limited, treeLimited: bounds.limited, boundaryCandidates };
    }
    if (complete.length && !grammar.preferClauses) return wholeClause();

    // A complete local clause is useful even when it is a single verb.
    // For the clause-oriented interface, prefer coverage by actual clauses to
    // coverage by connected but non-clausal phrases. Keep legacy ranking for
    // the whole-sentence diagnostic parser.
    const best = new Array(tokens.length + 1);
    best[tokens.length] = { clauseCoverage: 0, covered: 0, count: 0, score: 0 };
    for (let start = tokens.length - 1; start >= 0; start--) {
        const skipped = best[start + 1];
        best[start] = { clauseCoverage: skipped.clauseCoverage, covered: skipped.covered,
            count: skipped.count, score: skipped.score, length: 1 };
        for (let length = 1; start + length <= tokens.length; length++) {
            const cell = chart[start][length];
            const clauses = cell.filter(grammar.isSentence);
            const connected = grammar.preferClauses && clauses.length ? clauses :
                cell.filter(candidate => candidate.node.dependents.length || grammar.isSentence(candidate));
            if (!connected.length) continue;
            const status = connected.every(grammar.isSentence) ? "complete" : "partial";
            const rest = best[start + length];
            const clauseCoverage = rest.clauseCoverage +
                (grammar.preferClauses && status === "complete" ? length : 0);
            const covered = length + rest.covered, count = 1 + rest.count;
            const old = best[start];
            const score = rest.score + Math.max(...connected.map(candidate => candidate.score ?? 0)) -
                (grammar.preferClauses ? CLAUSE_SPLIT_COST : 0);
            // A low-scoring reading covering the entire span must not crowd
            // out two much stronger local clauses in unvocalized text.
            const better = clauseCoverage !== old.clauseCoverage ? clauseCoverage > old.clauseCoverage :
                covered !== old.covered ? covered > old.covered :
                grammar.preferClauses && score !== old.score ? score > old.score :
                count !== old.count ? count < old.count : score > old.score;
            if (better) best[start] = { clauseCoverage, covered, count, score, length, connected, status };
        }
    }
    if (grammar.preferClauses) {
        if (best[0].length === tokens.length && best[0].status === "complete") return wholeClause();
        // Do not later join a competing whole-span reading that lost the
        // segmentation decision. A complete-span PP remains joinable.
        if (best[0].length !== tokens.length || !best[0].connected) boundaryCandidates.length = 0;
    }
    const fragments = [], unresolved = [];
    for (let start = 0; start < tokens.length;) {
        const { length, connected, status } = best[start];
        if (connected) {
            const from = tokens[start].start, to = tokens[start + length - 1].end;
            const bounds = { limited: Boolean(truncated[start][length]) };
            const result = trees(connected, bounds);
            fragments.push({ text: text.slice(from, to), start: from, end: to, ...result, status, limited: bounds.limited });
        } else {
            unresolved.push(tokens[start]);
        }
        start += length;
    }
    return { trees: [], treeScores: [], fragments, unresolved, limited, boundaryCandidates };
}

function analyzeSentence(text, tokens, grammar) {
    const spans = [], punctuation = [];
    let span = [];
    for (const token of tokens) {
        if (token.punctuation) {
            punctuation.push(token);
            if (span.length) spans.push(span);
            span = [];
        } else {
            span.push(token);
        }
    }
    if (span.length) spans.push(span);
    const start = tokens[0].start, end = tokens.at(-1).end;
    const fragments = [], unresolved = [];
    const boundarySpans = [];
    let trees = [], treeScores = [], limited = false;
    for (const words of spans) {
        for (let offset = 0; offset < words.length; offset += MAX_CHART_TOKENS) {
            const chunk = words.slice(offset, offset + MAX_CHART_TOKENS);
            const keepBoundaryCandidates = grammar.joinSeparated && spans.length > 1 && chunk.length === words.length;
            const parsed = parseSpan(text, chunk, grammar, keepBoundaryCandidates);
            limited ||= parsed.limited || chunk.length < words.length;
            const from = chunk[0].start, to = chunk.at(-1).end;
            if (parsed.boundaryCandidates.length) {
                boundarySpans.push({ from, to, candidates: parsed.boundaryCandidates });
            }
            if (parsed.trees.length) {
                if (spans.length === 1 && chunk.length === words.length) {
                    trees = parsed.trees;
                    treeScores = parsed.treeScores;
                } else {
                    fragments.push({ text: text.slice(from, to), start: from, end: to, trees: parsed.trees,
                        treeScores: parsed.treeScores, status: "complete",
                        limited: parsed.treeLimited || Boolean(grammar.preferClauses && chunk.length < words.length) });
                }
            }
            fragments.push(...parsed.fragments.map(fragment => grammar.preferClauses && chunk.length < words.length
                ? { ...fragment, limited: true } : fragment));
            unresolved.push(...parsed.unresolved);
        }
    }
    if (boundarySpans.length > 1 && boundarySpans.length === spans.length) {
        let joined = boundarySpans[0].candidates;
        for (let i = 1; i < boundarySpans.length && joined.length; i++) {
            const left = boundarySpans[i - 1], right = boundarySpans[i];
            const separator = text.slice(left.to, right.from).trim();
            const combinations = [];
            for (const head of joined) {
                for (const dependent of right.candidates) {
                    const candidate = grammar.joinSeparated(head, dependent, separator);
                    if (candidate) combinations.push({ ...candidate, score: (head.score ?? 0) + (dependent.score ?? 0) });
                }
            }
            limited ||= combinations.length > MAX_CANDIDATES_PER_KIND;
            joined = combinations.sort(byScore).slice(0, MAX_CANDIDATES_PER_KIND);
        }
        const complete = joined.filter(grammar.isSentence);
        if (complete.length) {
            const distinct = new Map();
            for (const { node, score = 0 } of complete) {
                const key = JSON.stringify(node);
                distinct.set(key, { node, score: Math.max(distinct.get(key)?.score ?? -Infinity, score) });
            }
            limited ||= distinct.size > MAX_TREES;
            const retained = [...distinct.values()].slice(0, MAX_TREES);
            trees = retained.map(item => item.node);
            treeScores = retained.map(item => item.score);
            fragments.length = 0;
            unresolved.length = 0;
        }
    }
    const status = trees.length ? "complete" : fragments.length ? "partial" : "unparsed";
    const surface = ({ text, start, end, punctuation }) => ({ text, start, end, punctuation });
    return { text: text.slice(start, end), start, end, status, trees, treeScores, fragments,
        unresolved: unresolved.map(surface), punctuation: punctuation.map(surface), limited };
}

export function analyzeSyntaxWords(text, words, grammar) {
    return Array.from(sentences(text, words, grammar), tokens => analyzeSentence(text, tokens, grammar));
}

export function analyzeSyntax(text, grammar) {
    const { entries } = legacyEntriesFromWords(analysisWordsFromText(text));
    return analyzeSyntaxWords(text, entries, grammar);
}
