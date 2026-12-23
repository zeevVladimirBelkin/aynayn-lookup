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
import { AynAyn } from "../common-module.js";
import { preprocessInputText } from "../input-preprocessor.js";
import { legacyUtils as utils } from "../legacy/utils-module.js";
import {
    heb, ar, syr, et, patchHebTransTab, heb2lat_tab, isHeb,
    isGeneralPunctuation, isApostrophe, isCombiningDiacriticalMark,
    allHejazi, anyTransliterable, isWordLetter, hebLetters,
    transTable, isGeezDigit, anyHejazi, arabPrepositions
} from "../legacy/tables.js";
import { expandLigatures, parseWord } from "./parsed-word.js";
import { hebConsonants, niqud, hebWordPunctuation } from "./word-helpers.js";
import { transliterateWord2 } from "./transliterate-word.js";
import { buildFinalYudEvidence, buildMissingVowelEvidence } from "./recovery.js";
import { prepareWordReading, sourceVocalization } from "./word-reading.js";
import { convertGeezNumber, convertGeezNumerals } from "./geez-numerals.js";
import { findTashkeelReadings } from "./tashkeel/restore.js";
import { activeTashkeelMode } from "./tashkeel/modes.js";
import { findUnconditionalReadings } from "./tashkeel/inference/filter.js";
import { filterProsodyReadings } from "./tashkeel/prosody/filter.js";

const { charcode, decodeUnicode, sheepsAndGoats } = utils;

const heb2syr_tab = (
    (function() {
        var tab={};
        for (var cc in transTable) if ((cc>=0x700)&&(cc<=0x74F)) {
            var t=transTable[cc];
            if (t&&!t.opt&&t.h) {
                var h=t.h.charAt(0);
                if (hebLetters.has(h)&&!tab[h]) {
                    tab[h]=String.fromCharCode(cc);
                    //              alert(h+' '+tab[h]);
                }
            }
        }
        return patchHebTransTab(tab);
    })()
);

const heb2phoe_tab = (
    (function() {
        var tab={};
        for (var cc in transTable) if ((cc>=0x10900)&&(cc<=0x1091F)) {
            var t=transTable[cc];
            if (t&&!t.opt&&t.h) {
                var h=t.h.charAt(0);
                if (hebLetters.has(h)&&!tab[h]) {
                    tab[h]=String.fromCodePoint(cc);
                }
            }
        }
        return patchHebTransTab(tab);
    })()
);

function heb2syr(text,nsof) {
    var r='',tl=text.length-1;
    if (text) for (var i=0;i<=tl;i++) {
        var c=text.charAt(i),sr=heb2syr_tab[c];
        if (niqud.has(c)) continue;
        var sof=!nsof;
        if (sr) {
            //alert(c+' '+sr)
            c=(sof&&(i==tl))?syr.makeSofit(sr):sr;
        }
        r+=c;
    }
    return r;
}

function heb2phoe(text) {
    var r='',tl=text.length-1;
    if (text) for (var i=0;i<=tl;i++) {
        var c=text.charAt(i),sr=heb2phoe_tab[c];
        if (sr) c=sr;
        r+=c;
    }
    return r;
}

function heb2phoe_dup(hws) {
    var ws=[];
    for (var i=0;i<hws.length;i++) {
        var s=hws[i],cvt=heb2phoe(s);
        ws.push(cvt);
    }
    return ws;
}

function heb2syr_dup(hws) {
    var ws=[];
    for (var i=0;i<hws.length;i++) {
        var s=hws[i],cvt=heb2syr(s);
        ws.push(cvt);
        if (cvt.charAt(cvt.length-1)==syr.samekh_sofit) {
            var ss=cvt.slice(0,-1)+syr.samekh;
            // alert(ss);
            ws.push(ss);
        }

    }
    return ws;
}

