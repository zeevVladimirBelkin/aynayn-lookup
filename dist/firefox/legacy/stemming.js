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
import { heb } from "./tables.js";
import { getAttribute, firstArabicWord, filterOutOpts, expandLigatures } from "./alifAlef.js";

const { isArray, lastChar, woLastChar, insertStringByLength, ArrayPlus } = utils;
let arStemming, _yudmem, hebStemming;

({ arStemming, _yudmem, hebStemming } = {
        /*
        syrStemming:function(word,filteredOnly,hasSpaces) {
            var rv=[word];
            if (hasSpaces) return rv;
            if (getAttribute(word.charAt(0),['daleth','beth','waw'])) {
                var w=word.substr(1);
                rv.push(w);
            };
            return rv;
        },*/
        arStemming:function(word,filteredOnly,hasSpaces,woArticleOnly) {
        	if (hasSpaces) return [word];
        	word=firstArabicWord(expandLigatures(word));
                      
            var w=filterOutOpts(word);
            var rv=[filteredOnly?w:word];
            for (;;) {
               if (!filteredOnly&&(w!=word)) rv.push(w);
            
               if (hasSpaces||(w.length<3)) break;

               if (getAttribute(w.charAt(0),['waw','fa'])) {
                   w=w.substr(1);
                   rv.push(w);
                   if (w.length<3) break;
               };

               if (getAttribute(w.charAt(0),['beth','lam'])) {
                   w=w.substr(1);
                   rv.push(w);    
                   if (w.length<3) break;
               }

               var sofit=true;

               if (getAttribute(w.charAt(0),"alif")&&getAttribute(w.charAt(1),"lam")) {
                   if (woArticleOnly) {
                     rv.unshift(w.substr(1)); 
                     rv.unshift(w.substr(2));
                   } else {
                     rv.push(w.substr(2));
                     rv.push(w.substr(1));
                   }
                   w=w.substr(2); // need improvement for root those start with L
               } else {
                  //  verb
                  if (getAttribute(w.charAt(0),'sin')) {
                     w=w.substr(1);
                     rv.push(w);    
                     if (w.length<3) break;
                  }
                  if (getAttribute(w.charAt(0),['yud','tab','alif','hamza_below','alif_hamza_above','nun'])) {
                     w=w.substr(1);
                     rv.push(w);  
                     if (w.length<3) break;
                  }
                  if (getAttribute(lastChar(w),'tab')) {
                     w=woLastChar(w);
                     rv.push(w);                   
                     sofit=false;
                  } else if (getAttribute(lastChar(w),'alif')) {
                     w=woLastChar(w);
                     rv.push(w); 
                     sofit=false;
                     if (w.length<3) break;
                     if (getAttribute(lastChar(w),['nun','tab','waw'])) {
                       w=woLastChar(w);
                       rv.push(w);                       
                     }   
                  } else if (getAttribute(lastChar(w),'nun')) {
                     w=woLastChar(w);
                     rv.push(w); 
                     sofit=false;
                     if (w.length<3) break;  
                     if (getAttribute(lastChar(w),['alif','yud','tab','waw'])) {
                       w=woLastChar(w);
                       rv.push(w);                       
                     }  
                  }  else if (getAttribute(lastChar(w),'mem')&&getAttribute(lastChar(w,1),'tab')) {
                       sofit=false;
                       w=woLastChar(w,1);
                       rv.push(w);       
                  }
                  if (w.length<3) break;
               }
               
               if (sofit) {
                  if (
                    (getAttribute(lastChar(w),'nun')&&getAttribute(lastChar(w,1),'yud'))||
                    (getAttribute(lastChar(w),'alif')&&getAttribute(lastChar(w,1),'hey'))
                  ) {
                       w=woLastChar(w,1);
                       rv.push(w);   
                  }  
               }
               
               break;
            }
            debug.write("stemming_forms:",rv);
            return rv;
        },
        _yudmem:heb.yud+heb.mem_sofit,
        hebStemming:function(
         args
          //word,filteredOnly,hasSpaces,tillShinDalethOnly,
          // aramaicAlef
        ) {
                var word=args.word;
                var filteredOnly=args.filteredOnly;
                var hasSpaces=args.hasSpaces;
                var tillShinDalethOnly=args.tillShinDalethOnly;
                var w=filterOutOpts(word);
                var pointedW=word;
                var rv=new ArrayPlus();
                
                function push(s) {
                  rv.insertStringByLength(s);
                }
                
                function pushword(wrd,pointedWrd) {
                   var x;
                   push(wrd);
                   if (pointedWrd&&(pointedWrd!=wrd)) push(pointedWrd);
                   if (!hasSpaces) {
                       var wl=wrd.length;
                       if (wl>2) try {
                           var cc1=wrd.charAt(wl-1);
                           if (wrd.charAt(wl-2)==heb.yud)  {  
                              if ((cc1==heb.nun)||(cc1==heb.nun_sofit)) {
                                var hw=wrd.substr(0,wl-2)+_yudmem;
                               // alert(hw);
                                push(hw);
                                return;
                              }
                           }
                           if (args.aramaicAlef&&(cc1==heb.alef)) {
                             var hw=wrd.substr(0,wl-1);
                              push(hw);
                           }
                       } catch (x) {
                         alert(x);
                       }
                   }
                }

                function tailPointedWord(wrd) {
                   var removed=false;
                   for (var i=0;i<wrd.length;i++) {
                      if (!filterOutOpts(wrd.charAt(i))) continue;
                      if (!removed) {
                         removed=true;
                         continue;
                      }
                      return wrd.substr(i);
                   }
                   return '';
                }
                
                pushword(filteredOnly?w:word);
                if (hasSpaces) return rv;

                if (w.length>2) {

                    function tail() {
                        w=w.substr(1);
                        pointedW=tailPointedWord(pointedW);
                        pushword(w,pointedW);
                        return rv;
                    }

                    function tail_if(c) {
                        if (w.length<2) return false;
                        var w0=w.charAt(0);
                        if (isArray(c)) {
                            for (var i=0;i<c.length;i++) if (w0==c[i]) return tail();
                            return false;
                        }
                        return (w0==c)?tail():false;
                    }

                    function after_shin() {
                        if (tail_if(heb.hey)) return rv;
                        if (tail_if([heb.beth,heb.lamed],true)) {
                            return rv;
                        } else if (tail_if(heb.mem)) {
                            tail_if(heb.hey);
                            return rv;
                        }
                        return false;
                    }

                    tail_if(heb.waw);
                    tail_if(heb.kaf);

                    var de=false;

                    if (!tail_if(heb.shin)) {

                       var sw=w,spw=pointedW;
                       if (tail_if(heb.daleth)) {
                          de=true;
                          if (tillShinDalethOnly) return rv;
                          after_shin();
                          w=sw;
                          pointedW=spw;
                       }
                    }
                    if (tillShinDalethOnly) return rv;

                    after_shin();

                }
                debug.write("stemming_forms:", rv);
                return rv;
        }
    }
);

export { arStemming, _yudmem, hebStemming };
