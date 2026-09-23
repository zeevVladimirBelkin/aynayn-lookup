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
         var suppressComments=options.suppressComments,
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

         return res;
      }

export {
  transliterate_word
};