function heb2lat(text) {
    var r='';
    if (text) for (var i=0;i<text.length;i++) {
        var c=text.charAt(i);
        if (!hebConsonants.has(c)) continue;
        var lat=heb2lat_tab[c];
        if (lat) c=lat;
        r+=c;
    }
    return r;
}

function getAttribute(c,attr) {
    if (c) {
        if (attr.push) { // array
            var r=[];
            for (var i=0;i<attr.length;i++) {
                var v=getAttribute(c,attr[i]);
                if (v) r.push(v);
            }
            return r.length?r:false;
        }
        if ((typeof c)=='string') c=charcode(c);
        var t=transTable[c];
        if (t) return t[attr];
    }
    return false;
}

function firstArabicWord(text) {
    var r=false;
    if (text) {
        sheepsAndGoats(
            text,
            function(s) { // sheep
                if (!r&&allHejazi(s)) r=s;
            },
            function(s) { // goats
            },
            function(c,cc) {
                if (isHeb(cc)) return true;
                var t=transTable[cc];
                return t&&!t.nol;
            },
            function(c,cc) { //skip
                return signsToSkip(c);
            }
        );
    }
    return r;
}

function firstWord(text) {
    var r=false;
    if (text) {
        sheepsAndGoats(
            text,
            function(s) { // sheep
                if (!r) r=s;
            },
            function(s) { // goats
            },
            function(c,cc) {
                if (isHeb(cc)) return true;
                var t=transTable[cc];
                return t&&!t.nol;
            },
            function(c,cc) { //skip
                return signsToSkip(c);
            }
        );
    }
    return r;
}

const hebFilterable = new Set([...hebConsonants, ...hebWordPunctuation]);

function filterOutOpts(s) {
    var r='';
    for (var i=0;i<s.length;i++) {
        var c=s.charAt(i),cc=s.charCodeAt(i),t=transTable[cc];
        if (t) {
            if (t.opt) continue;
            if (t.alif_wasla) c=ar.alif;
        }
        if (isHeb(c)&&!hebFilterable.has(c)) continue;
        r+=c;
    }
    return r;
}


function signsToSkip(cc) {// U+06D6 to U+06ED encode Qur'anic annotation signs
    if (cc=='’') return false;
    cc=charcode(cc);
    if ((isCombiningDiacriticalMark(cc)||isGeneralPunctuation(cc))&&!transTable[cc]) return true;
    return (cc>=0x6d6&&cc<=0x6ed)&&!/* start Ayah, Rub el Hizb */ (cc==0x6dd||cc==0x6de||cc==0x6e1||cc==0x6df);
}



const _arabPrepositions = [
    ...arabPrepositions,
    ...arabPrepositions.map((v,i)=>filterOutOpts(v))
];


function isArabPreposition(word) {
    return utils.containsAnyString(word,_arabPrepositions);
}



function sheepsAndGoatsNG(
    text,handleSheep,handleGoat,isASheep,shouldSkip
) {
    var segments=AynAyn.segmentText(text, function(input) {
        const fallback=[];
        sheepsAndGoats(input,
            s => fallback.push({ text:s, isword:true }),
            s => fallback.push({ text:s, isword:false }),
            isASheep,shouldSkip);
        return fallback;
    });
    if (segments===null) {
        return sheepsAndGoats(
            text,handleSheep,handleGoat,isASheep,shouldSkip
        );
    }
    for (var i=0;i<segments.length;i++) {
        if (segments[i].isword) handleSheep(segments[i].text);
        else handleGoat(segments[i].text);
    }
}


