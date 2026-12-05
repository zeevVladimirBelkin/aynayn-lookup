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
import { legacyUtils as utils } from "./utils-module.js";
import { debug } from "../legacy-shim.js";
import { heb } from "./tables.js";
import { firstArabicWord, filterOutOpts, expandLigatures } from "../lex/alifAlef.js";
import { analyzeArabicWord } from "../lex/arabic-morphology.js";
import { arabicDictionaryForms, arabicLookupAlternatives, standardArabicWord } from "../lex/semitic/arabic-lookup.js";

const { isArray, ArrayPlus } = utils;

function arStemming(word, filteredOnly, hasSpaces, woArticleOnly) {
    if (!word) return [];
    if (hasSpaces || /\s/u.test(word)) return [word];
    const expanded = expandLigatures(word);
    const standard = standardArabicWord(expanded);
    const analysis = analyzeArabicWord(standard || expanded, { forLookup: true });
    if (!analysis.normalized && /[^\p{L}\p{M}\u200c\u200d]/u.test(expanded)) return [word];

    const unpointed = analysis.normalized || filterOutOpts((standard || expanded).normalize('NFC'));
    const withoutArticle = analysis.hasArticle === true
        ? analysis.articleCandidates.map(article => article.stem) : [];
    const lemmas = arabicDictionaryForms(standard, analysis);
    const alternatives = arabicLookupAlternatives(standard, analysis, lemmas);
    if (lemmas.length) {
        // A bare inflection can lead a provider to a different entry (كُتُب / كَتَبَ).
        const first = filteredOnly ? unpointed : word;
        const preferred = woArticleOnly ? withoutArticle : [];
        return [...new Set([...preferred, first, ...lemmas, unpointed, ...alternatives])];
    }
    const spellings = filteredOnly ? [unpointed] : [word, unpointed];
    if (!filteredOnly && analysis.normalized) {
        const pointed = standard || firstArabicWord(expanded);
        if (pointed && pointed.normalize('NFC') !== word.normalize('NFC')) spellings.splice(1, 0, pointed);
    }
    const forms = woArticleOnly ? [...withoutArticle, ...spellings] : [...spellings, ...withoutArticle];
    return [...new Set([...forms, ...analysis.lookupForms, ...alternatives])];
}

const _yudmem = heb.yud+heb.mem_sofit;

function hebStemming(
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
                        w=w.substring(1);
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

export { arStemming, hebStemming };
