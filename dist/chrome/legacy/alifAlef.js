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
import { AttributedChar, AttributedString } from "../utils/attributed_strings.js";
import { legacyUtils as utils } from "./utils-module.js";
import { debug } from "../legacy-shim.js";
import {
    heb, ar, syr, et, patchHebTransTab, heb2lat_tab, isHeb,
    isGeneralPunctuation, isApostrophe, isCombiningDiacriticalMark,
    isSyr, allHejazi, anySemitic, anyTransliterable, isWordLetter, hebLetters,
    transTable, isGeezDigit, anyHejazi, arabPrepositions
} from "./tables.js";
import { transliterate_word } from "./translitWord.js";
import { hebConsonants, niqud, hebWordPunctuation } from "./word-helpers.js";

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


/*
 * applicable to the input text and not to the output !
 **/
function firstPath(text,options, context) {
    options=options||{};
    var pos = 0;
    var prevWord = context?.prevWord;
    var res='';
    var parsedWord;

    function appendChunk(attributedCharacter,eow,index) {
        if (!attributedCharacter) return;

        var previousAttributes = parsedWord.at(index-1)?.attributes || {},
            theNext = parsedWord.at(index+1),
            nextAttributes = theNext?.attributes,
            firstAttributes = parsedWord.first?.attributes||{},
            attrs=attributedCharacter.attributes,
            rendered=String(attributedCharacter),
            vowels=attrs.vowels_without_tanwin??
                (attrs.tanwin?'':attrs.vowels||''),
            syr=isSyr(charcode(attributedCharacter)),
            geresh=false,
            prevVowel=previousAttributes.last_vowel||false,
            effectiveEow=eow||Boolean(attrs.nol);

        var shuruk=attrs.waw&&previousAttributes.damma&&
                !attrs.shadda&&!attrs.sukoon,
            nextShuruk=nextAttributes?.waw&&attrs.damma&&
                !nextAttributes.shadda&&!nextAttributes.sukoon;
        if (nextShuruk) attrs.damma=false;
        if (shuruk) attrs.dagesh=true;

        if (attrs.damma===false) vowels=vowels.replaceAll(ar.damma,"");
        if (attrs.madda&&attrs.alif) {
            rendered=ar.alif_madda+rendered.substring(1);
        }
        if (attrs.shadda) {
            if (attrs.maksura) rendered=ar.yeh+rendered.substring(1);

            if (options.replaceShadda) {
                rendered=rendered.charAt(0)+ar.sukoon+rendered.charAt(0)+rendered.substring(1);
            } else {
                rendered+=vowels+ar.shadda;
                vowels='';
            }
        }
        if (attrs.dagesh) {
            if (attrs.mem) rendered+=heb.patah;
            else if (syr&&attrs.waw) rendered+=heb.holam;
            else rendered+=heb.dagesh;
        }
        if (attrs.antidagesh) {
            if (attrs.mem) rendered+=heb.hiriq;
            else if (syr&&attrs.waw) rendered+=heb.shuruk;
            else if (syr&&attrs.yud) appendVowel(heb.hiriq);
            else rendered+=attrs.antidagesh;
        }
        if (attrs.geresh) {
            if (syr&&(attrs.gamal||attrs.kaf)) {
                if (attrs.kaf) rendered=heb.tsadi+rendered.substring(1);
                geresh=true;
            } else rendered+=attrs.geresh;
        }
        if (attrs.silent_letter&&!syr) rendered+=attrs.silent_letter;
        rendered+=vowels;
        if (attrs.hamza_above&&!attrs.base_hamza_above) rendered+=ar.hamza_above;
        if (attrs.hamza_below&&!attrs.base_hamza_below) rendered+=ar.hamza_below;
        rendered+=attrs.tail||'';

        if (effectiveEow)  {
            if (attrs?.arabic_hey) {
                rendered=rendered.charAt(0)+heb.dagesh+rendered.substring(1);
            }

            if (attrs.syame) {
                if ((rendered.length==1)) {
                    if (!prevVowel) {
                        appendVowel(heb.tzeyre);
                    } else if (prevVowel!=heb.tzeyre) {
                        rendered+=heb.tzeyre;
                    }
                }
                if (!options.suppressComments) rendered+='(רבים)';
            }

            let tw = parsedWord.tanwin;
            if (tw) rendered += tw;

        } else { // ! eow
            if (attrs?.maksura) {
                rendered=ar.yeh+rendered.substring(1);
            }
        }

        if (geresh) rendered+=heb.geresh;

        if (parsedWord.menuqqad && attrs.simpleAlif && pos<parsedWord.length-1) {
            let p = parsedWord.at(pos-1)?.attributes;
            if (p&&!p.last_vowel) {
                appendVowel(ar.fatha);
                //res+=ar.fatha;
            }
        }

        let articleAssimilation=(index===1)&&
            (firstAttributes.alif&&firstAttributes.simpleAlif
                ||firstAttributes.wasla)&&
            attrs?.lam&&nextAttributes?.sun&&!nextAttributes?.lam&&
            (parsedWord.menuqqad && !attrs?.vowels) &&
              (rendered.indexOf(ar.shadda)<0) /*&&
              parsedWord.numberOfConsonants < 6*/
        ;

        let wasla = index === 0 &&
            (firstAttributes.wasla ||
                firstAttributes.alif&&prevWord);

        if (!options.suppressComments&&(
            (attrs.silent_letter&&syr)||articleAssimilation||wasla
        )
        ) {
            res+='['+rendered+']';
        } else {
            res += rendered;
        }
        res+=attrs.nol||'';
    }

    function appendVowel(v) {
        if (utils.endsWith(res,']')) {
            res=res.substring(0,res.length-1)+v+']';
        } else
            res+=v;
    }

    if (text) {
        const word=typeof text==='string'?text:String.fromCodePoint(...text);
        parsedWord = parseWord(word);

        for (pos = 0; pos < parsedWord.length; pos++) {
            let c=parsedWord.at(pos),
                attributedCharacter=c.clone();
            var nextCharacter=parsedWord.at(pos+1),
                nextAttributes=nextCharacter?.attributes||{},
                nextLit=nextAttributes.h&&!nextAttributes.opt&&
                    !nextAttributes.nol,
                eow=!nextCharacter||(!nextLit&&!nextAttributes.t);

            appendChunk(attributedCharacter,eow,pos);
        }
    }

    return res;
}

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


