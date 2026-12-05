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
import { createHindiRomanizer } from './vendor/gomanize/hindi-engine.js';
import { brahmiToDevanagari } from '../lat/devanagari-input.js';

const FILES = [
  ['lexiconTsv', 'lexicon.tsv', '6fc9955ed159d1237ae28efec2ce762bca44dd50c964f307944fb8d8a27aa517'],
  ['romanNgramsTsv', 'roman_ngrams.tsv', '29d9e05cde8aa5cb44ce79810479cf7df8b86baafcf27fa95a8f8d10fe052d16'],
  ['schwaTreeJson', 'schwa_tree.json', 'd071eeb37f1abdb4461e5fb5379ca47d8e4120865a11c8cb6a3716396a1334ff']
];
let romanize = null, preparing = null;

export async function prepareHindiTransliteration(text, preferences = {}) {
  if (preferences.translitDevanagari === false || preferences.devanagariReading !== true ||
      (preferences.devanagariLanguage ?? 'hindi') !== 'hindi' ||
      !/[\u0904-\u0939\u0950\u0958-\u0961\u0972-\u097f]/u.test(brahmiToDevanagari(text))) return true;
  if (romanize) return true;
  if (!preparing) preparing = loadHindiData();
  try {
    romanize = await preparing;
    return true;
  } catch {
    preparing = null;
    return false;
  }
}

async function loadHindiData() {
  const entries = await Promise.all(FILES.map(async ([key, file, expected]) => {
    const response = await fetch(new URL('./vendor/gomanize/data/' + file, import.meta.url));
    if (!response.ok) throw new Error('Hindi data unavailable');
    const bytes = await response.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== expected) throw new Error('Hindi data checksum mismatch');
    return [key, new TextDecoder('utf-8', { fatal: true }).decode(bytes)];
  }));
  return createHindiRomanizer(Object.fromEntries(entries));
}

export function transliterateHindi(text, preferences = {}) {
  return romanize ? romanize(text, preferences.hindiJnaAsGg === true) : null;
}
