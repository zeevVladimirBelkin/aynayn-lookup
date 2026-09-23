/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "../common-module.js";
import { legacyUtils as utils } from "./utils-module.js";
import { debug } from "../legacy-shim.js";
import {
    heb, ar, syr, et, patchHebTransTab, heb2lat_tab, isHeb,
    isGeneralPunctuation, isApostrophe, isCombiningDiacriticalMark,
    isSyr, allHejazi, anyTransliterable, isWordLetter, hebLetters,
    transTable, isGeezDigit, anyHejazi, arabPrepositions
} from "./tables.js";
import { expandLigatures, parseWord } from "../parsed-word.js";
import {hebConsonants, niqud, hebWordPunctuation, makeSofit, concat} from "./word-helpers.js";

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
        if (niqud.has(c)) continue;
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

let wordsWhereFirstWaWIsSilent =
 [
    "أُولَٰئِكَ",
    "أُولاءِ",
    "أُولُو",
    "أُولِي",
    "أُولَات",
//    "عَمْرٌو"
//    this is special case
 ].map((v,i)=>filterOutOpts(v))
;

console.log("!!!! "+filterOutOpts("عَمْرٍو"));
let AMR = filterOutOpts("عَمْرٍو");

const DEFAULT_TRANSLITERATION_OPTIONS = Object.freeze({
    replaceShadda: AynAyn.DEFAULT_PREFERENCES.replaceShadda,
    suppressComments: false,
    dontUseSofiyot: AynAyn.DEFAULT_PREFERENCES.dontUseSofiyot,
    useHatafPatah4AlifHamzaAbove:
    AynAyn.DEFAULT_PREFERENCES.useHatafPatah4AlifHamzaAbove,
    use4AlifHamzaBelow:
    AynAyn.DEFAULT_PREFERENCES.use4AlifHamzaBelow
});


