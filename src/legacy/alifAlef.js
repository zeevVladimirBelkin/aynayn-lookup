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


function removeFromChunk(chunk,sym) {
       var cnk='';
       for (var j=0;j<chunk.length;j++) {
         var d=transTable[chunk.charCodeAt(j)];
         if (d&&d[sym]) continue;
         cnk+=chunk.charAt(j);
       }
       return cnk;
}

  /*
   * applicable to the input text and not to the output !
   **/
function firstPath(text,options, context) {
    options=options||{};
    var nchunk=0,firstIsAlif=false, firstIsWasla = false;
    var prevWord = (context||{}).prevWord;
    var res='',chunk='',damma=false, silent_letter=false;
    const chunks=[];
    var activeChunk=null;
    var currentAttributes=false,tanwin=false;
    var syr=false,geresh=false,syame=false,lastVowel=false,prevVowel=false;

    function startChunk(value,attributes) {
      activeChunk={attributes};
      chunks.push(activeChunk);
      chunk=value;
    }

    function appendChunk(cnk,eow,chunkInfo=activeChunk) {
      var attrs=chunkInfo?.attributes;
      if (eow)  {
        if (attrs?.arabic_hey) {
           cnk=cnk.charAt(0)+heb.dagesh+cnk.substring(1);
        }

        if (syame) {
          if ((cnk.length==1)) {
           // if (getHebTrans(cnk)==heb.alef) {
              if (!prevVowel) {
                appendVowel(heb.tzeyre);
              } else {//alert(prevVowel.orig_char.charCodeAt(0).toString(16));
                if (prevVowel!=heb.tzeyre) {cnk+=heb.tzeyre;}
              }
           // } else
           //   if (!lastVowel) cnk+=heb.tzeyre;
          }
          if (!options.suppressComments) cnk+='(רבים)';
          syame=false;
        }
        if (tanwin) cnk+=tanwin;
      } else { // ! eow
        if (attrs?.maksura) {
           cnk=ar.yeh+cnk.substring(1);
        }
      }

      if (geresh) cnk+=heb.geresh;

      var articleAssimilation=(nchunk===3)&&firstIsAlif&&
          attrs?.lam&&currentAttributes?.sun&&!currentAttributes?.lam&&
          (cnk.indexOf(ar.shadda)<0)
      ;

      var wasla = nchunk===2 &&
          (firstIsWasla || firstIsAlif&&prevWord?.isArabPreposition);

      if (!options.suppressComments&&(
           silent_letter||articleAssimilation||wasla
        )
      ) {
        res+='['+cnk+']';
      } else
        res+=cnk;
      prevVowel=lastVowel;lastVowel=false;
      geresh=false; //syr=false; silent_letter=false; damma=false;
    }

    function appendVowel(v) {
       if (utils.endsWith(res,']')) {
         res=res.substring(0,res.length-1)+v+']';
       } else
         res+=v;
    }

    function fireEow() {
      appendChunk(chunk,true,activeChunk);
      chunk='';activeChunk=null;
    }

    function setChunkStart(c) {
      chunk=c+chunk.substring(1);
    }

    function applyAttributes(c) {
      var attributes=c?.attributes||{},
          vowels=attributes.vowels_without_tanwin??
              (attributes.tanwin?'':attributes.vowels||'');

      if (attributes.shadda) {
        if (currentAttributes?.maksura) setChunkStart(ar.yeh);
        if (options.replaceShadda ?? AynAyn.DEFAULT_PREFERENCES.replaceShadda) {
          chunk=chunk.charAt(0)+ar.sukoon+chunk.charAt(0)+
              chunk.substring(1);
        } else {
          chunk+=vowels+ar.shadda;
          vowels='';
        }
      }

      if (attributes.dagesh) {
        if (currentAttributes?.mem) chunk+=heb.patah;
        else if (syr&&currentAttributes?.waw) chunk+=heb.holam;
        else chunk+=heb.dagesh;
      }
      if (attributes.antidagesh) {
        if (currentAttributes?.mem) chunk+=heb.hiriq;
        else if (syr&&currentAttributes?.waw) chunk+=heb.shuruk;
        else if (syr&&currentAttributes?.yud) appendVowel(heb.hiriq);
        else chunk+=attributes.antidagesh;
      }
      if (attributes.geresh) {
        if (syr&&(currentAttributes?.gamal||currentAttributes?.kaf)) {
          if (currentAttributes.kaf) chunk=heb.tsadi+chunk.substring(1);
          geresh=true;
        } else chunk+=attributes.geresh;
      }
      if (attributes.silent_letter) {
        if (syr) silent_letter=true;
        else chunk+=attributes.silent_letter;
      }
      tanwin=attributes.tanwin||tanwin;
      damma|=attributes.damma;
      lastVowel=attributes.last_vowel||lastVowel;
      chunk+=vowels;
      if (attributes.syame) syame=true;

      if (attributes.madda&&currentAttributes?.alif) {
        chunk=ar.alif_madda+chunk.substring(1);
      }
      if (attributes.hamza_above&&!attributes.base_hamza_above) {
        chunk+=ar.hamza_above;
      }
      if (attributes.hamza_below&&!attributes.base_hamza_below) {
        chunk+=ar.hamza_below;
      }
      if (attributes.nol) {
        fireEow();
        chunk+=attributes.nol;
      }
      chunk+=attributes.tail||'';
    }

    if (text) {
      const word=typeof text==='string'?text:String.fromCodePoint(...text);
      const attributedWord=parseWord(word);
      for (const c of attributedWord) {
        var character=c.char,
            attributes=c?.attributes||{},
            lit=attributes.h&&!attributes.opt&&!attributes.nol;

        if (!lit) {
          if (!attributes.t) {
            fireEow();damma=false;syr=false;
            startChunk(character,attributes);
            applyAttributes(c);
            continue;
          }
          if (activeChunk) chunk+=character;
          else startChunk(character,attributes);
          continue;
        }

        if (!nchunk++) {
          firstIsWasla=attributes.wasla;
          firstIsAlif=attributes.alif||firstIsWasla;
        }
        currentAttributes=attributes;
        syr=isSyr(charcode(character));
        var shuruk=attributes.waw&&damma&&!attributes.shadda&&
            !attributes.sukoon;
        appendChunk(
          shuruk?removeFromChunk(chunk,'damma'):chunk,
          false,
          activeChunk
        );
        startChunk(shuruk?character+heb.dagesh:character,attributes);
        damma=false;silent_letter=false;
        applyAttributes(c);
      }
    }

    appendChunk(chunk,true,activeChunk);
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

function isSemiticConsonant(character) {
  const t = transTable[charcode(character)];

  if (!anySemitic(character)) return false;
  if (hebConsonants.has(character)) return true;
  if (!isWordLetter(character)) return false;

  return !t || Boolean(t.h && !t.opt && !t.nol);
}


function parseWord(word) {
  if (typeof word !== 'string') {
    throw new TypeError('parseWord expects a plain string');
  }

  const characters = [];
  let numberOfConsonants = 0;
  let previousConsonant = null;

  function updateNonConsonantAttributes(
    attributedCharacter,
    character,
    t,
    appendTail = true
  ) {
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
      attributedCharacter.appendStringAttribute("vowels", character);
      if (!isTanwin) {
        attributedCharacter.appendStringAttribute(
          "vowels_without_tanwin",
          character
        );
        if (t?.h) attributedCharacter.attributes.last_vowel = t.h;
      }
    }
    if (isTanwin) attributedCharacter.appendStringAttribute("tanwin", character);
    if (isDagesh) attributedCharacter.attributes.dagesh = isDagesh;
    if (isAntidagesh) {
      attributedCharacter.appendStringAttribute("antidagesh", character);
    }
    if (isGeresh) attributedCharacter.appendStringAttribute("geresh", character);
    if (isSilentLetter) {
      attributedCharacter.appendStringAttribute("silent_letter", character);
    }
    if (isDamma) attributedCharacter.attributes.damma = isDamma;
    if (isSukoon) attributedCharacter.attributes.sukoon = isSukoon;
    if (isNol) attributedCharacter.appendStringAttribute("nol", character);
    if (isShadda) attributedCharacter.attributes.shadda = isShadda;
    if (isHamzaAbove) {
      attributedCharacter.attributes.hamza_above = isHamzaAbove;
    }
    if (isHamzaBelow) {
      attributedCharacter.attributes.hamza_below = isHamzaBelow;
    }
    if (isMadda) attributedCharacter.attributes.madda = isMadda;
    if (isWasla) attributedCharacter.attributes.wasla = isWasla;
    if (isSyame) attributedCharacter.attributes.syame = isSyame;

    if (
      appendTail &&
      !isVowel && !isTanwin && !isDagesh && !isAntidagesh &&
      !isGeresh && !isSilentLetter && !isNol && !isShadda &&
      !isHamzaAbove && !isHamzaBelow && !isMadda && !isWasla && !isSyame
    ) {
      attributedCharacter.appendStringAttribute("tail", character);
    }
  }

  const codePoints = decodeUnicode(expandLigatures(word));
  for (const codePoint of codePoints) {
    const character = String.fromCodePoint(codePoint);
    const t = transTable[codePoint];

    if (isSemiticConsonant(character)) {
      const attributes = t ? {
        ...t,
        t,
        base_hamza_above: Boolean(
          t.hamza_above || t.alif_hamza_above ||
          t.hamza_above_waw || t.hamza_above_ya
        ),
        base_hamza_below: Boolean(t.hamza_below || t.alif_hamza_below)
      } : {};
      const attributedCharacter = new AttributedChar(character, attributes);
      if (t?.maksura) attributedCharacter.attributes.maksura = t.maksura;
      characters.push(attributedCharacter);
      numberOfConsonants++;
      previousConsonant = attributedCharacter;
      updateNonConsonantAttributes(attributedCharacter, character, t, false);
      continue;
    }

    if (previousConsonant && (t || anySemitic(character))) {
      updateNonConsonantAttributes(previousConsonant, character, t);
      continue;
    }

    characters.push(new AttributedChar(character, t ? { t } : {}));
    previousConsonant = null;
  }

  const parsedWord = new AttributedString(characters);
  parsedWord.numberOfConsonants = numberOfConsonants;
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