let transliterateWord2 = (s, options, context)=>
    transliterate_word(
        firstPath(s, options, context), options, context
    );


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


const hebrewVowels = new Set(
    [...niqud].filter(char => char !== heb.dagesh && char !== ar.shadda)
);

function isSemiticVowelMark(character) {
    const t = transTable[charcode(character)];

    return hebrewVowels.has(character) ||
        (anySemitic(character) && Boolean(t?.vowel));
}

function isSemiticConsonant(character) {
    const t = transTable[charcode(character)];

    if (!anySemitic(character)) return false;
    if (hebConsonants.has(character)) return true;
    if (!isWordLetter(character)) return false;

    return !t || Boolean(t.h && !t.opt && !t.nol);
}


class CharacterAttributes {
    #tableEntry;

    constructor(attributes = {}, tableEntry = null) {
        Object.assign(this, attributes);
        this.#tableEntry = tableEntry;
    }

    static forConsonant(t) {
        if (!t) return new CharacterAttributes();

        return new CharacterAttributes({
            ...t,
            t,
            base_hamza_above: Boolean(
                t.hamza_above || t.alif_hamza_above ||
                t.hamza_above_waw || t.hamza_above_ya
            ),
            base_hamza_below: Boolean(t.hamza_below || t.alif_hamza_below)
        }, t);
    }

    static forModifier(t) {
        return new CharacterAttributes(t ? { t } : {});
    }

    hasTableHamzaOrMadda() {
        const t = this.#tableEntry;

        return Boolean(t?.hamza_above || t?.hamza_below || t?.alif_madda);
    }

    get simpleAlif() {
        const t = this.#tableEntry;
        return t?.alif &&  !Boolean(t?.hamza_above || t?.hamza_below || t?.alif_madda);
    }


    appendString(name, value) {
        this[name] = (this[name] || "") + value;
        return this;
    }

