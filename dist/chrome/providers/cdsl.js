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
import { buildProbeFailure, buildProbeSuccess, fetchWithTimeout } from "./provider-network.js";
import { containsCdslPhrase, findCdslPhraseEntry, parseCdslRecord, renderCdslArticle } from "./cdsl-article.js";

const CDSL_API = "https://www.sanskrit-lexicon.uni-koeln.de/scans/awork/apidev/";
const CSALT_API = "https://api.c-salt.uni-koeln.de/dicts/";
const LOOKUP_TIMEOUT_MS = 20000;
const DEVANAGARI_WORD = /^(?=\p{L})(?!.*\p{N})[\p{Script_Extensions=Devanagari}\u200C\u200D]+$/u;
const DICTIONARIES = [
  { code: "mw", id: "cdslMw", label: "Monier-Williams (MW)", edition: "Monier-Williams Sanskrit–English Dictionary, 1899", phrase: true },
  { code: "ap90", id: "cdslAp90", label: "Apte (AP90)", edition: "Apte Practical Sanskrit–English Dictionary, 1890", phrase: true },
  { code: "skd", id: "cdslSkd", label: "Śabdakalpadruma (SKD)", edition: "Śabdakalpadruma, Rādhākānta Deva" },
  { code: "vcp", id: "cdslVcp", label: "Vācaspatyam (VCP)", edition: "Vācaspatyam, Tārānātha Tarkavācaspati" },
  { code: "bhs", id: "cdslBhs", label: "Buddhist Hybrid Sanskrit (BHS)", edition: "Buddhist Hybrid Sanskrit Dictionary, Franklin Edgerton, 1953", phrase: true },
  { code: "pgn", id: "cdslPgn", label: "Gupta inscription names (PGN)", edition: "Personal and Geographical Names in the Gupta Inscriptions, 1978" }
];

export const CDSL_DICTIONARY_OPTIONS = DICTIONARIES.map(({ id, label }) => ({ id, label }));

function cdslUrl(action, params) {
  const url = new URL(action, CDSL_API);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  return url.href;
}

export function buildLinks(model, preferences) {
  if (!preferences.cdsl || model.wordCount < 1 || model.wordCount > 3) return [];
  const phrase = model.wordCount > 1;
  // Remove only punctuation around a selected phrase. Keep the words in order.
  const text = model.input.replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, "");
  const words = text.split(/\s+/u);
  const queries = phrase
    ? (words.length === model.wordCount && words.every(word => DEVANAGARI_WORD.test(word)) ? [text] : [])
    : model.devanagariDictionaryQueries?.sa || [];
  if (!queries.length) return [];

  const aliases = new Map();
  return DICTIONARIES.filter(dictionary => preferences[dictionary.id]).map(dictionary => ({
    title: "CDSL: " + dictionary.label,
    note: model.input,
    dictionaryOnly: true,
    url: cdslUrl("listview.php", { dict: dictionary.code, key: queries[0], input: "deva", output: "deva" }),
    probe: { type: "cdsl", dict: dictionary.code, queries, aliases, phrase }
  }));
}

async function requestJson(url, signal, allowNotFound = false) {
  const response = await fetch(url, { credentials: "omit", redirect: "error", signal });
  if (!response.ok && !(allowNotFound && response.status === 404)) {
    throw new Error("Unexpected CDSL response " + response.status);
  }
  return response.json();
}

async function nativeEntry(dict, key, input, signal, number, output = "deva") {
  const params = { dict, key, input, output };
  if (number) params.lnum = number;
  const data = await requestJson(cdslUrl("getword_xml.php", params), signal, true);
  if (
    data?.dict !== dict || typeof data.key !== "string" || !data.key.trim() ||
    !Array.isArray(data.xml) || ![200, 404].includes(data.status) ||
    (data.status === 200) !== Boolean(data.xml.length) ||
    !data.xml.every(record => typeof record === "string")
  ) throw new Error("Unexpected CDSL entry");
  return data;
}

async function nativeRecords(data, signal) {
  const records = [];
  for (const source of data.xml) {
    const entry = parseCdslRecord(source, "deva");
    if (entry) {
      records.push(entry);
      continue;
    }
    // Server-side transliteration can corrupt individual XML elements.
    const number = /<L>(\d+(?:\.\d+)?)<\/L>/.exec(source)?.[1];
    if (!number) continue;
    try {
      const raw = await nativeEntry(data.dict, data.key, "slp1", signal, number, "slp1");
      for (const fragment of raw.xml) {
        const recovered = parseCdslRecord(fragment, "slp1");
        if (recovered?.number === number) records.push(recovered);
      }
    } catch {
      // A failed recovery does not discard the other records for this key.
    }
  }
  if (!records.length) throw new Error("No readable CDSL records");
  return records;
}