function segmentSourceParts(sourceText, withTransliteration = false) {
    const parts = [];
    sheepsAndGoatsNG(
        sourceText,
        function(s) { // sheep
            parts.push(
                {
                    isword:true,
                    src:s
                }
            );
        },
        function(s) { // goats
            parts.push(
                {
                    isword:false,
                    src:s,
                    ...(withTransliteration ? { trans: transliterate_none_word(s) } : {})
                }
            );
        },
        function(c) {
            if (isHeb(c)||isWordLetter(c)) return true;
            var t=transTable[charcode(c)];
            return t&&!t.nol;
        },
        function(c) { //skip
            return signsToSkip(c);
        }
    );
    // concatenate -- handle Hebrew abbreviations
    var concatenated=[];
    var a=[];
    let next = 0;
    do {
        while (next < parts.length && a.length < 3) a.push(parts[next++]);
        if ((a.length==3)&&a[0].isword&&a[2].isword&&!a[1].isword) {
            var apo=isApostrophe(a[1].src.charAt(0));
            if (a[1].src=='"') {
                for (var i=0;i<a[1].src.length;i++) if (a[1].src.charAt(i)!="'") {
                    apo=false; break;
                }
            }
            if ((a[1].src=='"')||(a[1].src==heb.gershayim)||apo) {
                a[0].src+=a[1].src+a[2].src;
                concatenated.push(a[0]);
                a=[];
            }
        }
        while (a.length>2) concatenated.push(a.shift());
    } while (next < parts.length);
    while (a.length) concatenated.push(a.shift());
    return concatenated;
}

function prepareTextParts(text, options, wordContext, wordRenderer) {
    options=options||{};
    const contextualWord = typeof wordContext?.text === 'string' && Number.isInteger(wordContext.partIndex) && wordContext.partIndex >= 0;
    const sourceText = preprocessInputText(contextualWord ? wordContext.text : text);
    var rv={textParts:segmentSourceParts(sourceText, Boolean(wordRenderer)),nwords:0};
    var prevWord = false;
    let selectedPartIndex = null;
    if (contextualWord) {
        const selected = rv.textParts[wordContext.partIndex];
        if (!selected?.isword || AynAyn.normalizeText(selected.src) !== AynAyn.normalizeText(text)) {
            return prepareTextParts(text, options, undefined, wordRenderer);
        }
        selectedPartIndex = wordContext.partIndex;
        rv.wordContext = { text: sourceText, partIndex: selectedPartIndex };
    }
    const finalYudEvidence = /[ىیﻯﻰ]/u.test(sourceText)
        ? buildFinalYudEvidence(rv.textParts.filter(part => part.isword).map(part => part.src))
        : undefined;
    const missingVowelEvidence = buildMissingVowelEvidence(rv.textParts, options);
    const restoreSourceHarakat = options.restoreArabicSourceHarakat === true;
    const unconditional = activeTashkeelMode(options) === "unconditional";
    let tashkeelReadings = null;
    if (unconditional) {
        // Use exactly the same source-only first stage as Balanced, with
        // the full passage even for a contextual single-word lookup.
        tashkeelReadings = /[\p{Script=Arabic}]/u.test(sourceText)
            ? findUnconditionalReadings(recoverSourceParts(contextualWord ? wordContext.text : text,
                { ...options, restoreArabicSourceHarakat: false })) : new Map();
    } else if (restoreSourceHarakat) {
        tashkeelReadings = options.tashkeelReadings ?? findTashkeelReadings(rv.textParts);
    }
    let prosodySuppressed;
    if (restoreSourceHarakat && !unconditional && options.arabicProsodyFilter === true) {
        const originalReadings = tashkeelReadings;
        tashkeelReadings = filterProsodyReadings(rv.textParts, originalReadings);
        if (originalReadings !== tashkeelReadings) {
            prosodySuppressed = new Set([...originalReadings].filter(([index, reading]) =>
                tashkeelReadings.get(index) !== reading).map(([index]) => index));
        }
    }
    const syntaxReadings = !restoreSourceHarakat && (options.useSyntaxEndings ?? Boolean(wordRenderer)) &&
        /[ء-غف-يٱ]/u.test(sourceText)
        ? findTashkeelReadings(rv.textParts, { useStatistics: false }) : null;
    ///////////////////////
    for (let i=0;i<rv.textParts.length;i++) {
        const part = rv.textParts[i];
        if (!part.isword) {
            if (!isOnlySpaces(part.src)) {
                prevWord = false;
            }
            continue;
        }
        rv.nwords++;
        if (anyTransliterable(part.src)) {
            const s = wordRenderer ? convertGeezNumerals(part.src) : part.src;
            const arabic = anyHejazi(s);
            if (selectedPartIndex !== null && i !== selectedPartIndex) {
                prevWord = { ar: arabic, src: s, isArabPreposition: isArabPreposition(s) };
                continue;
            }
            const context = { text: sourceText, textParts: rv.textParts, partIndex: i,
                prevWord, finalYudEvidence, missingVowelEvidence, tashkeelReading: tashkeelReadings?.get(i),
                certainSyntaxReading: syntaxReadings?.get(i), prosodySuppressed: prosodySuppressed?.has(i),
                standaloneWord: selectedPartIndex !== null && wordContext?.standaloneWord !== false };

            if (arabic) {
                // Source pointing is available even when no transliteration is requested.
                context.wordReading = prepareWordReading(part.src, options, context);
                if (context.certainSyntaxReading) part.hasSyntaxRecovery = true;
                const vocalized = sourceVocalization(context.wordReading);
                if (vocalized) part.sourceVocalization = vocalized;
                const phonetics = options.palestinianPhonetics?.get(i);
                // The prediction belongs to precisely this MSA candidate, not
                // merely a similarly spelled word from an earlier lookup.
                if (phonetics?.source === part.src &&
                    phonetics.pointed === (vocalized?.text ?? part.src).normalize("NFC")) {
                    context.palestinianPhonetics = phonetics.prediction;
                }
            }
            if (wordRenderer) {
                const recoveredModifiers = [];
                context.onRecoveredModifier = index => recoveredModifiers.push(index);
                part.trans = wordRenderer(s, options, context);
                if (recoveredModifiers.length) part.recoveredModifiers = recoveredModifiers;
            }

            prevWord = {
                ar: arabic,
                src: s,
                trans: part.trans,
                isArabPreposition: isArabPreposition(s)
            }
        } else {
            if (!isOnlySpaces(part.src)) {
                prevWord = false;
            }
            if (wordRenderer) part.trans = convertGeezNumerals(part.src);
        }
        if (i === selectedPartIndex) break;
    }
    ///////////////////////
    if (selectedPartIndex !== null) {
        rv.textParts = [rv.textParts[selectedPartIndex]];
        rv.nwords = 1;
    }
    return rv;
}