    clone() {
        return new CharacterAttributes(this, this.#tableEntry);
    }
}


function parseWord(word) {
    if (typeof word !== 'string') {
        throw new TypeError('parseWord expects a plain string');
    }

    const characters = [];
    let numberOfConsonants = 0;
    let previousConsonant = null;
    const menuqqad = [...word].some(isSemiticVowelMark);

    function updateNonConsonantAttributes(
        baseCharacter,
        modifierCharacter,
        appendTail = true
    ) {
        const attributes = baseCharacter.attributes;
        const character = String(modifierCharacter);
        const t = modifierCharacter?.attributes?.t;
        const isShadda = character === ar.shadda || Boolean(t?.shadda);
        const isTanwin = Boolean(t?.forward) ||
            (character >= "\u064B" && character <= "\u064D");
        const isVowel = !isShadda &&
            (hebrewVowels.has(character) || Boolean(t?.vowel));
        const isDagesh = character === heb.dagesh || Boolean(t?.dagesh);
        const isAntidagesh = Boolean(t?.antidagesh);
        const isGeresh = Boolean(t?.geresh);
        const isSilentLetter = Boolean(t?.silent_letter);
        const isDamma = Boolean(t?.damma);
        const isSukoon = Boolean(t?.sukoon);
        const isNol = Boolean(t?.nol);
        const isHamzaAbove = character === ar.hamza_above ||
            Boolean(t?.hamza_above || t?.alif_hamza_above ||
                t?.hamza_above_waw || t?.hamza_above_ya);
        const isHamzaBelow = character === ar.hamza_below ||
            Boolean(t?.hamza_below || t?.alif_hamza_below);
        const isMadda = Boolean(t?.madda_above || t?.alif_madda);
        const isWasla = Boolean(t?.alif_wasla);
        const isSyame = Boolean(t?.syame);

        if (isVowel) {
            attributes.appendString("vowels", character);
            if (!isTanwin) {
                attributes.appendString(
                    "vowels_without_tanwin",
                    character
                );
                if (t?.h) attributes.last_vowel = t.h;
            }
        }
        if (isTanwin) attributes.appendString("tanwin", character);
        if (isDagesh) attributes.dagesh = isDagesh;
        if (isAntidagesh) {
            attributes.appendString("antidagesh", character);
        }
        if (isGeresh) attributes.appendString("geresh", character);
        if (isSilentLetter) {
            attributes.appendString("silent_letter", character);
        }
        if (isDamma) attributes.damma = isDamma;
        if (isSukoon) attributes.sukoon = isSukoon;
        if (isNol) attributes.appendString("nol", character);
        if (isShadda) attributes.shadda = isShadda;
        if (isHamzaAbove) {
            attributes.hamza_above = isHamzaAbove;
        }
        if (isHamzaBelow) {
            attributes.hamza_below = isHamzaBelow;
        }
        if (isMadda) attributes.madda = isMadda;
        if (isWasla) attributes.wasla = isWasla;
        if (isSyame) attributes.syame = isSyame;

        if (
            appendTail &&
            !isVowel && !isTanwin && !isDagesh && !isAntidagesh &&
            !isGeresh && !isSilentLetter && !isNol && !isShadda &&
            !isHamzaAbove && !isHamzaBelow && !isMadda && !isWasla && !isSyame
        ) {
            attributes.appendString("tail", character);
        }
    }

    const codePoints = decodeUnicode(expandLigatures(word));
    for (const codePoint of codePoints) {
        const character = String.fromCodePoint(codePoint);
        const t = transTable[codePoint];

        if (isSemiticConsonant(character)) {
            const attributedCharacter = new AttributedChar(
                character,
                CharacterAttributes.forConsonant(t)
            );
            if (t?.maksura) attributedCharacter.attributes.maksura = t.maksura;
            characters.push(attributedCharacter);
            numberOfConsonants++;
            previousConsonant = attributedCharacter;
            updateNonConsonantAttributes(
                attributedCharacter,
                attributedCharacter,
                false
            );
            continue;
        }

        const attributedCharacter = new AttributedChar(
            character,
            CharacterAttributes.forModifier(t)
        );
        if (previousConsonant && (t || anySemitic(character))) {
            updateNonConsonantAttributes(previousConsonant, attributedCharacter);
            continue;
        }

        characters.push(attributedCharacter);
        previousConsonant = null;
    }

    const parsedWord = new AttributedString(characters);

    parsedWord.numberOfConsonants = numberOfConsonants;
    parsedWord.menuqqad = menuqqad;
    parsedWord.tanwin = parsedWord.find((v)=>v?.attributes.tanwin)?.attributes?.tanwin;

    return parsedWord;
}

function expandLigatures(s) {
    var rv='';
    for (const c of s) {
        var t=transTable[charcode(c)];
        rv+=(t&&t.ligature)?t.ligature:c;
    }
    return rv;
}

export {
    expandLigatures, filterOutOpts, firstArabicWord, getAttribute,
    heb2lat, heb2phoe, heb2phoe_dup, heb2syr, heb2syr_dup,
    parseWord, transliterate, transliterate2, isArabPreposition
};