// Resolve context from parsed letters and modifiers; serialize only after rendering.
function transliterateWord2(text, options, context = undefined) {
    options=Object.assign({},DEFAULT_TRANSLITERATION_OPTIONS,options||{});
    const {
        replaceShadda, suppressComments, dontUseSofiyot,
        useHatafPatah4AlifHamzaAbove, use4AlifHamzaBelow
    } = options;
    const word = typeof text === 'string' ? text : text ? String.fromCodePoint(...text) : '';
    const parsedWord = parseWord(word);
    const characters = Array.from(parsedWord, character => character.clone());
    const consonantsOnly = String(parsedWord);
    const silentWawOffset = wordsWhereFirstWaWIsSilent
        .map(candidate => consonantsOnly.indexOf(candidate)).find(offset => offset >= 0) ?? -1;
    const groups = [];
    const leading = [];
    const firstAttributes = characters[0]?.attributes || {};
    const tanwinOwner = characters.find(character => character.attributes.tanwin);
    const tanwin = tanwinOwner ? marks(tanwinOwner.attributes.tanwin, tanwinOwner.attributes) : [];
    let silentWawUsed = false;

    function literal(character) {
        return { character, attributes: null };
    }

    function mark(character, attributes) {
        return { character, attributes };
    }

    function marks(value, attributes) {
        const modifiers = attributes.modifiers;
        return Array.from(value || '', character => {
            const modifier = modifiers.find(item => item.character === character);
            return modifier || literal(character);
        });
    }

    function appendPreviousVowel(vowel) {
        (groups.at(-1)?.tokens || leading).push(vowel);
    }

    let amrOffset = consonantsOnly.indexOf(AMR);

    for (let index = 0; index < characters.length; index++) {
        const character = characters[index];
        const attrs = character.attributes;
        const previous = characters[index - 1]?.attributes || {};
        const next = characters[index + 1]?.attributes;
        const endOfWord = Boolean(attrs.nol) || !next ||
            (!next.h && !next.sourceAttributes);

       if (amrOffset>=0) /*&& (index>=amrOffset) /*&& (index < (amrOffset+AMR.length))*/ {
            if (endOfWord && attrs.waw && previous.tanwin) {
                // واو عَمْرٍو
                attrs.addModifierCharacter(ar.a_dead_mother_mark);
            }
        }

        const syriac = isSyr(String(character));
        let base = mark(String(character), attrs.sourceAttributes);
        let vowels = marks(attrs.vowels_without_tanwin ??
            (attrs.tanwin ? '' : attrs.vowels), attrs);
        let nextShuruk = next?.waw && attrs.damma &&
            !(next.shadda || next.sukoon || next.a_dead_mother);
        if (nextShuruk && !silentWawUsed && silentWawOffset >= 0 && index >= silentWawOffset) {
            next.addModifierCharacter(ar.a_dead_mother_mark);
            silentWawUsed = true;
            nextShuruk = false;
        }
        const shuruk = attrs.waw && !attrs.a_dead_mother &&
            previous.damma && !attrs.shadda && !attrs.sukoon;
        // These are rendering choices; retain the original vowel on the parsed
        // preceding consonant so the following waw can still recognize shuruk.
        if (nextShuruk) vowels = vowels.filter(vowel => !vowel.attributes?.damma);
        if (shuruk) attrs.dagesh = true;

        if (attrs.madda && attrs.alif) {
            base = mark(ar.alif_madda, {
                h: heb.alef + heb.shva + heb.alef + heb.qamats, alif_madda: true
            });
        }
        if (attrs.maksura && (attrs.shadda || !endOfWord)) {
            base = mark(ar.yeh, { h: heb.yud, yud: true });
        }
        if (syriac && attrs.geresh && attrs.kaf) base = literal(heb.tsadi);

        const tokens = [base];
        if (attrs.shadda) {
            if (replaceShadda) {
                tokens.push(mark(ar.sukoon, { h: heb.shva, vowel: true, sukoon: true }), base);
            } else {
                tokens.push(...vowels, mark(ar.shadda, { h: ar.shadda, shadda: true }));
                vowels = [];
            }
        }
        if (attrs.dagesh) {
            tokens.push(literal(attrs.mem ? heb.patah : syriac && attrs.waw ? heb.holam : heb.dagesh));
        }
        if (attrs.antidagesh) {
            if (attrs.mem) tokens.push(literal(heb.hiriq));
            else if (syriac && attrs.waw) tokens.push(literal(heb.shuruk));
            else if (syriac && attrs.yud) appendPreviousVowel(literal(heb.hiriq));
            else tokens.push(...marks(attrs.antidagesh, attrs));
        }
        const syriacGeresh = syriac && attrs.geresh && (attrs.gamal || attrs.kaf);
        if (attrs.geresh && !syriacGeresh) tokens.push(...marks(attrs.geresh, attrs));
        if (attrs.silent_letter && !syriac) tokens.push(...marks(attrs.silent_letter, attrs));
        tokens.push(...vowels);
        if (attrs.hamza_above && !attrs.base_hamza_above) tokens.push(...marks(ar.hamza_above, attrs));
        if (attrs.hamza_below && !attrs.base_hamza_below) tokens.push(...marks(ar.hamza_below, attrs));
        tokens.push(...marks(attrs.tail, attrs));

        if (endOfWord) {
            if (attrs.arabic_hey) tokens.splice(1, 0, literal(heb.dagesh));
            if (attrs.syame) {
                if (tokens.length === 1) {
                    if (!previous.last_vowel) appendPreviousVowel(literal(heb.tzeyre));
                    else if (previous.last_vowel !== heb.tzeyre) tokens.push(literal(heb.tzeyre));
                }
                if (!suppressComments) tokens.push(literal('(רבים)'));
            }
        }
        if (syriacGeresh) tokens.push(literal(heb.geresh));
        if (parsedWord.menuqqad && attrs.simpleAlif && next && index > 0 && !previous.last_vowel) {
            appendPreviousVowel(mark(ar.fatha, { h: heb.patah, vowel: true, fatha: true }));
        }

        const articleAssimilation = index === 1 &&
            (firstAttributes.simpleAlif || firstAttributes.wasla) &&
            attrs.lam && next?.sun && !next.lam &&
            parsedWord.menuqqad && !attrs.vowels && !(attrs.shadda && !replaceShadda);
        const wasla = index === 0 &&
            (firstAttributes.wasla || (firstAttributes.simpleAlif && context?.prevWord));
        groups.push({
            tokens,
            bracketed: !suppressComments && Boolean(
                (attrs.silent_letter && syriac) || articleAssimilation || wasla ||
                attrs.a_dead_mother || (tanwin.length && attrs.maksura)
            ),
            tanwin: endOfWord ? tanwin : [],
            tail: marks(attrs.nol, attrs)
        });
    }

    // Each item retains parser metadata. Boundaries and inserted Hebrew marks
    // are explicit literals, never characters recovered from an output string.
    const sequence = [...leading];
    for (const group of groups) {
        if (group.bracketed) sequence.push({ boundary: 'open' });
        sequence.push(...group.tokens);
        if (group.bracketed) sequence.push({ boundary: 'close' });
        sequence.push(...group.tanwin);
        sequence.push(...group.tail);
    }

    function annotation(...children) {
        return { children };
    }

    function hamzaKasrah(vowel) {
        switch (use4AlifHamzaBelow) {
            case 'alefWithHatafHiriq': return heb.shva + heb.hiriq;
            case 'alefWithHatafSegol': return heb.hataf_segol;
            default: return heb.shva + heb.alef + vowel.h;
        }
    }

    let skip = 0;
    function renderToken(item, previous, next, afterNext) {
        const attrs = item.attributes;
        if (!attrs) return item.character;
        if (next) {
            const shadda = attrs.shadda ? ar.shadda : '';
            if (attrs.fatha && next.alif && !(next.hamza_above || next.hamza_below)) {
                const result = [shadda + heb.qamats];
                if (next.maksura) {
                    skip++;
                    result.push(suppressComments ? heb.yud : annotation(heb.yud));
                }
                return result;
            }
            if (attrs.alif_madda) {
                let result = [heb.alef];
                if (previous && (!previous.vowel || previous.sukoon)) {
                    if (!previous.sukoon) {
                        result.push(heb.shva);
                        if (!suppressComments) result = [annotation(...result)];
                        result.push(heb.alef + heb.qamats);
                    }
                    result.push(heb.qamats);
                } else {
                    if (!suppressComments) result = [annotation(heb.alef + heb.shva), heb.alef];
                    result.push(heb.qamats);
                }
                return result;
            }
            if (next.hamza_above_waw &&
                !(attrs.vowel || (attrs.alif && previous?.fatha && !(attrs.hamza_above || attrs.hamza_below)))) {
                return heb.kubuts;
            }
            if (attrs.hamza_above_waw) {
                const seat = suppressComments ? heb.waw : annotation(heb.waw);
                let result = heb.alef;
                if (next.vowel) {
                    if (next.fatha) {
                        skip++;
                        result += heb.hataf_patah;
                    } else if (next.damma) {
                        result += heb.shva + heb.alef;
                    } else if (next.kasrah) {
                        skip++;
                        result += hamzaKasrah(next);
                    }
                } else result += heb.shva;
                return [seat, result];
            }
            if (attrs.hamza_above_ya && next.vowel && !next.sukoon) {
                let result = heb.alef;
                if (next.fatha) {
                    skip++;
                    result += heb.hataf_patah;
                } else if (next.damma) {
                    skip++;
                    result += heb.shva + heb.alef;
                } else if (next.kasrah) {
                    skip++;
                    result += hamzaKasrah(next);
                }
                return suppressComments ? result : [result, annotation(heb.yud)];
            }
            if (attrs.maksura) {
                if (next.alif && next.vowel) skip++;
                const result = attrs.h + shadda;
                return suppressComments ? result : annotation(result);
            }
            if (attrs.hamza && next.vowel) {
                if (previous?.h?.endsWith(heb.shva)) return heb.alef;
                if (next.fatha && afterNext?.alif && !(afterNext.hamza_below || afterNext.hamza_above)) {
                    skip += 2;
                    return attrs.h + heb.alef + heb.qamats;
                }
                return attrs.h + heb.alef;
            }
            if (attrs.alif && next.marbuta) {
                return previous?.fatha ? attrs.h : heb.qamats + attrs.h;
            }
            if (previous && !previous.vowel && attrs.alif && next.fatha) {
                skip++;
                return heb.qamats + heb.alef;
            }
        }
        if (previous) {
            if (attrs.hamza_above_ya) {
                return [previous.vowel ? '' : heb.hiriq,
                    suppressComments ? '' : annotation(heb.yud), heb.alef + heb.shva];
            }
            if (attrs.marbuta && (previous.alif || previous.vowel)) return attrs.h.substring(1);
            if (previous.hamza_below && attrs.kasrah) return '';
        }
        return attrs.h ?? item.character;
    }

    const output = [];
    const containers = [output];
    for (let index = 0; index < sequence.length; index++) {
        if (skip) { skip--; continue; }
        const item = sequence[index];
        const destination = containers.at(-1);
        if (item.boundary === 'open') {
            const bracket = annotation();
            destination.push(bracket);
            containers.push(bracket.children);
            continue;
        }
        if (item.boundary === 'close') {
            containers.pop();
            continue;
        }
        // A bracketed letter is an output annotation, regardless of which rule
        // created it. Attach only the tanwin vowel before it and nun after it.
        if (item.attributes?.forward && destination.at(-1)?.children) {
            destination.splice(destination.length - 1, 0, item.attributes.h.slice(0, -1));
            destination.push(item.attributes.h.slice(-1));
            continue;
        }
        const rendered = renderToken(item,
            sequence[index - 1]?.attributes, sequence[index + 1]?.attributes,
            sequence[index + 2]?.attributes);
        if (rendered) destination.push(...(Array.isArray(rendered) ? rendered : [rendered]));
    }

    // Final Hebrew spelling/mark ordering; contextual rules above use parser records.
    function serialize(parts) {
        return parts.reduce((result, part) => concat(result,
            typeof part === 'string' ? part : '[' + serialize(part.children) + ']'), '');
    }
    let res = serialize(output);

    if (res.length>1) res=makeSofit(res,dontUseSofiyot);
    res=res.replace(rx01,rp01,'g')
        .replace(rx02,rp02,'g')
        //  .replace(rx3,'$1') // أُمّ
        .replace(rx1,heb.patah,'g')
        .replace(rx2,heb.qamats,'g')
        .replace(rx4,rp4,'g')
        .replace(rx_ala,rp_ala)
        .replace(alef2,alef2_rp)
        .replace(alef3,alef3_rp)
        .replace(alef7, alef7_rp, 'g')
    ;

    switch (use4AlifHamzaBelow) {
        case 'alefWithHatafHiriq':
            res = res.replace(alef4, alef4_rp_alefWithHatafHiriq, 'g');
            break;
        case 'alefWithHatafSegol':
            res = res.replace(alef4, alef4_rp_alefWithHatafSegol, 'g');
    }

    if (useHatafPatah4AlifHamzaAbove === true) {
        res=res.replace(alef5,alef5_rp,'g');
    }
    //    .replace(alef6,alef6_rp,'g')



    if (res===allah0) return allah1;

    return res;

} // transliterateWord2

