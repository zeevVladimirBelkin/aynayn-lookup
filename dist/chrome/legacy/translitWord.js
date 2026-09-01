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
import { heb, ar, ar_expantion, isUnicodeLetters, transTable } from "./tables.js";
import { concat, makeSofit } from "./word-helpers.js";

const { charcode, decodeUnicode } = utils;
let transliterate_word, alef2, alef2_rp, alef3, alef3_rp;
let allah0, allah1, rx_ala, rp_ala, rx1, rx2, rx3, rx4;
let rp4, rx01, rp01, rx02, rp02;

({
  transliterate_word, alef2, alef2_rp, alef3, alef3_rp,
  allah0, allah1, rx_ala, rp_ala, rx1, rx2, rx3, rx4,
  rp4, rx01, rp01, rx02, rp02
} = {
      /*
      wordlength:function(text) {
          var len=0;
          if (text) for (var i=0;i<text.length;i++) {
             if (isUnicodeLetters(text[i])) ++len;
          }
          return len;
      },*/
      transliterate_word:function(text,replaceShadda/*tashdid & shuruk*/,suppressComments,dontUseSofiyot) {
       //  var wl=wordlength(text);
         var res='',skip=0;

         function translateOne(c,nextChar,prevChar) {
           var cc=charcode(c);

           var t=transTable[cc];
           if (t) {
               
             var p=false;
             if (prevChar) p=transTable[charcode(prevChar)];

             if (nextChar) {
                var n=transTable[charcode(nextChar)];
                if (n) {
                   var s=t.shadda?ar.shadda:'';
                   if (t.fatha&&n.alif&&!n.maksura) {
                  //   if (n.vowel) alert('aaaa');
                      return s+heb.qamats;
                   }
                   if (t.hamza_above_ya&&n.vowel&&!n.sukoon) {
                        return ar_expantion.alef_yud;
                   }
                   if (n.maksura) {
                      if (t.hashra) return t.h+s;
                      /*
                      if (wl==2) {
                         skip=1;
                         return t.h+s+heb.yud;
                      }*/
                      return t.h+s+heb./*qamats*/patah;
                   }
                   if (t.hamza&&n.vowel) {
                      if (p&&utils.endsWith(p.h,heb.shva)) return heb.alef;
                      return t.h+heb.alef;
                   }
                   if (t.alif&&n.marbuta) {
                       return (p&&p.fatha)?t.h:(heb.qamats+t.h);
                   }
                   if (p&&!p.vowel&&t.alif&&n.fatha) {
                     skip=1;
                     return heb.qamats+heb.alef;
                   }
                }
             }

             if (p) {
                 if (t.maksura&&p.hashra) {
                   return heb.alef+heb.patah;
                   //return heb.yud;
                 }
                 if (t.marbuta&&p.alif) {
                      return /*heb.qamats+*/t.h.substr(1);
                 }
                 if (p.hamza_below&&t.hashra) return false; // skip the hashra because previews hamza alredy created a hiriq.
             }

             c=t.h;
           } 
           return c;
         }

         var prevChar=false;

         if (text) {
        	 var utx=decodeUnicode(text);
        	 for (var i=0;i<utx.length;i++) {
        		 if (skip) { skip--; continue; }

        		 function nextChar() {
        			 if (i<(utx.length-1)) {
        				 return String.fromCodePoint(utx[i+1]);
        			 }
        			 return false;
        		 }

        		 var c=translateOne(String.fromCodePoint(utx[i]), nextChar(), prevChar);

        		 prevChar=String.fromCodePoint(utx[i]);

        		 if (!c) continue;

        		 // prevChar=text.charAt(i);

        		 res=concat(res,c);
        	 }
         }
         if (res.length>1) res=makeSofit(res,dontUseSofiyot);
         res=res.replace(rx01,rp01,'g')
                .replace(rx02,rp02,'g')
                .replace(rx3,'$1')
                .replace(rx1,heb.patah,'g')
                .replace(rx2,heb.qamats,'g')
                .replace(rx4,rp4,'g')
                .replace(rx_ala,rp_ala)
                .replace(alef2,alef2_rp)
                .replace(alef3,alef3_rp)
         ;

         if (res==allah0) return allah1;

         return res;
      },
      alef2:new RegExp("("+heb.qamats+")?"+heb.alef+heb.alef+heb.shva,"g"),
      alef2_rp:heb.qamats+heb.alef+heb.shva,
      alef3:new RegExp(heb.shva+heb.alef+heb.shva+heb.alef,"g"),
      alef3_rp:heb.shva+heb.alef,

      allah0:heb.alef+heb.lamed+heb.lamed+heb.hey,
      allah1:heb.alef+heb.patah+heb.lamed+heb.lamed+heb.qamats+heb.hey,

      rx_ala:new RegExp("(^)"+heb.alef+heb.lamed+heb.alef+heb.shva+heb.alef),
      rp_ala: heb.alef+heb.lamed+heb.shva+heb.alef,

      rx1:new RegExp(heb.patah+"+","g"),
      rx2:new RegExp(
          heb.patah+'*'+heb.qamats+'+'+heb.patah+'*',
       // "("+heb.patah+heb.qamats+")|("+heb.qamats+heb.patah+")|("+heb.qamats+")+",
        "g"
      ),
      rx3:new RegExp("(^)"+heb.alef+heb.shva,"g"),
      rx4:new RegExp("("+heb.alef+heb.shva+")+","g"),
      rp4:heb.alef+heb.shva,

      rx01:new RegExp(heb.qamats+'('+heb.geresh+')?'+heb.alef+heb.alef+heb.shva,'g'),
      rp01:heb.qamats+'$1'+heb.alef+heb.shva,
      rx02:new RegExp(heb.shva+'('+heb.geresh+')?'+heb.alef+heb.shva,"g"),
      rp02:heb.shva+'$1'+heb.alef+heb.shva
  }
);

export {
  transliterate_word, alef2, alef2_rp, alef3, alef3_rp,
  allah0, allah1, rx_ala, rp_ala, rx1, rx2, rx3, rx4,
  rp4, rx01, rp01, rx02, rp02
};
