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

import { resourceCommand } from "../../resources.js";

const ALPHA = 0.5;
const UNATTESTED_FORM_PENALTY = Math.log(4);
const NEAR_BEST_LOG_RATIO = Math.log(0.9);
const MAX_RULE_SUGGESTIONS = 3;

let sandhiData;
let loadingData;
let installedCache;

async function loadSandhiData() {
  try {
    const response = await fetch(new URL("lemma-data/sanskrit-sandhi.json", import.meta.url));
    if (response.ok) {
      const result = JSON.parse(await response.text());
      if (result?.splits && result?.models) sandhiData = result;
    }
  } catch {
    // A failed local read can be retried on a subsequent lookup.
  }
  return sandhiData;
}

export async function prepareSandhiData() {
  try {
    const key = await resourceCommand("installedKey");
    if (!key) installedCache = undefined;
    else {
      if (installedCache?.key !== key) {
        const entry = { key, promise: resourceCommand("load") };
        installedCache = entry;
        entry.promise.catch(() => {
          if (installedCache === entry) installedCache = undefined;
        });
      }
      const installed = await installedCache.promise;
      if (installed?.splits && installed?.models) return installed;
    }
  } catch {
    // No installed dataset (or background unavailable): use bundled data.
  }
  if (sandhiData) return sandhiData;
  loadingData ??= loadSandhiData().finally(() => { loadingData = null; });
  return loadingData;
}

export function attestedSanskritSplit(splits, word, register) {
  const readings = splits[register][word] ?? splits[register === "vedic" ? "classical" : "vedic"][word];
  if (!readings) return null;
  // The builder stores the readings in descending order of attestation count.
  return readings[0][0] > (readings[1]?.[0] ?? 0) ? [readings[0].slice(1)] : [];
}

function analyses(profile, form, lemmasFor, normalize, final) {
  const spelling = normalize(form);
  const recorded = (profile.forms[form] ?? profile.forms[spelling] ?? [])
    .filter(([, tag]) => !final || !tag.endsWith(":Cpd"));
  const denominator = profile.tokens + ALPHA * (profile.lemmaCount + 1);
  function logFrequency(lemma) {
    const tags = profile.lemmas[lemma];
    const count = tags ? Object.values(tags).reduce((sum, value) => sum + value, 0) : 0;
    return Math.log((count + ALPHA) / denominator);
  }
  if (recorded.length) {
    const count = recorded.reduce((sum, reading) => sum + reading[2], 0);
    return recorded.map(([lemma, tag, frequency]) =>
      [lemma, tag, logFrequency(lemma) + Math.log((frequency + ALPHA) / (count + ALPHA * recorded.length))]);
  }

  const alternatives = [];
  for (const lemma of lemmasFor(spelling)) {
    const tags = Object.entries(profile.lemmas[lemma] ?? {})
      .filter(([tag]) => !final || !tag.endsWith(":Cpd"));
    const count = tags.reduce((sum, [, frequency]) => sum + frequency, 0);
    for (const [tag, frequency] of tags) {
      alternatives.push([lemma, tag, logFrequency(lemma) + Math.log(frequency / count) - UNATTESTED_FORM_PENALTY]);
    }
  }
  return alternatives.length ? alternatives : [["", "X", logFrequency("") - UNATTESTED_FORM_PENALTY]];
}

function scoreWords(profile, words, lemmasFor, normalize) {
  function transition(from, to) {
    const row = profile.transitions[from];
    return Math.log(((row?.counts[to] ?? 0) + ALPHA) / ((row?.total ?? 0) + ALPHA * profile.tagCount));
  }
  let paths = [{ lemma: "", tag: "<s>", score: 0 }];
  for (const [index, word] of words.entries()) {
    paths = analyses(profile, word, lemmasFor, normalize, index === words.length - 1)
      .map(([lemma, tag, emission]) => ({
        lemma, tag,
        score: emission + Math.max(...paths.map(previous =>
          previous.score + transition(previous.tag, tag) +
          Math.log1p(profile.pairs[previous.lemma]?.[lemma] ?? 0)
        ))
      }));
  }
  return Math.max(...paths.map(({ tag, score }) => score + transition(tag, "</s>")));
}

export function scoreSanskritSplits(profile, word, candidates, lemmasFor, normalize = value => value) {
  return {
    whole: scoreWords(profile, [word], lemmasFor, normalize),
    candidates: candidates.map(candidate => ({
      words: candidate.words,
      changes: candidate.changes,
      score: scoreWords(profile, candidate.words, lemmasFor, normalize)
    }))
  };
}

function splitWeight(candidate, { componentPrior, boundaryWeight }) {
  return candidate.score + componentPrior * (candidate.words.length - 1) +
    boundaryWeight * candidate.changes;
}

export function bestSanskritSplit(scores, calibration) {
  let best = null;
  let competitor = scores.whole;
  for (const candidate of scores.candidates) {
    const weight = splitWeight(candidate, calibration);
    if (!best || weight > best.weight) {
      if (best) competitor = Math.max(competitor, best.weight);
      best = { words: candidate.words, weight };
    } else {
      competitor = Math.max(competitor, weight);
    }
  }
  return best && { ...best, lead: best.weight - competitor };
}

export function chooseSanskritSplit(scores, calibration) {
  if (!calibration) return [];
  const minimum = Math.max(calibration.minimum, scores.whole + calibration.margin);
  const ranked = scores.candidates.map(candidate => ({
    words: candidate.words,
    weight: splitWeight(candidate, calibration)
  })).filter(candidate => candidate.weight >= minimum)
    .sort((a, b) => b.weight - a.weight);
  if (!ranked.length) return [];
  const nearBest = ranked[0].weight + NEAR_BEST_LOG_RATIO;
  return ranked.slice(0, MAX_RULE_SUGGESTIONS)
    .filter(candidate => candidate.weight >= nearBest)
    .map(candidate => candidate.words);
}