async function alternateKeys(query, dict, aliases) {
  if (!aliases.has(query)) {
    const url = cdslUrl("dalglob.php", { dbglob: "keydoc_glob1", key: query, input: "deva" });
    aliases.set(query, fetchWithTimeout(url, "json").catch(() => null));
  }
  const data = await aliases.get(query);
  if (data?.status !== 200 || !Array.isArray(data.dicts)) return [];
  const keys = data.dicts.find(item => item?.dict === dict)?.dockeys;
  return Array.isArray(keys) ? keys.filter(key => typeof key === "string" && key.trim()) : [];
}

function resolvedArticle(service, dictionary, key, records, query, phrase) {
  const params = { dict: dictionary.code, key, input: "slp1", output: "deva" };
  if (records.length === 1) params.lnum = records[0].number;
  const articleUrl = cdslUrl("listview.php", params);
  const page = (records[0].page || "").split(",")[0].replace(/^Page\s*/i, "").trim();
  const cdslScanUrl = dictionary.code === "mw" && /^\d{1,4}$/.test(page) && Number(page) > 0
    ? cdslUrl("servepdf.php", { dict: dictionary.code, page })
    : "";
  return {
    ...buildProbeSuccess(service, articleUrl, query, "found", articleUrl),
    cdslScanUrl,
    cdslArticleHtml: renderCdslArticle(dictionary, records, query, phrase)
  };
}

async function phraseArticle(service, dictionary, phrase, signal) {
  const url = new URL(dictionary.code + "/restful/entries", CSALT_API);
  url.searchParams.set("field", "xml");
  url.searchParams.set("query", phrase.slp1);
  url.searchParams.set("query_type", "match_phrase");
  url.searchParams.set("size", "5");
  const data = await requestJson(url.href, signal);
  if (!Array.isArray(data?.data?.entries)) throw new Error("Unexpected C-SALT response");
  const cache = new Map();
  for (const entry of data.data.entries) {
    const found = findCdslPhraseEntry(entry?.xml, phrase.slp1);
    if (!found) continue;
    if (!cache.has(found.key)) {
      const native = await nativeEntry(dictionary.code, found.key, "slp1", signal);
      cache.set(found.key, native.status === 200 ? { key: native.key, records: await nativeRecords(native, signal) } : null);
    }
    const native = cache.get(found.key);
    if (!native) continue;
    const matching = native.records.filter(record =>
      containsCdslPhrase(record.text, record.output === "slp1" ? phrase.slp1 : phrase.deva)
    );
    const record = matching.find(item => item.number === found.number) || matching[0];
    if (record) return resolvedArticle(service, dictionary, native.key, [record], phrase.deva, phrase);
  }
  return null;
}

export async function resolveService(service) {
  const { queries, dict, aliases, phrase } = service.probe;
  const dictionary = DICTIONARIES.find(item => item.code === dict);
  if (!dictionary) return buildProbeFailure("probe_failed");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  let hadMiss = false;
  try {
    for (const query of queries) {
      if (controller.signal.aborted) break;
      try {
        const data = await nativeEntry(dict, query, "deva", controller.signal);
        const phraseQuery = phrase ? { deva: query, slp1: data.key } : null;
        if (data.status === 200) {
          return resolvedArticle(service, dictionary, data.key, await nativeRecords(data, controller.signal), query, phraseQuery);
        }
        if (phrase) {
          if (dictionary.phrase && data.key.trim().split(/\s+/u).length === query.trim().split(/\s+/u).length) {
            const result = await phraseArticle(service, dictionary, phraseQuery, controller.signal);
            if (result) return result;
          }
        } else {
          const keys = new Set(await alternateKeys(query, dict, aliases));
          keys.delete(data.key);
          for (const key of keys) {
            const alternate = await nativeEntry(dict, key, "slp1", controller.signal);
            if (alternate.status === 200) {
              const records = await nativeRecords(alternate, controller.signal);
              return resolvedArticle(service, dictionary, alternate.key, records, query, null);
            }
          }
        }
        hadMiss = true;
      } catch {
        // Another candidate may still resolve before the lookup deadline.
      }
    }
    return buildProbeFailure(hadMiss ? "not_found" : "probe_failed");
  } finally {
    clearTimeout(deadline);
  }
}
