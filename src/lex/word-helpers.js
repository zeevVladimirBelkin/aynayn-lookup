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
import { debug } from "../legacy-shim.js";
import { heb, ar, isHeb } from "../legacy/tables.js";

const hebConsonants = new Set([
  heb.alef, heb.beth, heb.gimel, heb.daleth, heb.hey, heb.waw,
  heb.zayn, heb.heth, heb.teth, heb.yud, heb.kaf, heb.kaf_sofit,
  heb.lamed, heb.mem, heb.mem_sofit, heb.nun, heb.nun_sofit,
  heb.samekh, heb.ayn, heb.pey, heb.pey_sofit, heb.tsadi,
  heb.tsadi_sofit, heb.quf, heb.reysh, heb.shin, heb.tab
]);

const niqud = new Set([
  heb.shva, heb.patah, heb.qamats, heb.kubuts, heb.hiriq,
  heb.hataf_qamats, heb.hataf_patah, heb.hataf_segol, heb.tzeyre,
  heb.segol, heb.holam, heb.dagesh, ar.shadda
]);

const vowelNiqud = new Set([
  heb.shva, heb.patah, heb.qamats, heb.kubuts, heb.hiriq,
  heb.hataf_qamats, heb.hataf_patah, heb.hataf_segol, heb.tzeyre,
  heb.segol, heb.holam
]);

const hebWordPunctuation = new Set([
  heb.geresh, heb.gershayim
]);

function _makeSofit(c) {
  switch (c) {
    case heb.mem: return heb.mem_sofit;
    case heb.nun: return heb.nun_sofit;
    case heb.pey: return heb.pey_sofit;
    case heb.tsadi: return heb.tsadi_sofit;
    case heb.kaf: return heb.kaf_sofit;
    default: return c;
  }
}

function _makeSofitMenuqad(c) {
  switch (c) {
    case heb.mem: return heb.mem_sofit;
    case heb.pey: return heb.pey_sofit;
    case heb.kaf: return heb.kaf_sofit;
    default: return c;
  }
}

function makeSofit(text, dontUseSofiyot, readingAnnotations = false) {
  if (readingAnnotations) {
    const characters = Array.from(text), audible = [], positions = [];
    let silentDepth = 0;
    characters.forEach((character, index) => {
      if (character === '[') { silentDepth++; return; }
      if (character === ']') { silentDepth = Math.max(0, silentDepth - 1); return; }
      if (silentDepth || character === '{' || character === '}') return;
      audible.push(character); positions.push(index);
    });
    const spelling = Array.from(makeSofit(audible.join(''), dontUseSofiyot));
    spelling.forEach((character, index) => { characters[positions[index]] = character; });
    return characters.join('');
  }
  if (text) {
    debug.write(text);
    let pointed = false, notHeb ;
    for (let index = text.length - 1; index >= 0; index -= 1) {
      const character = text.charAt(index);
      //if (!isHeb(character)) return text;
      if (!(notHeb||isHeb(character))) {
        notHeb = character;
      }
      if (hebConsonants.has(character)) {
        const tail = text.substr(index + 1);

        if (notHeb) {
          if (false && (character === heb.mem && notHeb === ar.shadda)) {
            return text.substring(0, index) +
                heb.mem_sofit + tail + heb.dagesh;
          } else {
            return text;
          }
        }

        debug.write(
          "makeSofit " + pointed + " " + character +
          " tl:" + tail.length + " txl:" + text.length
        );
        return text.substring(0, index) +
          (pointed ? _makeSofitMenuqad : _makeSofit)(character) + tail;
      }
      if (!dontUseSofiyot) pointed = vowelNiqud.has(character);
    }
  }
  return text;
}

function anyVowel(text) {
  if (text) {
    for (let index = 0; index < text.length; index += 1) {
      if (vowelNiqud.has(text.charAt(index))) return text.charAt(index);
    }
  }
  return false;
}

const longA_accusative = heb.qamats + heb.nun_sofit;
const shortA_accusative = heb.patah + heb.nun_sofit;

function concat(a, b) {
  if (a.length > 1 && b) {
    const aLast = a.charAt(a.length - 1);
    const bFirst = b.charAt(0);
    if (vowelNiqud.has(bFirst)) {
      const aPreLast = a.charAt(a.length - 2);
      if (!vowelNiqud.has(aPreLast) && b === shortA_accusative && aLast === heb.alef) {
        return concat(a.substr(0, a.length - 1), longA_accusative);
      }
      if (aLast === heb.geresh) {
        return a.slice(0, a.length - 1) + bFirst + aLast + b.slice(1);
      }
    }
  }
  return a + b;
}

// Filter completed Hebrew spelling, after hamza/hataf substitutions. Keep
// combining marks with their letter; annotations do not participate in adjacency.
// Preserved positions identify consonant-doubling shvas and source sukun before hamza.
function restrictShvaToAlef(text, preservedShvas = new Set(), readingAnnotations = false, recoveredModifiers) {
  const characters = Array.from(text), letters = [], removed = new Set();
  const reducedVowels = new Set([heb.hataf_patah, heb.hataf_segol, heb.hataf_qamats]);
  let current = null, annotationDepth = 0;
  function startLetter(character) {
    const letter = { character, shvas: [], hataf: false, next: null };
    if (current) current.next = letter;
    letters.push(letter);
    current = letter;
  }
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    if (character === '[') { annotationDepth++; continue; }
    if (character === ']') { annotationDepth = Math.max(0, annotationDepth - 1); continue; }
    if (annotationDepth) continue;
    // Unlike silent [], the letters in {} are pronounced. Only their delimiters
    // are transparent, and only when the reading profile generated them.
    if (readingAnnotations && (character === '{' || character === '}')) continue;
    if (hebConsonants.has(character)) {
      startLetter(character);
    } else if (character === heb.shva) {
      if (!current) startLetter(null);
      current.shvas.push(index);
    } else if (reducedVowels.has(character)) {
      if (current) current.hataf = true;
    } else if (!hebWordPunctuation.has(character) && !/^\p{M}$/u.test(character)) {
      current = null;
    }
  }
  for (const letter of letters) {
    // Keeping alef's own shva also preserves the custom shva+hiriq vowel.
    if ([heb.alef, heb.waw, heb.yud].indexOf(letter.character)>=0) continue;
    const next = letter.next;
    if (next?.character === heb.alef && !next.hataf && !next.shvas.length) continue;
    for (const position of letter.shvas) {
      if (!preservedShvas.has(position)) removed.add(position);
    }
  }
  if (!recoveredModifiers?.length) return characters.filter((character, index) => !removed.has(index)).join('');
  const positions = new Set(recoveredModifiers.splice(0));
  let offset = 0, kept = 0;
  return characters.filter((character, index) => {
    const keep = !removed.has(index);
    if (keep) {
      if (positions.has(offset)) recoveredModifiers.push(kept);
      kept += character.length;
    }
    offset += character.length;
    return keep;
  }).join('');
}

export {
  concat,
  hebConsonants,
  hebWordPunctuation,
  makeSofit,
  restrictShvaToAlef,
  niqud
};