const alef2=new RegExp("("+heb.qamats+")?"+heb.alef+heb.alef+heb.shva,"g"),
    alef2_rp=heb.qamats+heb.alef+heb.shva,
    alef3=new RegExp(heb.shva+heb.alef+heb.shva+heb.alef,"g"),
    alef3_rp=heb.shva+heb.alef,

    alef4 = heb.alef+heb.shva+heb.alef+heb.hiriq,
    alef4_rp_alefWithHatafHiriq = heb.alef+heb.shva+heb.hiriq,
    alef4_rp_alefWithHatafSegol = heb.alef+heb.hataf_segol,
    alef5 = heb.alef+heb.shva+heb.alef+heb.patah,
    alef5_rp = heb.alef+heb.hataf_patah,
    //  alef6 = heb.alef+heb.shva+heb.alef+heb.kubuts,
    //  alef6_rp = heb.alef+heb.hataf_qamats,

    alef7 = heb.alef+heb.hataf_patah+heb.alef,
    alef7_rp = heb.alef+heb.shva+heb.alef+heb.qamats,

    allah0 =heb.alef+heb.lamed+heb.lamed+heb.hey,
    allah1 =heb.alef+heb.patah+heb.lamed+heb.lamed+heb.qamats+heb.hey,

    rx_ala =new RegExp("(^)"+heb.alef+heb.lamed+heb.alef+heb.shva+heb.alef),
    rp_ala =heb.alef+heb.lamed+heb.shva+heb.alef,

    rx1=new RegExp(heb.patah+"+","g"),
    rx2=new RegExp(
        heb.patah+'*'+heb.qamats+'+'+heb.patah+'*',
        // "("+heb.patah+heb.qamats+")|("+heb.qamats+heb.patah+")|("+heb.qamats+")+",
        "g"
    ),
    rx3 = new RegExp("(^)"+heb.alef+heb.shva,"g"),
    rx4 = new RegExp("("+heb.alef+heb.shva+")+","g"),
    rp4 =heb.alef+heb.shva,

    rx01 = new RegExp(heb.qamats+'('+heb.geresh+')?'+heb.alef+heb.alef+heb.shva,'g'),
    rp01 = heb.qamats+'$1'+heb.alef+heb.shva,
    rx02 =new RegExp(heb.shva+'('+heb.geresh+')?'+heb.alef+heb.shva,"g"),
    rp02 =heb.shva+'$1'+heb.alef+heb.shva
