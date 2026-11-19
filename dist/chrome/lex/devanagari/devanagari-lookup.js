/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { splitSanskritWord } from "./sanskrit-sandhi.js";

const dictionaries = {
  hi: { file: "hindi.tsv", rows: null, loading: null },
  sa: { file: "sanskrit.tsv", rows: null, loading: null, headwords: null }
};

function lookupWord(input) {
  const tokens = input.match(/[\p{L}\p{M}\p{N}\u200C\u200D]+/gu);
  if (tokens?.length !== 1) {
    return "";
  }
  const word = tokens[0].replace(/[\u0951-\u0954\u1CD0-\u1CD2\u200C\u200D]/gu, "").normalize("NFC");
  return /^\p{L}/u.test(word) && /^\p{Script_Extensions=Devanagari}+$/u.test(word) &&
    !/\p{N}/u.test(word) ? word : "";
}

async function loadDictionary(dictionary) {
  try {
    const response = await fetch(new URL("lemma-data/" + dictionary.file, import.meta.url));
    if (response.ok) {
      dictionary.rows = (await response.text()).trimEnd().split(/\r?\n/);
    }
  } catch {
    // Exact lookups still work if a local lexicon is unavailable.
  }
}

function prepareDictionary(dictionary) {
  if (dictionary.rows) return;
  dictionary.loading ??= loadDictionary(dictionary).finally(() => {
    dictionary.loading = null;
  });
  return dictionary.loading;
}

export async function prepareDevanagariLookup(input) {
  if (lookupWord(input)) {
    await Promise.all(Object.values(dictionaries).map(prepareDictionary));
  }
}

function findLemmas(rows, word) {
  let low = 0;
  let high = (rows?.length ?? 0) - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const row = rows[mid];
    const separator = row.indexOf("\t");
    const form = row.slice(0, separator);
    if (form === word) {
      return row.slice(separator + 1).split("\t");
    }
    if (form < word) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return [];
}

export async function sanskritSandhiSuggestions(input) {
  const word = lookupWord(input);
  if (!word) return [];
  const dictionary = dictionaries.sa;
  await prepareDictionary(dictionary);
  if (!dictionary.rows) return [];
  return splitSanskritWord(word, component => {
    if (findLemmas(dictionary.rows, component).length) return true;
    if (!dictionary.headwords) {
      dictionary.headwords = new Set();
      for (const row of dictionary.rows) {
        const [, ...headwords] = row.split("\t");
        for (const headword of headwords) dictionary.headwords.add(headword);
      }
    }
    return dictionary.headwords.has(component);
  });
}

export function devanagariDictionaryQueries(input, order) {
  const word = lookupWord(input);
  if (!word) {
    return null;
  }

  let hindi = findLemmas(dictionaries.hi.rows, word);
  if (!hindi.length) {
    // Hindi perfective forms can be written with or without य, as in खाए/खाये.
    const alternate = word.replace(/(?<=.)[एई](?=[ँं]?$)/u, vowel => vowel === "ए" ? "ये" : "यी");
    if (alternate !== word) {
      hindi = findLemmas(dictionaries.hi.rows, alternate);
    }
  }
  const sanskrit = findLemmas(dictionaries.sa.rows, word);
  const hindiFirst = [...new Set([input, word, ...hindi, ...sanskrit])];
  const sanskritFirst = [...new Set([input, word, ...sanskrit, ...hindi])];
  let general = order === "hindi-first" ? hindiFirst : sanskritFirst;
  if (order === "longest-first") {
    const fallbacks = sanskritFirst.slice(1);
    fallbacks.sort((left, right) => Array.from(right).length - Array.from(left).length);
    general = [input, ...fallbacks];
  }
  return { general, hi: hindiFirst, sa: sanskritFirst };
}
