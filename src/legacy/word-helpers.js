/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { legacyUtils as utils } from "./utils-module.js";
import { debug } from "../legacy-shim.js";
import { heb, ar, isHeb } from "./tables.js";

const hebConsonants = new utils.HashSet([
  heb.alef, heb.beth, heb.gimel, heb.daleth, heb.hey, heb.waw,
  heb.zayn, heb.heth, heb.teth, heb.yud, heb.kaf, heb.kaf_sofit,
  heb.lamed, heb.mem, heb.mem_sofit, heb.nun, heb.nun_sofit,
  heb.samekh, heb.ayn, heb.pey, heb.pey_sofit, heb.tsadi,
  heb.tsadi_sofit, heb.quf, heb.reysh, heb.shin, heb.tab
]);

const niqud = new utils.HashSet([
  heb.shva, heb.patah, heb.qamats, heb.kubuts, heb.hiriq,
  heb.hataf_qamats, heb.hataf_patah, heb.hataf_segol, heb.tzeyre,
  heb.segol, heb.holam, heb.dagesh, ar.shadda
]);

const vowelNiqud = new utils.HashSet([
  heb.shva, heb.patah, heb.qamats, heb.kubuts, heb.hiriq,
  heb.hataf_qamats, heb.hataf_patah, heb.hataf_segol, heb.tzeyre,
  heb.segol, heb.holam
]);

const hebWordPunctuation = new utils.HashSet([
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

function makeSofit(text, dontUseSofiyot) {
  if (text) {
    debug.write(text);
    let pointed = false, notHeb ;
    for (let index = text.length - 1; index >= 0; index -= 1) {
      const character = text.charAt(index);
      //if (!isHeb(character)) return text;
      if (!(notHeb||isHeb(character))) {
        notHeb = character;
      }
      if (hebConsonants[character]) {
        const tail = text.substr(index + 1);

        if (notHeb) {
          if (character === heb.mem && notHeb === ar.shadda) {
            return text.substring(0, index)
                + heb.mem_sofit
                + tail.replace(ar.shadda, heb.dagesh);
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
      if (!dontUseSofiyot) pointed = vowelNiqud[character];
    }
  }
  return text;
}

function anyVowel(text) {
  if (text) {
    for (let index = 0; index < text.length; index += 1) {
      if (vowelNiqud[text.charAt(index)]) return text.charAt(index);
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
    if (vowelNiqud[bFirst]) {
      const aPreLast = a.charAt(a.length - 2);
      if (!vowelNiqud[aPreLast] && b === shortA_accusative && aLast === heb.alef) {
        return concat(a.substr(0, a.length - 1), longA_accusative);
      }
      if (aLast === heb.geresh) {
        return a.slice(0, a.length - 1) + bFirst + aLast + b.slice(1);
      }
    }
  }
  return a + b;
}

export {
  concat,
  hebConsonants,
  hebWordPunctuation,
  makeSofit,
  niqud
};