;


function sheepsAndGoatsNG(
    text,handleSheep,handleGoat,isASheep,shouldSkip
) {
    var segments=AynAyn.segmentText(text);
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


function transliterate2(text,options) {
    options=options||{};
    var rv={textParts:[],nwords:0};
    var prevWord = false;
    sheepsAndGoatsNG(
        text,
        function(s) { // sheep
            rv.textParts.push(
                {
                    isword:true,
                    src:s
                }
            );
        },
        function(s) { // goats
            rv.textParts.push(
                {
                    isword:false,
                    src:s,
                    trans:transliterate_none_word(s)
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
    do {
        while ((rv.textParts.length)&&a.length<3)  a.push(rv.textParts.shift());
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
    } while (rv.textParts.length);
    while (a.length) concatenated.push(a.shift());
    rv.textParts=concatenated;
    ///////////////////////
    for (let i=0;i<rv.textParts.length;i++) {
        if (!rv.textParts[i].isword) {
            if (!isOnlySpaces(rv.textParts[i].src)) {
                prevWord = false;
            }
            continue;
        }
        rv.nwords++;
        if (anyTransliterable(rv.textParts[i].src)) {
            let context =  { prevWord:prevWord };
            let s = rv.textParts[i].src;

            rv.textParts[i].trans = transliterateWord2(
                s, options, context
            );

            prevWord = {
                ar: anyHejazi(s),
                src: s,
                trans: rv.textParts[i].trans,
                isArabPreposition: isArabPreposition(s)
            }
        } else {
            if (!isOnlySpaces(rv.textParts[i].src)) {
                prevWord = false;
            }
            rv.textParts[i].trans = rv.textParts[i].src;
        }
    }
    ///////////////////////
    return rv;
}

function transliterate(text,options) {
    return transliterate2(text,options).textParts.map(function(part) {
        return part.trans;
    }).join('');
}

function converGeezNumber(s) {
    if (!s) return 0;
    var j=s.lastIndexOf(et.n10000);
    if (j==0) return 10000+converGeezNumber(s.substr(1));
    if (j>0) return converGeezNumber(s.substring(0,j))*10000+converGeezNumber(s.substr(j+1));
    //
    j=s.lastIndexOf(et.n100);
    if (j==0) return 100+converGeezNumber(s.substr(1));
    if (j>0) return converGeezNumber(s.substring(0,j))*100+converGeezNumber(s.substr(j+1));
    //
    var ac=0;
    for (j=0;j<s.length;j++) ac+=transTable[s.charCodeAt(j)].gnum;
    return ac;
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
    parseWord, transliterate, transliterate2, transliterateWord2, isArabPreposition
};
