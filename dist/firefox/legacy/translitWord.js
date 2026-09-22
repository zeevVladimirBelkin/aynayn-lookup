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
import { heb, ar, ar_expantion, isUnicodeLetters,
    transTable,
} from "./tables.js";
import { concat, makeSofit } from "./word-helpers.js";

const { charcode, decodeUnicode } = utils;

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
      wordlength:function(text) {
          var len=0;
          if (text) for (var i=0;i<text.length;i++) {
             if (isUnicodeLetters(text[i])) ++len;
          }
          return len;
      },*/
      function transliterate_word(text, options, context=undefined) {
         options=Object.assign({},DEFAULT_TRANSLITERATION_OPTIONS,options||{});
         var replaceShadda=options.replaceShadda/*tashdid & shuruk*/,
             prevWord=(context||{}).prevWord,
             suppressComments=options.suppressComments,
             dontUseSofiyot=options.dontUseSofiyot,
             useHatafPatah4AlifHamzaAbove=options.useHatafPatah4AlifHamzaAbove,
             use4AlifHamzaBelow =  options.use4AlifHamzaBelow
         ;
       //  var wl=wordlength(text);
         var res='',skip=0;

         function translateOne(c, nextChar, prevChar, afterNextChar) {
           var cc=charcode(c);

           var t=transTable[cc];
           if (t) {
               
             var p=false, n = false, nn = false ;
             if (prevChar) p=transTable[charcode(prevChar)];

             if (nextChar) {
                n=transTable[charcode(nextChar)];
                if (afterNextChar) {
                   nn = transTable[charcode(afterNextChar)];
                }
                if (n) {
                   var s=t.shadda?ar.shadda:'';
                   if (t.fatha&&n.alif&&!(n.hamza_above||n.hamza_below)/*&&!n.maksura*/) {
                      let r = s+heb.qamats;
                      if (n.maksura) {
                          ++skip;
                          r+=suppressComments?heb.yud:('['+heb.yud+']');
                      }
                      return r;
                   }/*
                   if (t.fatha&&n.alif&&!(n.hamza_below||n.hamza_above)//&&isBeforeLast
                   ) {
                      return heb.qamats;
                   }*/
                   if (t.alif_madda) {
                       let r=heb.alef;
                       if (p&&(!p.vowel||p.sukoon)) {
                           if (!p.sukoon) {
                               r += heb.shva;
                               if (!suppressComments) {
                                   r = '[' + r + ']';
                               }
                               r += heb.alef + heb.qamats;
                          }
                          r+=heb.qamats;
                       } else {
                           if (!suppressComments) {
                              r='['+heb.alef+heb.shva+']'+heb.alef;
                           }
                           r+=heb.qamats;
                       }
                       return r;
                   }
                   if (n.hamza_above_waw&&
                         !(t.vowel||t.alif&&p.fatha&&!(t.hamza_above||t.hamza_below))
                   ) {
                      return heb.kubuts;//+t.h;
                   }
                   if (t.hamza_above_waw) {
                       let r=suppressComments?heb.waw:('['+heb.waw+']');
                       r+=heb.alef;
                       if (n.vowel) {
                           if (n.fatha) {
                               skip++;
                               r += heb.hataf_patah;
                           } else if (n.damma) {
                               r+=heb.shva+heb.alef;
                           } else if (n.kasrah) {
                               switch (use4AlifHamzaBelow) {
                                   case 'alefWithHatafHiriq':
                                       skip+=2;
                                       r+=heb.shva+heb.hiriq;
                                       break;
                                   case 'alefWithHatafSegol':
                                       r+=heb.hataf_segol;
                                       skip++;
                                       break;
                                   default:
                                       skip++;
                                       r+=r+=heb.shva+heb.alef+heb.alef+n.heb;
                               }
                           }

                       } else {
                           r+=heb.shva;
                       }
                       return r;
                   }
                   if (t.hamza_above_ya&&n.vowel&&!n.sukoon) {
                        let r= heb.alef;
                        if (n.fatha) {
                            skip++;
                            r += heb.hataf_patah;
                        } else if (n.damma) {
                            skip++;
                            r+=heb.shva+heb.alef;
                        } else if (n.kasrah) {
                            switch (use4AlifHamzaBelow) {
                                case 'alefWithHatafHiriq':
                                    skip++;
                                    r+=heb.shva+heb.hiriq;
                                    break;
                                case 'alefWithHatafSegol':
                                    r+=heb.hataf_segol;
                                    skip++;
                                    break;
                                default:
                                    skip++;
                                    r+=heb.shva+heb.alef+n.heb;
                            }
                        }
                        return suppressComments? r : (r+'['+heb.yud+']');
                   }
                   if (t.maksura) {
                       if (n.alif && n.vowel) {
                           skip = 1;
                       }
                       let r = t.h + s;
                       return suppressComments?r:'[' + r + ']';
                   }
                   if (t.hamza&&n.vowel) {
                      if (p&&utils.endsWith(p.h,heb.shva)) return heb.alef;
                      if (n.fatha&&nn&&nn.alif&&!(nn.hamza_below||nn.hamza_above)) {
                          skip+=2;
                          return  t.h+heb.alef+heb.qamats;
                      }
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
                 if (t.hamza_above_ya) {
                     let r = p.vowel? '': heb.hiriq;
                     r+=suppressComments? '': ('['+heb.yud+']');
                     return r+heb.alef+heb.shva;

                 }
                 if (t.marbuta&&(p.alif||p.vowel)) {
                      return /*heb.qamats+*/t.h.substring(1);
                 }
                 if (p.hamza_below&&t.kasrah) return false; // skip the kasrah because previews hamza alredy created a hiriq.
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

                 prevChar=(i>0)?String.fromCodePoint(utx[i-1]):false;

        		 function nextChar() {
        			 if (i<(utx.length-1)) {
        				 return String.fromCodePoint(utx[i+1]);
        			 }
        			 return false;
        		 }

                 function afterNextChar() {
                     if (i<(utx.length-2)) {
                         return String.fromCodePoint(utx[i+2]);
                     }
                     return false;
                 }

                var c=translateOne(
                     String.fromCodePoint(utx[i]),
                     nextChar(),
                     prevChar,
                     afterNextChar()
                 );


        		 if (!c) continue;

        		 // prevChar=text.charAt(i);

        		 res=concat(res,c);
        	 }
         }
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
      }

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

export {
  transliterate_word
};