function recoverSourceParts(text, options, wordContext) {
    return prepareTextParts(text, options, wordContext, null).textParts;
}

function transliterate2(text,options,wordContext=undefined,wordRenderer=transliterateWord2) {
    return prepareTextParts(text, options, wordContext, wordRenderer);
}

function transliterate(text,options,wordContext=undefined) {
    return transliterate2(text,options,wordContext).textParts.map(function(part) {
        return part.trans;
    }).join('');
}

function converGeezNumber(s) {
    return convertGeezNumber(s) ?? s;
}

function isOnlySpaces(str) {
    return str.trim().length === 0;
}

function transliterate_none_word(text) {
    var res='';
    sheepsAndGoats(
        text,
        function(s) { // sheep
            res+=converGeezNumber(s);
        },
        function(s) { // goats
            var utx=decodeUnicode(s);
            for (var i=0;i<utx.length;i++) {
                var cc=utx[i],t=transTable[cc];
                res+=t?t.h:String.fromCodePoint(cc);
            }
        },
        isGeezDigit
    );
    return res;
}


export {
    expandLigatures, filterOutOpts, firstArabicWord, getAttribute,
    heb2lat, heb2phoe, heb2phoe_dup, heb2syr, heb2syr_dup,
    parseWord, recoverSourceParts, segmentSourceParts, transliterate, transliterate2, transliterateWord2, isArabPreposition
};
