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
import { transliterate_word } from "./translitWord.js";
import {hebConsonants, niqud, hebWordPunctuation, makeSofit} from "./word-helpers.js";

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
//    "عَمْرٌو" // this is special case
 ].map((v,i)=>filterOutOpts(v))
;

const DEFAULT_TRANSLITERATION_OPTIONS = Object.freeze({
    replaceShadda: AynAyn.DEFAULT_PREFERENCES.replaceShadda,
    suppressComments: false,
    dontUseSofiyot: AynAyn.DEFAULT_PREFERENCES.dontUseSofiyot,
    useHatafPatah4AlifHamzaAbove:
    AynAyn.DEFAULT_PREFERENCES.useHatafPatah4AlifHamzaAbove,
    use4AlifHamzaBelow:
    AynAyn.DEFAULT_PREFERENCES.use4AlifHamzaBelow
});


/*
 * applicable to the input text and not to the output !
 **/
function transliterateWord2(text,options, context) {
    options=Object.assign({},DEFAULT_TRANSLITERATION_OPTIONS,options||{});

    var replaceShadda=options.replaceShadda/*tashdid & shuruk*/,
        prevWord=(context||{}).prevWord,
        suppressComments=options.suppressComments,
        dontUseSofiyot=options.dontUseSofiyot,
        useHatafPatah4AlifHamzaAbove=options.useHatafPatah4AlifHamzaAbove,
        use4AlifHamzaBelow =  options.use4AlifHamzaBelow
    ;

    var pos = 0;
    var prevWord = context?.prevWord;
    var res='';
    var parsedWord, consonantsOnly;

    let wawCounter = 0;
    let foundSww = false, foundSwwOffset;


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



        var shuruk=attrs.waw&&
                !attrs.a_dead_mother&&
                previousAttributes.damma&&
                !attrs.shadda&&!attrs.sukoon;

        var nextShuruk=nextAttributes?.waw&&attrs.damma&&
            !(nextAttributes.shadda||nextAttributes.sukoon||nextAttributes.a_dead_mother);


        if (nextShuruk&&!nextAttributes.a_dead_mother) {
           if (!(foundSww||foundSwwOffset)) {
               foundSwwOffset=-1;
               for (let sww of wordsWhereFirstWaWIsSilent) {
                   let ix = consonantsOnly.indexOf(sww);
                   if (ix >= 0) {
                       foundSww = sww;
                       foundSwwOffset = ix;
                       break;
                   }
               }
           }
           if (foundSww&&pos>=foundSwwOffset&&wawCounter++===0) {
              nextAttributes.addModifierCharacter(ar.a_dead_mother_mark);
              nextShuruk = false;
           }
        }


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

        let tw = false;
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
                if (!suppressComments) rendered+='(רבים)';
            }

            tw = parsedWord.tanwin;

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
            }
        }

        let articleAssimilation=(index===1)&&
            (firstAttributes.simpleAlif ||firstAttributes.wasla)&&
            attrs?.lam&&nextAttributes?.sun&&!nextAttributes?.lam&&
            (parsedWord.menuqqad && !attrs?.vowels) &&
              (rendered.indexOf(ar.shadda)<0) /*&&
              parsedWord.numberOfConsonants < 6*/
        ;

        let wasla = index === 0 &&
            (firstAttributes.wasla ||
                firstAttributes.simpleAlif&&prevWord);

        var renderedStart = res.length;
        if (!suppressComments&&
            (
                (attrs.silent_letter&&syr)||
                articleAssimilation||
                wasla||
                attrs.a_dead_mother||
                parsedWord.tanwin&&attrs.maksura
            )
        ) {
            res+='['+rendered+']';
        } else {
            res += rendered;
        }
        if (tw) {
            if (utils.endsWith(res,']')) {
                const tanwinTransliteration = transTable[charcode(tw)]?.h || tw;
                res=res.substring(0,renderedStart)+
                    tanwinTransliteration.slice(0,-1)+
                    res.substring(renderedStart)+
                    tanwinTransliteration.slice(-1);
            } else {
                res+=tw;
            }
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
        consonantsOnly = String(parsedWord);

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

    res =transliterate_word(res, options, context);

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



    if (res==allah0) return allah1;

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
    parseWord, transliterate, transliterate2, isArabPreposition
};
