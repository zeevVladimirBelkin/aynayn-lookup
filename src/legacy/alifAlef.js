/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
with (com.zeevbelkin.utils) {
  uses_mod("tables.js");
  uses_mod("translitWord.js");
}

with (com.zeevbelkin) with(utils) with(alifAlef) extend(
  "com.zeevbelkin.alifAlef", {
     heb2syr_tab: (
      (function() {
        var tab={};
        for (var cc in transTable) if ((cc>=0x700)&&(cc<=0x74F)) {
          var t=transTable[cc];
          if (t&&!t.opt&&t.h) {
            var h=t.h.charAt(0);
            if (hebLetters[h]&&!tab[h]) {
               tab[h]=String.fromCharCode(cc);
 //              alert(h+' '+tab[h]);
            }
          }
        }
        return patchHebTransTab(tab);
      })()
    ),
    heb2phoe_tab: (
      (function() {
    	        var tab={};
    	        for (var cc in transTable) if ((cc>=0x10900)&&(cc<=0x1091F)) {
    	          var t=transTable[cc];
    	          if (t&&!t.opt&&t.h) {
    	            var h=t.h.charAt(0);
    	            if (hebLetters[h]&&!tab[h]) {
    	               tab[h]=String.fromCodePoint(cc);
    	            }
    	          }
    	        }
    	        return patchHebTransTab(tab);
      })()
    ),
    heb2syr:function(text,nsof) {
      var r='',tl=text.length-1;
      if (text) for (var i=0;i<=tl;i++) {
         var c=text.charAt(i),sr=heb2syr_tab[c];
         var sof=!nsof;
         if (sr) {
             //alert(c+' '+sr)
           c=(sof&&(i==tl))?syr.makeSofit(sr):sr;
         }
         r+=c;
      }
      return r;
    },
    heb2phoe:function(text) {
        var r='',tl=text.length-1;
        if (text) for (var i=0;i<=tl;i++) {
           var c=text.charAt(i),sr=heb2phoe_tab[c];
           if (sr) c=sr;
           r+=c;
        }
        return r;
    },
    heb2phoe_dup:function(hws) {
        var ws=[];
        for (var i=0;i<hws.length;i++) {
          var s=hws[i],cvt=heb2phoe(s);
          ws.push(cvt);
        }
        return ws;
    },
    heb2syr_dup:function(hws) {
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
    },
    heb2lat:function(text) {
      var r='';
      if (text) for (var i=0;i<text.length;i++) {
         var c=text.charAt(i),lat=heb2lat_tab[text.charAt(i)];
         if (lat) c=lat;
         r+=c;
      }
      return r;
    },
    getAttribute:function(c,attr) {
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
  }
);

with (com.zeevbelkin)  with(utils) with(alifAlef) utils.extend(
 "com.zeevbelkin.alifAlef", {
  hebConsonants:new utils.HashSet(
    [
        heb.alef,
        heb.beth,
        heb.gimel,
        heb.daleth,
        heb.hey,
        heb.waw,
        heb.zayn,
        heb.heth,
        heb.teth,
        heb.yud,
        heb.kaf,
        heb.kaf_sofit,
        heb.lamed,
        heb.mem,
        heb.mem_sofit,
        heb.nun,
        heb.nun_sofit,
        heb.samekh,
        heb.ayn,
        heb.pey,
        heb.pey_sofit,
        heb.tsadi,
        heb.tsadi_sofit,
        heb.quf,
        heb.reysh,
        heb.shin,
        heb.tab
    ]
  ),
  niqud:new utils.HashSet(
    [
       heb.shva,
       heb.patah,
       heb.qamats,
       heb.kubuts,
       heb.hiriq,
       heb.hataf_qamats,
       heb.hataf_patah,
       heb.hataf_segol,
       heb.tzeyre,
       heb.segol,
       heb.holam,
       heb.dagesh,
       ar.shadda
    ]
  ),
  vowelNiqud:new utils.HashSet(
    [
       heb.shva,
       heb.patah,
       heb.qamats,
       heb.kubuts,
       heb.hiriq,
       heb.hataf_qamats,
       heb.hataf_patah,
       heb.hataf_segol,
       heb.tzeyre,
       heb.segol,
       heb.holam
    ]
  ),
  hebWordPunctuation:new utils.HashSet(
    [
        heb.geresh, heb.gershayim
    ]
  )    
 }
);

with (com.zeevbelkin)  with(utils) with(alifAlef) utils.extend(
 "com.zeevbelkin.alifAlef",
 {
  _makeSofit:function(c) {
    switch (c) {
      case heb.mem:return heb.mem_sofit;
      case heb.nun:return heb.nun_sofit;
      case heb.pey:return heb.pey_sofit;
      case heb.tsadi:return heb.tsadi_sofit;
      case heb.kaf:return heb.kaf_sofit;
    }
    return c;
  },
  _makeSofitMenuqad:function(c) {
    switch (c) {
      case heb.mem:return heb.mem_sofit;
      case heb.pey:return heb.pey_sofit;
      case heb.kaf:return heb.kaf_sofit;
    }
    return c;
  },
  makeSofit:function(text,dontUseSofiyot) {
    if (text) {
       debug.write(text);
       var nq=false;
       for (var i=text.length-1;i>=0;i--) {
          var c=text.charAt(i);
          
          if (!isHeb(c)) return text;
       
          if (hebConsonants[c]) {
             var t=text.substr(i+1);
             debug.write("makeSofit "+nq+" "+c+" tl:"+t.length+" txl:"+text.length);
             return text.substring(0,i)+(nq?_makeSofitMenuqad:_makeSofit)(c)+t;
          } else if (!dontUseSofiyot) {
        	 nq=vowelNiqud[c];
          }
       }
    }
    return text;
  },
  anyVowel:function(s) {
    if (s) for (var i=0;i<s.length;i++) if (vowelNiqud[s.charAt(i)]) return s.charAt(i);
    return false;
  },
  hebFilterable:hebConsonants.or(hebWordPunctuation),
  firstArabicWord:function(text) {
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
  },
  firstWord:function(text) {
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
  },
  filterOutOpts:function(s) {
    var r='';
    for (var i=0;i<s.length;i++) {
      var c=s.charAt(i),cc=s.charCodeAt(i),t=transTable[cc];
      if (t) {
        if (t.opt) continue;
        if (t.alif_wasla) c=ar.alif;
      }
      if (isHeb(c)&&!hebFilterable[c]) continue;
      r+=c;
    }
    return r;
  },
  longA_accusative:heb.qamats+heb.nun_sofit,
  shortA_accusative:heb.patah+heb.nun_sofit,
  concat:function(a,b) {
    if ((a.length>1)&&b) {
        var aLast=a.charAt(a.length-1),bFirst=b.charAt(0);
        if (vowelNiqud[bFirst]) {
            var aPreLast=a.charAt(a.length-2);
            if (!vowelNiqud[aPreLast]&&(b==this.shortA_accusative)&&(aLast==heb.alef)) {
                  return this.concat(a.substr(0,a.length-1),this.longA_accusative);
            }
            if (aLast==heb.geresh) {
               return a.slice(0,a.length-1)+bFirst+aLast+b.slice(1);
            }
        }
    }
    return a+b;
  },
  signsToSkip:function(cc) {// U+06D6 to U+06ED encode Qur'anic annotation signs
     if (cc=='’') return false;
     cc=charcode(cc);
     if ((isCombiningDiacriticalMark(cc)||isGeneralPunctuation(cc))&&!transTable[cc]) return true;
     return (cc>=0x6d6&&cc<=0x6ed)&&!/* start Ayah, Rub el Hizb */ (cc==0x6dd||cc==0x6de||cc==0x6e1||cc==0x6df);
  },
  removeFromChunk:function(chunk,sym) {
       var cnk='';
       for (var j=0;j<chunk.length;j++) {
         var d=transTable[chunk.charCodeAt(j)];
         if (d&&d[sym]) continue;
         cnk+=chunk.charAt(j);
       }
       return cnk;
  },
  /*
   * applicable to the input text and not to the output !
   **/
  firstPath:function(text,tashdid,suppressComments) {
    var nchunk=0,firstIsAlif=false;
    var res='',chunk='',damma=false, silent_letter=false,t0=false,tanwin=false;
    var syr=false,geresh=false,syame=false,lastVowel=false,prevVowel=false;
        
    function getHebTrans(c) {
      var t=transTable[charcode(c)];
      return t?t.h:c;
    }

    function addendChunk(cnk,eow) {
      var cons=transTable[charcode(cnk)];
      if (eow)  {
        if (cons&&cons.arabic_hey) {
           cnk=cnk.charAt(0)+heb.dagesh+cnk.substr(1);
        }

        if (syame) {
          if ((cnk.length==1)) {
           // if (getHebTrans(cnk)==heb.alef) {
              if (!prevVowel) {
                appendVowel(heb.tzeyre);
              } else {//alert(prevVowel.orig_char.charCodeAt(0).toString(16));
                if (prevVowel.h!=heb.tzeyre) {cnk+=heb.tzeyre;}
              }
           // } else
           //   if (!lastVowel) cnk+=heb.tzeyre;
          }
          if (!suppressComments) cnk+='(רבים)';
          syame=false;
        }
        if (tanwin) cnk+=tanwin;
      } else { // ! eow
        if (getAttribute(cnk.charAt(0),['maksura'])) {
           cnk=ar.yeh+cnk.substr(1);
           maksura=false;
        }
      }
      
      if (geresh) cnk+=heb.geresh;

      var articleAssimilation=(nchunk==3)&&firstIsAlif&&
          cons&&cons.lam&&t0&&(t0.sun&&!t0.lam)&&
          (cnk.indexOf(ar.shadda)<0)
      ;

      if (!suppressComments&&(
           silent_letter||articleAssimilation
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
         res=res.substr(0,res.length-1)+v+']';
       } else
         res+=v;
    }

    function fireEow() {
      addendChunk(chunk,true);chunk='';
    }

    function setChunkStart(c) {
      chunk=c+chunk.substr(1);
      t0=transTable[charcode(c)];
    }

    if (text) {
    	var utx=decodeUnicode(text);
    	for (var i=0;i<utx.length;i++) {
    		var c0=utx[i];
    		    c=String.fromCodePoint(c0),
    		    t=transTable[c0],
    		    lit=t&&t.h&&!(t.opt||t.nol);
    		
    		if (t) {
    			if (t.forward) {
    				tanwin=c;continue;
    			}
    			damma|=t.damma;
    			if (t.silent_letter&&syr) {
    				silent_letter=true;continue;
    			}
    			if (t.vowel) {lastVowel=t; /*lastVowel.orig_char=c;*/}
    			if (t.nol) fireEow();
    		} else {
    			fireEow();
    			damma=false;syr=false;
    		}
    		if (lit) {
    			if (!nchunk++) firstIsAlif=t.alif||t.alif_wasla;
    			t0=t;
    			syr=isSyr(c0);
    			var shuruk=t.waw&&damma;
    			if (shuruk) {
    				// look for sukoon | shadda
    				for (var j=i+1;j<utx.length;j++) {
    					var cc0=utx[j];
    					var cc=String.fromCodePoint(cc0), tt=transTable[cc0];
    					if (tt) {
    						if (tt.h&&!(tt.opt||tt.nol)) break;
    						if (tt.sukoon||(cc==ar.shadda)) {
    							shuruk=false;break;
    						}
    					}
    				}
    			}
    			if (shuruk) {
    				//res+=this.removeFromChunk(chunk,'damma');
    				addendChunk(this.removeFromChunk(chunk,'damma'));
    				chunk=c+heb.dagesh;
    			} else {
    				//res+=chunk;
    				addendChunk(chunk);
    				chunk=c;
    			}
    			damma=false;silent_letter=false;
    			continue; // lit
    		}
    		if (chunk&&t) {
    			if (t.shadda) {
    				if (t0.maksura) { // alif maksura denotes yud if it has a shadda
    					setChunkStart(ar.yeh);  
    				}
    				if (tashdid) {
    					chunk=chunk.charAt(0)+ar.sukoon+chunk.charAt(0)+(t.fatha?ar.fatha:'')+(t.hashra?ar.hashra:'')+chunk.substr(1);
    				} else {
    					if (!tashdid) chunk+=ar.shadda;
    					if (t.fatha) chunk+=ar.fatha;
    					if (t.hashra) chunk+=ar.hashra;
    				}
    				continue; // sh
    			}
    			if (t.syame) {
    				syame=true;continue;
    			}

    			if (t.dagesh&&t0.mem) { //"кануна"
    				chunk+=heb.patah;continue;
    			} else
    				if (t.antidagesh&&t0.mem) { // "кануна"
    					chunk+=heb.hiriq;continue;
    				}

    			if (syr) {

    				if (t.antidagesh&&t0.waw) {
    					chunk+=heb.shuruk;continue;
    				} else if (t.dagesh&&t0.waw) {
    					chunk+=heb.holam;continue;
    				} else if (t.antidagesh&&t0.yud) {
    					appendVowel(heb.hiriq);
    					continue;
    				}
    				if (t.geresh&&(t0.gamal||t0.kaf)) {
    					//chunk+=heb.dagesh;
    					if (t0.kaf) chunk=heb.tsadi+chunk.substr(1);
    					geresh=true;
    					continue;
    				}
    			}
    			if (t.madda_above&&t0.alif) {
    				chunk=ar.alif_madda+chunk.substr(1);
    				t0=transTable[ar.alif_madda.charCodeAt(0)];
    				continue;
    			}
    		}
    		chunk+=c;
    	}
    }

    addendChunk(chunk,true);
    return res;
  },
  transliterate2:function(text,replaceShadda,suppressComments,dontUseSofiyot) {
    var rv={textParts:[],nwords:0};
    sheepsAndGoats(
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
    for (var i=0;i<rv.textParts.length;i++) if (rv.textParts[i].isword) {
       rv.nwords++;
       if (anyTransliterable(rv.textParts[i].src))
          rv.textParts[i].trans=transliterate_word(firstPath(rv.textParts[i].src,replaceShadda,suppressComments),replaceShadda,suppressComments,dontUseSofiyot) 
       else
         rv.textParts[i].trans=rv.textParts[i].src;
   }
    ///////////////////////
    return rv;
  },
  transliterate:function(text,replaceShadda,suppressComments,dontUseSofiyot) {
    var res='';
    sheepsAndGoats(
      text,
      function(s) { // sheep
        res+=transliterate_word(firstPath(s,replaceShadda,suppressComments),replaceShadda,suppressComments,dontUseSofiyot);
      },
      function(s) { // goats
        res+=transliterate_none_word(s);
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
    return res;
  },
  converGeezNumber:function(s) {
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
  },
  transliterate_none_word:function(text) {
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
  },
  expandLigatures:function(s) {
     var rv='';
     for (var i=0;i<s.length;i++) {
        var c=s[i],t=transTable[c];
        rv+=(t&&t.ligature)?t.ligature:c;
     }
     return rv;
  }
}
);
