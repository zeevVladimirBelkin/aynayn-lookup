/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

const ALPHA = 0.5;
const UNATTESTED_FORM_PENALTY = Math.log(4);
const NEAR_BEST_LOG_RATIO = Math.log(0.9);
const MAX_RULE_SUGGESTIONS = 3;

let sandhiData;
let loadingData;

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

export function prepareSandhiData() {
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
