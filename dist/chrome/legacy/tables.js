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
import { chineseWeights } from "./han-data/chinese-weights.js";

const { charcode, decodeUnicode, html } = utils;

const phoe = {
		alef:   String.fromCharCode(0x10900), //	PHOENICIAN LETTER ALF
		beth:   String.fromCharCode(0x10901), //	PHOENICIAN LETTER BET
		gimel:  String.fromCharCode(0x10902), //	PHOENICIAN LETTER GAML
		daleth: String.fromCharCode(0x10903), //	PHOENICIAN LETTER DELT
		hey:    String.fromCharCode(0x10904), //	PHOENICIAN LETTER HE
		waw:    String.fromCharCode(0x10905), //	PHOENICIAN LETTER WAU
		zayn:   String.fromCharCode(0x10906), //	PHOENICIAN LETTER ZAI
		heth:   String.fromCharCode(0x10907), //	PHOENICIAN LETTER HET
		teth:   String.fromCharCode(0x10908), //	PHOENICIAN LETTER TET
		yud:    String.fromCharCode(0x10909), //	PHOENICIAN LETTER YOD
		kaf:    String.fromCharCode(0x1090A), //	PHOENICIAN LETTER KAF
		lamed:  String.fromCharCode(0x1090B), //	PHOENICIAN LETTER LAMD
		mem:    String.fromCharCode(0x1090C), //	PHOENICIAN LETTER MEM
		nun:    String.fromCharCode(0x1090D), //	PHOENICIAN LETTER NUN
		samekh: String.fromCharCode(0x1090E), //	PHOENICIAN LETTER SEMK
		ayn:    String.fromCharCode(0x1090F), //	PHOENICIAN LETTER AIN
		pey:    String.fromCharCode(0x10910), //	PHOENICIAN LETTER PE
		tsadi:  String.fromCharCode(0x10911), //	PHOENICIAN LETTER SADE
		quf:    String.fromCharCode(0x10912), //	PHOENICIAN LETTER QOF
		reysh:  String.fromCharCode(0x10913), //	PHOENICIAN LETTER ROSH
		shin:   String.fromCharCode(0x10914), //	PHOENICIAN LETTER SHIN
		tab:    String.fromCharCode(0x10915), //	PHOENICIAN LETTER TAU
		
		one:   String.fromCharCode(0x10916), //	PHOENICIAN NUMBER ONE
		ten:   String.fromCharCode(0x10917), //	PHOENICIAN NUMBER TEN
		twenty: String.fromCharCode(0x10918), //	PHOENICIAN NUMBER TWENTY
		one_handred: String.fromCharCode(0x10919), //	PHOENICIAN NUMBER ONE HUNDRED
		two: String.fromCharCode(0x1091A), //	PHOENICIAN NUMBER TWO
		three: String.fromCharCode(0x1091B), //	PHOENICIAN NUMBER THREE
		word_separator: String.fromCharCode(0x1091F) //	PHOENICIAN WORD SEPARATOR		
};

const heb = {
        alef:'\u05D0',
        beth:'\u05D1',
        gimel:'\u05D2',
        daleth:'\u05D3',
        hey:'\u05D4',
        waw:'\u05D5',
        zayn:'\u05D6',
        heth: '\u05D7',
        teth: '\u05D8',
        yud:'\u05D9',
        kaf:'\u05DB',
        kaf_sofit:'\u05Da',

        lamed:'\u05DC',
        mem:'\u05De',
        mem_sofit:'\u05Dd',

        nun: '\u05e0',
        nun_sofit: '\u05df',

        samekh: '\u05E1',

        ayn:'\u05E2',
        pey: '\u05E4',
        pey_sofit: '\u05E3',

        tsadi:'\u05E6',
        tsadi_sofit:'\u05E5',

        quf:'\u05E7',
        reysh:'\u05E8',
        shin:'\u05E9',
        tab:'\u05EA',

        shva:'\u05B0',
        patah:'\u05B7',     // short a
        qamats:'\u05B8',   // long a
        kubuts: '\u05BB',   // short u
        hiriq:'\u05B4',
        dagesh: '\u05BC',
        shuruk: '\u05BC',
        shin_dot: '\u05C1',
        sin_dot: '\u05C2',
        hataf_qamats: '\u05B3',

        hataf_patah: '\u05B2',
        hataf_segol: '\u05B1',

        tzeyre: '\u05B5', // long e
        segol: '\u05B6',  // short e
        holam: '\u05B9', // short o

        rafe: '\u05BF', // antidagesh
        geresh: '\u05f3',
        gershayim:'\u05F4',
        metegOrSilluq: '\u05BD',
        upperDot: '\u05C4'
};

const ar = {
       shadda: '\u0651',
       ayn: '\u0639',
       alif_madda:'\u0622',
       alif_hamza_above:'\u0623',
       alif_hamza_below:'\u0625',
       alif:'\u0627',
       sukoon:  '\u0652',
       hamza_above: '\u0654', // '\u0654' (none transparent)
       hamza_below: '\u0655',
       fatha:'\u064E',
       kasrah:'\u0650',
       yeh: '\u064a',
       lam: '\u0644',
       dagger_alif: '\u0670',
       damma:  '\u064F',
       a_dead_mother_mark:  '\u06DF'
};

const syr = {
      samekh:  '\u0723',
      samekh_sofit:  '\u0724',
      makeSofit:function(c) {
        if (c==this.samekh) return this.samekh_sofit;
        return c;
      }
};

const et = {
      n10000:'\u137c',
      n100:'\u137b'
};

function patchHebTransTab(tab) {
  tab[heb.nun_sofit]=tab[heb.nun];
  tab[heb.tsadi_sofit]=tab[heb.tsadi];
  tab[heb.mem_sofit]=tab[heb.mem];
  tab[heb.nun_sofit]=tab[heb.nun];
  tab[heb.pey_sofit]=tab[heb.pey];
  tab[heb.kaf_sofit]=tab[heb.kaf];
  return tab;
}


const ar_expantion = {
    yud_alef: heb.yud +  heb.alef + heb.shva,
    alef_yud: heb.alef + heb.shva + '['+heb.yud+']',
};



const heb2lat_tab = patchHebTransTab(
      {
        "\u05D0" : "A",
        "\u05D1" : "B" ,
        "\u05D2" : "G" ,
        "\u05D3" : "D" ,
        "\u05D4" : "H" ,
        "\u05D5" : "V" ,
        "\u05D6" : "Z" ,
        "\u05D7" : "X" ,
        "\u05D8" : "F" ,
        "\u05D9" : "J" ,
        "\u05DB" : "K" ,
        "\u05DC" : "L" ,
        "\u05DE" : "M" ,
        "\u05E0" : "N" ,
        "\u05E1" : "S" ,
        "\u05E2" : "Y" ,
        "\u05E4" : "P" ,
        "\u05E6" : "C" ,
        "\u05E7" : "Q" ,
        "\u05E8" : "R" ,
        "\u05E9" : "W" ,
        "\u05EA" : "T"
      }
  );

const reUnicodeLetterRanges = new RegExp(
    "[0041-005A0061-007A00AA00B500BA00C0-00D600D8-00F600F8-02C102C6-02D102E0-02E402EC02EE0370-037403760377037A-037D03860388-038A038C038E-03A103A3-03F503F7-0481048A-05230531-055605590561-058705D0-05EA05F0-05F20621-064A066E066F0671-06D306D506E506E606EE06EF06FA-06FC06FF07100712-072F074D-07A507B107CA-07EA07F407F507FA0904-0939093D09500958-096109710972097B-097F0985-098C098F09900993-09A809AA-09B009B209B6-09B909BD09CE09DC09DD09DF-09E109F009F10A05-0A0A0A0F0A100A13-0A280A2A-0A300A320A330A350A360A380A390A59-0A5C0A5E0A72-0A740A85-0A8D0A8F-0A910A93-0AA80AAA-0AB00AB20AB30AB5-0AB90ABD0AD00AE00AE10B05-0B0C0B0F0B100B13-0B280B2A-0B300B320B330B35-0B390B3D0B5C0B5D0B5F-0B610B710B830B85-0B8A0B8E-0B900B92-0B950B990B9A0B9C0B9E0B9F0BA30BA40BA8-0BAA0BAE-0BB90BD00C05-0C0C0C0E-0C100C12-0C280C2A-0C330C35-0C390C3D0C580C590C600C610C85-0C8C0C8E-0C900C92-0CA80CAA-0CB30CB5-0CB90CBD0CDE0CE00CE10D05-0D0C0D0E-0D100D12-0D280D2A-0D390D3D0D600D610D7A-0D7F0D85-0D960D9A-0DB10DB3-0DBB0DBD0DC0-0DC60E01-0E300E320E330E40-0E460E810E820E840E870E880E8A0E8D0E94-0E970E99-0E9F0EA1-0EA30EA50EA70EAA0EAB0EAD-0EB00EB20EB30EBD0EC0-0EC40EC60EDC0EDD0F000F40-0F470F49-0F6C0F88-0F8B1000-102A103F1050-1055105A-105D106110651066106E-10701075-1081108E10A0-10C510D0-10FA10FC1100-1159115F-11A211A8-11F91200-1248124A-124D1250-12561258125A-125D1260-1288128A-128D1290-12B012B2-12B512B8-12BE12C012C2-12C512C8-12D612D8-13101312-13151318-135A1380-138F13A0-13F41401-166C166F-16761681-169A16A0-16EA1700-170C170E-17111720-17311740-17511760-176C176E-17701780-17B317D717DC1820-18771880-18A818AA1900-191C1950-196D1970-19741980-19A919C1-19C71A00-1A161B05-1B331B45-1B4B1B83-1BA01BAE1BAF1C00-1C231C4D-1C4F1C5A-1C7D1D00-1DBF1E00-1F151F18-1F1D1F20-1F451F48-1F4D1F50-1F571F591F5B1F5D1F5F-1F7D1F80-1FB41FB6-1FBC1FBE1FC2-1FC41FC6-1FCC1FD0-1FD31FD6-1FDB1FE0-1FEC1FF2-1FF41FF6-1FFC2071207F2090-209421022107210A-211321152119-211D212421262128212A-212D212F-2139213C-213F2145-2149214E218321842C00-2C2E2C30-2C5E2C60-2C6F2C71-2C7D2C80-2CE42D00-2D252D30-2D652D6F2D80-2D962DA0-2DA62DA8-2DAE2DB0-2DB62DB8-2DBE2DC0-2DC62DC8-2DCE2DD0-2DD62DD8-2DDE2E2F300530063031-3035303B303C3041-3096309D-309F30A1-30FA30FC-30FF3105-312D3131-318E31A0-31B731F0-31FF34004DB54E009FC3A000-A48CA500-A60CA610-A61FA62AA62BA640-A65FA662-A66EA67F-A697A717-A71FA722-A788A78BA78CA7FB-A801A803-A805A807-A80AA80C-A822A840-A873A882-A8B3A90A-A925A930-A946AA00-AA28AA40-AA42AA44-AA4BAC00D7A3F900-FA2DFA30-FA6AFA70-FAD9FB00-FB06FB13-FB17FB1DFB1F-FB28FB2A-FB36FB38-FB3CFB3EFB40FB41FB43FB44FB46-FBB1FBD3-FD3DFD50-FD8FFD92-FDC7FDF0-FDFBFE70-FE74FE76-FEFCFF21-FF3AFF41-FF5AFF66-FFBEFFC2-FFC7FFCA-FFCFFFD2-FFD7FFDA-FFDC]"
      .replace(/\w{4}/g, "\\u$&")
  );

const inWordSupplement = [
    "\u00AD"  // SOFT HYPHEN
];

function isInWordSupplement(c) {
    return inWordSupplement.indexOf(c)>=0;
}

function isUnicodeLetters(str) {
        return reUnicodeLetterRanges.test(str);
}

function isRus(c) {
	c=charcode(c);
    return (
      ((c>=0x430)&&(c<=0x44f))||
      ((c>=0x410)&&(c<=0x42f))||
      (c==0x451)||
      (c==0x401)
    );    
}

function isWestern(c) {
    c=charcode(c);
    return (
       ((c>=0x41)&&(c<=0x5a))||
       ((c>=0x61)&&(c<=0x7a))||
       ((c>=0xc0)&&(c<=0xd6))||
       ((c>=0xd8)&&(c<=0xf6))||
       ((c>=0xf8)&&(c<=0xff))
     );
}

function anyRus(s) {
    for (var i=0;i<s.length;i++) if (isRus(s.charAt(i))) return true;
    return false;
}

function anyWestern(s) {
    for (var i=0;i<s.length;i++) if (isWestern(s.charAt(i))) return true;
    return false;
}

function isImpar(c) {
    c=charcode(c);
    return (c>=0x10840)&&(c<=0x1085F);
}

function isImparLetter(c) {
	c=charcode(c);
	return (c>=0x10840)&&(c<=0x10855);
}

function isPhoe(c) {
	 c=charcode(c);
	 return (c>=0x10900)&&(c<=0x1091F);
}

function isPhoeLetter(c) {
	 c=charcode(c);
	 return (c>=0x10900)&&(c<=0x10915);
}

function isHeb(c) {
     c=charcode(c);
     return (c>=0x590)&&(c<=0x5ff);
}

function isGeneralPunctuation(c) {
     c=charcode(c);
     return (c>=0x2000)&&(c<=0x206f);
}

function isApostrophe(c) {
      switch(c) {
         case '’': case '\'':  return c;
      }     
      return false;
}

function isCombiningDiacriticalMark(c) {
     c=charcode(c);
     return (c>=0x300)&&(c<=0x367);
}

function isSyr(c) {
      c=charcode(c);
      return (c>=0x700)&&(c<=0x74F);
}

function isHejazi(c) {
      c=charcode(c);
      return (
        ((c>=0x0600)&&(c<=0x06FF))|| //Arabic
        ((c>=0x0750)&&(c<=0x077F))|| //Arabic Supplement
        ((c>=0xFB50)&&(c<=0xFDFF))|| //Arabic Presentation Forms-A
        ((c>=0xFE70)&&(c<=0xFEFF))  //Arabic Presentation Forms-B
      );
}

function anyPhoe(s) {
	var utx=decodeUnicode(s);
	for (var i=0;i<utx.length;i++) if (isPhoe(utx[i])) return true;
	return false;
}

function anyImpar(s) {
	var utx=decodeUnicode(s);
	for (var i=0;i<utx.length;i++) if (isImpar(utx[i])) return true;
	return false;
}

function anyHejazi(s) {
    for (var i=0;i<s.length;i++) if (isHejazi(s.charAt(i))) return true;
    return false;
}

function allHejazi(s) {
	for (var i=0;i<s.length;i++) if (!isHejazi(s.charAt(i))) return false;
	return true;
}

function isGeez(c) {
     c=charcode(c);
     return (
       ((c>=0x1200)&&(c<=0x139F))||
       ((c>=0x2D80)&&(c<=0x2DDF))
     );
}

function anyGeez(s) {
    for (var i=0;i<s.length;i++) if (isGeez(s.charAt(i))) return true;
    return false;      
}

function anyTransliterable(s) {
    return anySyr(s)||anyHejazi(s)||anyGeez(s)||anyPhoe(s)||anyImpar(s);
}

function isHan(c) {
     c=charcode(c);
     return (
       ((c>=0x4E00)&&(c<=0x9FFF))||
       ((c>=0x3400)&&(c<=0x4DFF))||
       ((c>=0x20000)&&(c<=0x2A6DF))||
       ((c>=0xF900)&&(c<=0xFAFF))||
       ((c>=0x2F800)&&(c<=0x2FA1F))
     );
}

function isWordLetter(c) {
     return isUnicodeLetters(c)||isHan(c)||
         isPhoeLetter(c)||isImparLetter(c)||isInWordSupplement(c)||isCombiningDiacriticalMark(c);
}

const BASE_LETTER = /[\p{Lu}\p{Ll}\p{Lt}\p{Lo}]/u;
const HAN_SCRIPT = /\p{Script=Han}/u;
const BOPOMOFO_SCRIPT = /\p{Script=Bopomofo}/u;
const KANA_SCRIPT = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

function calcTextMetrics(s) {
    var rv={
      west:0, heb:0, arab:0, rus:0, geez:0, syr:0, phoe:0, other:0, impar:0, rtl:false, prev:'west',
      letterCounts: { total: 0, han: 0, kana: 0, bopomofo: 0 },
      hanEvidence: { chineseHan: 0, japaneseScore: 0, japaneseThreshold: 0.3 },
      prevaling:function() {
        var bestSelector=false, bestVal=0, overall=0;
        for (var k in this)  {
           var v=this[k];
           if ((typeof v)=='number') {
               overall+=v;
               if (v>bestVal) {
                 bestSelector=k; bestVal=v;
              }
           }
        }
        // Japanese text can combine Han and kana in the same word.
        const hanAndKanaCount = this.letterCounts.han + this.letterCounts.kana;
        const hanAndBopomofoCount = this.hanEvidence.chineseHan + this.letterCounts.bopomofo;
        this.hanEvidence.japaneseScore = this.letterCounts.han
          ? (this.letterCounts.han - this.hanEvidence.chineseHan) / this.letterCounts.han : 0;
        const likelyJapanese = !this.letterCounts.bopomofo && this.hanEvidence.japaneseScore >= this.hanEvidence.japaneseThreshold;
        if ((this.letterCounts.bopomofo && !this.letterCounts.kana &&
            this.letterCounts.han + this.letterCounts.bopomofo > bestVal) ||
            (hanAndBopomofoCount > bestVal && hanAndBopomofoCount > hanAndKanaCount)) {
          bestSelector = 'han';
        } else if (hanAndKanaCount > bestVal) {
          bestSelector = this.letterCounts.kana || likelyJapanese ? 'kana' : 'han';
        }
        this.prev=bestSelector;
        var crtl=this.arab+this.heb+this.syr+this.phoe;
        this.rtl=crtl*2>overall+hanAndKanaCount+this.letterCounts.bopomofo;
        return bestSelector;
      }
    };
    for (const character of s) {
      const isBaseLetter = BASE_LETTER.test(character);
      if (isBaseLetter) {
        ++rv.letterCounts.total;
        if (HAN_SCRIPT.test(character)) {
          ++rv.letterCounts.han;
          rv.hanEvidence.chineseHan += chineseWeights[character] ?? 1;
          continue;
        }
        if (BOPOMOFO_SCRIPT.test(character)) {
          ++rv.letterCounts.bopomofo;
          continue;
        }
        if (KANA_SCRIPT.test(character)) {
          ++rv.letterCounts.kana;
          continue;
        }
      }
      const c = character.codePointAt(0);
      if (isGeez(c)) ++rv.geez; else
      if (isHejazi(c)) ++rv.arab; else
      if (isSyr(c)) ++rv.syr; else
      if (isHeb(c)) ++rv.heb; else
      if (isPhoe(c)) ++rv.phoe; else
      if (isRus(c)) ++rv.rus; else
      if (isWestern(c)) ++rv.west; else
      if (isImpar(c) ) ++rv.impar; else
      if (isBaseLetter) ++rv.other;
    }
    rv.prevaling();
    return rv;
}

function anySemitic(s) {
    return anySyr(s)||anyHejazi(s)||anyGeez(s)||anyHeb(s)||anyPhoe(s)||anyImpar(s);
}

const hebLetters = new Set(utils.valuesOf(heb));

function anyHeb(s) {
    for (var i=0;i<s.length;i++) if (hebLetters.has(s.charAt(i))) return true;
    return false;
}

function anySyr(s,hebIsSyr) {
    for (var i=0;i<s.length;i++) if (isSyr(s.charAt(i))||(hebIsSyr&&hebLetters.has(s.charAt(i)))) return true;
    return false;
}

const transTable = {
  /*
# Each line contains four fields, separated by a semicolon.
#
# Field 0: the code point, in 4-digit hexadecimal
#   form, of an Arabic, Syriac, or N'Ko character.
#
# Field 1: gives a short schematic name for that character,
#   abbreviated from the normative Unicode character name.
#
# Field 2: defines the joining type (property name: Joining_Type)
#   R Right_Joining
#   L Left_Joining
#   D Dual_Joining
#   C Join_Causing
#   U Non_Joining
#   T Transparent

   *
   *
      10840..1085F; Imperial Aramaic
      10900..1091F; Phoenician
      0590–05FF; Hebrew
      0600..06FF; Arabic
      0700..074F; Syriac
      0750..077F; Arabic Supplement
      FB50..FDFF; Arabic Presentation Forms-A
      FE70..FEFF; Arabic Presentation Forms-B
    */
    0x621: {h:heb.alef+heb.shva,hamza:1,dsc:"המזה בודדת",href:"http://he.wikipedia.org/wiki/%D7%94%D7%9E%D7%96%D7%94"}, // HAMZA
    0xFE80: {h:heb.alef+heb.shva,hamza:1},

    0x622:  {h:heb.alef+heb.qamats+heb.metegOrSilluq, moon:1, alif_madda:1, dsc:"אָלִיף מדּ‏ה",href:"http://he.wikipedia.org/wiki/%D7%97%D7%A8%D7%9B%D7%90%D7%AA#.D7.9E.D7.93.D7.94"}, // ALEF WITH MADDA ABOVE
    0xFE81: {h:heb.alef+heb.qamats+heb.metegOrSilluq, moon:1, alif_madda:1},
    0xFE82: {h:heb.alef+heb.qamats+heb.metegOrSilluq, moon:1, alif_madda:1}, // final, medial

    0x623:  {h:heb.alef+heb.shva+heb.alef,moon:1 ,alif_hamza_above:1, alif:1, hamza_above:1, dsc:"המזה על כֻרְסִי אָלִיף",href:"http://he.wikipedia.org/wiki/%D7%94%D7%9E%D7%96%D7%94"}, // ALEF WITH HAMZA ABOVE
    0xFE83: {h:heb.alef+heb.shva+heb.alef, alif_hamza_above:1},
    0xFE84: {h:heb.alef+heb.shva+heb.alef, alif_hamza_above:1},  // final, medial

    0x672: {h:heb.alef,alif:1, /*hamza_above:1,*/ dsc:"ALEF WITH WAVY HAMZA ABOVE (Kashmiri vowel mark)", href:"http://www.omniglot.com/writing/kashmiri.htm"},


    0x624: {h:/*heb.waw+ar.hamza_above+*/heb.alef+heb.shva, hamza_above_waw:1, moon:1, dsc:"המזה על כֻרְסִי וָו",href:"http://he.wikipedia.org/wiki/%D7%94%D7%9E%D7%96%D7%94"}, // WAW WITH HAMZA ABOVE
    0xFE85:{h:/*heb.waw+ar.hamza_above+*/heb.alef+heb.shva},
    0xFE86: {h:/*heb.waw+ar.hamza_above+*/heb.alef+heb.shva}, // final, medial

    0x625: {h:heb.alef+heb.shva+heb.alef+heb.hiriq,hamza_below:1,moon:1,dsc:"המזה מתחת לאָלִיף",href:"http://he.wikipedia.org/wiki/%D7%94%D7%9E%D7%96%D7%94"}, //ALEF WITH HAMZA BELOW
    0xFE87:{h:heb.alef+heb.shva+heb.alef+heb.hiriq,hamza_below:1},
    0xFE88:{h:heb.alef+heb.shva+heb.alef+heb.hiriq,hamza_below:1},
    0x655: {h:heb.alef+heb.shva+heb.alef+heb.hiriq,hamza_below:1}, // transparent


    0x626: {h:ar_expantion.yud_alef, hamza_above_ya:1 ,moon:1,dsc:"המזה על כֻרְסִי יָאְ",href:"http://en.wikipedia.org/wiki/Hamza"},  //YEH WITH HAMZA ABOVE
    0x678:  {h:ar_expantion.yud_alef, hamza_above_ya:1},
    0xFE89: {h:ar_expantion.yud_alef, hamza_above_ya:1},
    0xFE8a: {h:ar_expantion.yud_alef, hamza_above_ya:1},
    0xFE8b: {h:ar_expantion.yud_alef, hamza_above_ya:1},
    0xFE8c: {h:ar_expantion.yud_alef, hamza_above_ya:1},
    0x6D3:{h:heb.yud,dsc:'ARABIC LETTER YEH BARREE WITH HAMZA ABOVE (Khowar vowel mark)',href:"http://en.wikipedia.org/wiki/Khowar_alphabet"},


    0x627: {h:heb.alef,alif:true,moon:1,dsc:"אָלִיף",href:"http://he.wikipedia.org/wiki/%D8%A7"},  //ALEF
    0xFE8d: {h:heb.alef,alif:true},
    0xFE8e: {h:heb.alef,alif:true},



    0x628: {h:heb.beth+heb.dagesh,beth:1,moon:1,dsc:"בָּאְ", href:"http://he.wikipedia.org/wiki/%D8%A8"}, //
    0xFE8F: {h:heb.beth+heb.dagesh,beth:1},
    0xFE90: {h:heb.beth+heb.dagesh,beth:1},
    0xFE91: {h:heb.beth+heb.dagesh,beth:1},
    0xFE92: {h:heb.beth+heb.dagesh,beth:1},

    0x66E: {h:heb.beth+heb.dagesh,beth:1,moon:1,dsc:'DOTLESS BEH'},  //

    0x629: {h:heb.patah+'|'+heb.tab+heb.dagesh,marbuta:1, dsc:"תָּאְ מרְבּוּטַה",href:"http://he.wikipedia.org/wiki/%D7%AA%D7%90_%D7%9E%D7%A8%D7%91%D7%95%D7%98%D7%94"}, //
    0xFE93: {h:heb.patah+'|'+heb.tab+heb.dagesh,marbuta:1},
    0xFE94: {h:heb.patah+'|'+heb.tab+heb.dagesh,marbuta:1},


    0x62A: {h:heb.tab+heb.dagesh,sun:1, tab:1,  dsc:"תָּאְ",href:"http://he.wikipedia.org/wiki/%D8%AA"}, //
    0xFE95: {h:heb.tab+heb.dagesh, tab:1},
    0xFE96: {h:heb.tab+heb.dagesh, tab:1},
    0xFE97: {h:heb.tab+heb.dagesh, tab:1},
    0xFE98: {h:heb.tab+heb.dagesh, tab:1},


    0x62B: {h:heb.tab+heb.rafe,sun:1,dsc:["תָֿאְ (", {tag:"b",add:"th"},"in)"],href:"http://he.wikipedia.org/wiki/%D7%AA%27%D7%90"}, //
    0xFE99: {h:heb.tab+heb.rafe},
    0xFE9a: {h:heb.tab+heb.rafe},
    0xFE9b: {h:heb.tab+heb.rafe},
    0xFE9c: {h:heb.tab+heb.rafe},



    0x62C: {h:heb.gimel+heb.dagesh,moon:1,dsc:"ג'ים",href:"http://he.wikipedia.org/wiki/%D7%92%27%D7%99%D7%9D"}, //
    0xFE9d: {h:heb.gimel+heb.dagesh},
    0xFE9e: {h:heb.gimel+heb.dagesh},
    0xFE9f: {h:heb.gimel+heb.dagesh},
    0xFEa0: {h:heb.gimel+heb.dagesh},



    0x62D: {h:heb.heth,dsc:"חָאְ",moon:1,href:"http://he.wikipedia.org/wiki/%D8%AD"}, // (7)
    0xFEa1: {h:heb.heth},
    0xFEa2: {h:heb.heth},
    0xFEa3: {h:heb.heth},
    0xFEa4: {h:heb.heth},



    0x62E: {h:/*heb.kaf*/heb.heth+heb.geresh,dsc:"ח׳ָאְ",moon:1,href:"http://he.wikipedia.org/wiki/%D7%97%27%D7%90"}, //
    0xFEa5: {h:/*heb.kaf*/heb.heth+heb.geresh},
    0xFEa6: {h:/*heb.kaf*/heb.heth+heb.geresh},
    0xFEa7: {h:/*heb.kaf*/heb.heth+heb.geresh},
    0xFEa8: {h:/*heb.kaf*/heb.heth+heb.geresh},



    0x62F: {h:heb.daleth+heb.dagesh,sun:1,dsc:"דָּאל", href:"http://he.wikipedia.org/wiki/%D8%AF"}, //
    0xFEa9: {h:heb.daleth+heb.dagesh,sun:1},
    0xFEaa: {h:heb.daleth+heb.dagesh,sun:1},


    0x630: {h:heb.daleth+heb.rafe,sun:1,dsc:["דָֿאל  (",{tag:"b",add:"th"},"is)"],href:"http://he.wikipedia.org/wiki/%D8%B0"}, //
    0xFEab:{h:heb.daleth+heb.rafe,sun:1},
    0xFEac:{h:heb.daleth+heb.rafe,sun:1},


    0x631: {h:heb.reysh,sun:1,dsc:"רָאְ",href:"http://he.wikipedia.org/wiki/%D8%B1"}, //
    0xFEad: {h:heb.reysh},
    0xFEae: {h:heb.reysh},



    0x632: {h:heb.zayn,sun:1,dsc:"זָי",href:"http://he.wikipedia.org/wiki/%D8%B2"}, //
    0xFEaf: {h:heb.zayn},
    0xFEb0: {h:heb.zayn},


    0x633: {h:heb.samekh,sin:1, sun:1,dsc:"סִין", href:"http://he.wikipedia.org/wiki/%D8%B3"}, //
    0xFEb1: {h:heb.samekh,sin:1},
    0xFEb2: {h:heb.samekh,sin:1},
    0xFEb3: {h:heb.samekh,sin:1},
    0xFEb4: {h:heb.samekh,sin:1},


    0x634: {h:heb.shin,sun:1,dsc:"שִין", href:"http://he.wikipedia.org/wiki/%D8%B4"}, //
    0xFEb5: {h:heb.shin},
    0xFEb6: {h:heb.shin},
    0xFEb7: {h:heb.shin},
    0xFEb8: {h:heb.shin},


    0x635: {h:heb.tsadi+heb.rafe,sun:1,dsc:"צָֿדּ",href:"http://he.wikipedia.org/wiki/%D8%B5"}, //
    0xFEb9: {h:heb.tsadi+heb.rafe},
    0xFEba: {h:heb.tsadi+heb.rafe},
    0xFEbb: {h:heb.tsadi+heb.rafe},
    0xFEbc: {h:heb.tsadi+heb.rafe},

    0x636: {h:heb.tsadi+heb.upperDot ,sun:1,dsc:"צָּדּ",href:"http://he.wikipedia.org/wiki/%D8%B6"}, //
    0xFEbd:{h:heb.tsadi+heb.dagesh},
    0xFEbe:{h:heb.tsadi+heb.dagesh},
    0xFEbf:{h:heb.tsadi+heb.dagesh},
    0xFEc0:{h:heb.tsadi+heb.dagesh},


    0x637: {h:heb.teth+heb.dagesh,sun:1,dsc:"טָּאְ",href:"http://he.wikipedia.org/wiki/%D8%B7"}, //
    0xFEc1:{h:heb.teth+heb.dagesh},
    0xFEc2:{h:heb.teth+heb.dagesh},
    0xFEc3:{h:heb.teth+heb.dagesh},
    0xFEc4:{h:heb.teth+heb.dagesh},

    0x638: {h:heb.teth+heb.rafe,sun:1, dsc:["טָֿאְ  (",{tag:"b", add:"th"},"is)"],href:"http://he.wikipedia.org/wiki/%D8%B8"}, //
    0xFEc5:{h:heb.teth+heb.rafe},
    0xFEc6:{h:heb.teth+heb.rafe},
    0xFEc7:{h:heb.teth+heb.rafe},
    0xFEc8:{h:heb.teth+heb.rafe},


    0x639: {h:heb.ayn,moon:1,dsc:"עין",href:"http://he.wikipedia.org/wiki/%D8%B9"}, //
    0xFEc9:{h:heb.ayn},
    0xFEca:{h:heb.ayn},
    0xFEcb:{h:heb.ayn},
    0xFEcc:{h:heb.ayn},

    0x63a: {h:heb.ayn+heb.geresh,moon:1,dsc:"(ר אשכנזים)",href:"http://he.wikipedia.org/wiki/%D8%BA"}, //
    0xFEcd: {h:heb.ayn+heb.geresh},
    0xFEce: {h:heb.ayn+heb.geresh},
    0xFEcf: {h:heb.ayn+heb.geresh},
    0xFEd0: {h:heb.ayn+heb.geresh},


    0x63b: {h:heb.nun+heb.gimel,moon:1,dsc:"KEHEH WITH TWO DOTS ABOVE"}, // KEHEH WITH TWO DOTS ABOVE
    //0x63c: {h: ? }, // KEHEH WITH THREE DOTS BELOW
    //0x63d: // FARSI YEH WITH INVERTED V
    //0x63e: // FARSI YEH WITH TWO DOTS ABOVE
    //0x63f: // FARSI YEH WITH THREE DOTS ABOVE
    0x641: {h:heb.pey+heb.rafe,moon:1,dsc:"פָֿאְ", fa:1, href:"http://he.wikipedia.org/wiki/%D9%81"},   // FEH
    0xFEd1:{h:heb.pey+heb.rafe, fa:1},
    0xFEd2:{h:heb.pey+heb.rafe, fa:1},
    0xFEd3:{h:heb.pey+heb.rafe, fa:1},
    0xFEd4:{h:heb.pey+heb.rafe, fa:1},


    0x67E: {h:heb.pey+heb.dagesh,dsc:"פָּאְ"},  //pa

    0x6a4: {h:heb.beth+heb.rafe,dsc:heb.beth+heb.rafe+heb.alef+heb.shva},
    0x6cf:  {h:heb.beth+heb.rafe,dsc:"Va (Jawi script)"},

    0x69A: {h:heb.shin, dsc:"ARABIC LETTER SEEN WITH DOT BELOW AND DOT ABOVE"},

    0x6AF: {h:heb.gimel,dsc:'GAF'},
    0x763: {h:heb.gimel,dsc:'Moroccan GAF'},

    0x762: {h:heb.gimel,dsc:'Malay GAF'},
    0x6ac: {h:heb.gimel},



   // 0x6A9: {h:heb.kaf+heb.dagesh,dsc:'KAF'}, //kaf

    0x686: {h:/*heb.tab+heb.shin*/heb.gimel+heb.geresh,dsc:'ARABIC LETTER TCHEH'},

    0x698: {h:heb.zayn+heb.geresh,dsc:'ZHE'}, //zhe


    0x642: {h:heb.quf,moon:1,dsc:'קָףֿ',href:"http://he.wikipedia.org/wiki/%D9%82"}, //
    0xFEd5: {h:heb.quf},
    0xFEd6: {h:heb.quf},
    0xFEd7: {h:heb.quf},
    0xFEd8: {h:heb.quf},

    0x66f: {h:heb.quf,moon:1,dsc:'DOTLESS QAF'},

    0x643: {h:heb.kaf+heb.dagesh,moon:1,dsc:'כָּףֿ',href:"http://he.wikipedia.org/wiki/%D9%83"},
    0xFEd9: {h:heb.kaf+heb.dagesh},
    0xFEda: {h:heb.kaf+heb.dagesh},
    0xFEdb: {h:heb.kaf+heb.dagesh},
    0xFEdc: {h:heb.kaf+heb.dagesh},

    0x6A9:{h:heb.kaf+heb.dagesh,moon:1,dsc:'KEHEH'},
    0x6AA:{h:heb.kaf+heb.dagesh,moon:1,dsc:'SWASH KAF'},


    0x644: {h:heb.lamed,sun:1,dsc:'לָם',lam:1, href:"http://he.wikipedia.org/wiki/%D9%84"}, //
    0xfedd: {h:heb.lamed,lam:1}, // LAM (sofit?)
    0xfede: {h:heb.lamed,lam:1},
    0xfedf: {h:heb.lamed,lam:1},
    0xfee0:  {h:heb.lamed,lam:1},

    0x645: {h:heb.mem,moon:1, mem:1 ,dsc:'מִים', href:"http://he.wikipedia.org/wiki/%D9%85"}, //
    0xfee1: {h:heb.mem, mem:1 }, // MEEM (sofit?)
    0xfee2: {h:heb.mem, mem:1 },
    0xfee3: {h:heb.mem, mem:1 },
    0xfee4: {h:heb.mem, mem:1 },


    0x646: {h:heb.nun,sun:1,dsc:'נוּן', nun:1 , href:"http://he.wikipedia.org/wiki/%D9%86"},  //
    0xfee5: {h:heb.nun, nun:1},
    0xfee6: {h:heb.nun, nun:1},
    0xfee7: {h:heb.nun, nun:1},
    0xfee8: {h:heb.nun, nun:1},

    0x6ba: {h:heb.nun,sun:1, nun:1, dsc:"DOTLESS NOON"},


    0x647: {h:heb.hey,moon:1,dsc:'הָאְ',arabic_hey:1,hey:1, href:"http://he.wikipedia.org/wiki/%D9%87"}, //
    0xfeeb: {h:heb.hey,arabic_hey:1,hey:1},
    0xfeec: {h:heb.hey,arabic_hey:1,hey:1},
    0xfee9: {h:heb.hey+heb.dagesh,hey:1,scpd:1},
    0xfeea: {h:heb.hey+heb.dagesh,hey:1,scpd:1},

    0x6C1: {h:heb.hey,moon:1,dsc:'ARABIC LETTER HEH GOAL'},

    ////
    /*
    0x6d5:  {h:heb.hey},
    0x6BE:   {h:heb.hey},
     */

    0x648: {h:heb.waw,waw:1,moon:1,dsc:'וָו', href:"http://he.wikipedia.org/wiki/%D9%88"}, //
    0xfeed: {h:heb.waw,waw:1},
    0xfeee: {h:heb.waw,waw:1},

    0x677: {h:heb.alef+heb.shva+heb.waw+heb.dagesh,moon:1,dsc:"U WITH HAMZA ABOVE"},

    0x6c7: {h:heb.waw+heb.dagesh,dsc:"Persian/Uyghur U",href:"http://en.wikipedia.org/wiki/Uyghur_alphabet"},

    0x6D5: {h:heb.segol,opt:1,vowel:1,dsc:"Kurdish [æ]", href:"http://en.wikipedia.org/wiki/Near-open_front_unrounded_vowel"},

    0x649: {h:heb.yud,alif:true,maksura:true,moon:1,dsc:'אליף מקוצרת',href:"http://he.wikipedia.org/wiki/%D7%90%D7%9C%D7%99%D7%A3_%D7%9E%D7%A7%D7%A6%D7%95%D7%A8%D7%94"},  //
    0x6CC: {h:heb.yud,alif:true,maksura:true}, // pers
    0xfeef: {h:heb.yud,alif:true,maksura:true},
    0xfef0: {h:heb.yud,alif:true,maksura:true},

    0x64a: {h:heb.yud,moon:1,dsc:'יָאְ', yud:1, href:"http://he.wikipedia.org/wiki/%D9%8A"},
    0xfef1: {h:heb.yud, yud:1},
    0xfef2: {h:heb.yud, yud:1},
    0xfef3: {h:heb.yud, yud:1},
    0xfef4: {h:heb.yud, yud:1},
 //   0x6CC: {h:heb.yud}, // pers
    //
  //  0x6D2: {h:heb.yud,dsc:'ARABIC LETTER YEH BARREE'},
  //  0x6E6:  {h:heb.yud,dsc:'ARABIC SMALL YEH'},

    0x06CE:{h:heb.tzeyre,moon:1,opt:1,vowel:1, dsc:"Kurdish [e]", href:"http://en.wikipedia.org/wiki/Kurdish_alphabet"},

    0xfef5: {h:heb.lamed+heb.qamats+heb.alef+heb.shva,lamed_alif:1,sun:1,ligature:ar.lam+ar.alif_madda,dsc:'lam+alif madda'},  //
    0xfef6: {h:heb.lamed+heb.qamats+heb.alef+heb.shva,lamed_alif:1,ligature:ar.lam+ar.alif_madda},

    0xfef7: {h:heb.lamed+heb.shva+heb.alef+heb.patah,lamed_alif:1,sun:1, hamza_above:1,ligature:ar.lam+ar.alif_hamza_above,dsc:'lam+alif hamza above'},  //
    0xfef8: {h:heb.lamed+heb.shva+heb.alef+heb.patah,lamed_alif:1,hamza_above:1,ligature:ar.lam+ar.alif_hamza_above, with_hamza:'above'},

    0xfef9: {h:heb.lamed+heb.shva+heb.alef+heb.hiriq,lamed_alif:1 ,hamza_below:1,sun:1,ligature:ar.lam+ar.alif_hamza_below,dsc:'lam+alif hamza below'},  //
    0xfefa: {h:heb.lamed+heb.shva+heb.alef+heb.hiriq,lamed_alif:1, ligature:ar.lam+ar.alif_hamza_below},

    0xfefb: {h:heb.lamed+heb.alef,lamed_alif:1,dsc:'lam+alif', ligature:ar.lam+ar.alif},  //
    0xfefc: {h:heb.lamed+heb.alef,lamed_alif:1, ligature:ar.lam+ar.alif},


    0x660: {h:'0',nol:true},
    0x6F0: {h:'0',nol:true},
    0x661: {h:'1',nol:true},
    0x6F1: {h:'1',nol:true},
    0x662: {h:'2',nol:true},
    0x6F2: {h:'2',nol:true},
    0x663: {h:'3',nol:true},
    0x6F3: {h:'3',nol:true},
    0x664: {h:'4',nol:true},
    0x6F4: {h:'4',nol:true},
    0x665: {h:'5',nol:true},
    0x6F5: {h:'5',nol:true},
    0x666: {h:'6',nol:true},
    0x6F6: {h:'6',nol:true},
    0x667: {h:'7',nol:true},
    0x6F7: {h:'7',nol:true},
    0x668: {h:'8',nol:true},
    0x6F8: {h:'8',nol:true},
    0x669: {h:'9',nol:true},
    0x6F9: {h:'9',nol:true},

    0x64E: {h:heb.patah,fatha:1,vowel:1,opt:true,dsc:'fatha',href:"http://en.wikipedia.org/wiki/Arabic_diacritics#Fat.E1.B8.A5a"}, //
    0xFE76:{h:heb.patah,fatha:1,vowel:1,opt:true},
    0xFE77:{h:heb.patah,fatha:1,vowel:1,opt:true},
    0x618: {h:heb.patah,fatha:1,vowel:1,opt:true},

    0xFC60:{h:heb.patah+ar.shadda,fatha:1,shadda:1,vowel:1,opt:1,dsc:'fatha + shadda below'},
    0xFC62:{h:heb.hiriq+ar.shadda,kasrah:1,shadda:1,vowel:1,opt:1,dsc:'kasrah + shadda above'},

    0x654: {h:'',dsc:"ARABIC HAMZA ABOVE",opt:true,scpd:1},

    0x650: {h:heb.hiriq,vowel:1,opt:true,kasrah:1,dsc:'kasrah',href:"http://en.wikipedia.org/wiki/Arabic_diacritics#Kasra"},  //
    0xFE7a:{h:heb.hiriq,vowel:1,opt:true,kasrah:1},
    0xFE7b:{h:heb.hiriq,vowel:1,opt:true,kasrah:1},
    0x61A:{h:heb.hiriq,vowel:1,opt:true,kasrah:1},



    0x64F: {h:heb.kubuts,vowel:1,damma:1,opt:true,dsc:'damma',href:"http://en.wikipedia.org/wiki/Arabic_diacritics#.E1.B8.8Camma"}, //
    0xFE78: {h:heb.kubuts,vowel:1,damma:1,opt:true},
    0xFE79: {h:heb.kubuts,vowel:1,damma:1,opt:true},
    0x619: {h:heb.kubuts,vowel:1,damma:1,opt:true},

    0xFC61: {h:heb.kubuts+ar.shadda,opt:true,shadda:1,vowel:1,damma:1,dsc:"damma + shadda"},


    0x652: {h:heb.shva,vowel:1,opt:true,sukoon:1,dsc:'sukoon',href:"http://en.wikipedia.org/wiki/Arabic_diacritics#Suk.C5.ABn"}, //
    0xFE7e:{h:heb.shva,vowel:1,opt:true,sukoon:1},
    0xFE7f:{h:heb.shva,vowel:1,opt:true,sukoon:1},
    0x6E0:{h:heb.shva,vowel:1,opt:true,sukoon:1}, // ARABIC SMALL HIGH UPRIGHT RECTANGULAR ZERO
    0x6E1:{h:heb.shva,vowel:1,opt:true,sukoon:1},
    0x6df:{h:'',vowel:0,opt:true, a_dead_mother:1,  dsc:'Arabic Small High Rounded Zero', href: "https://en.wikipedia.org/wiki/Arabic_script_in_Unicode#mwC1Y"},


    0x670: {h:heb.qamats,vowel:1,alif:1,opt:1,dsc:'DAGGER ALIF',href:"http://en.wikipedia.org/wiki/Arabic_diacritics#Dagger_.CA.BCalif"},//

    0x653: {h:/*heb.qamats*/'',opt:true,madda_above:1,dsc:'ARABIC MADDAH ABOVE',scpd:1},
    0x6E4: {h:'',opt:true,madda_above:1,dsc:'ARABIC SMALL HIGH MADDA',scpd:1},



    0x617: {h:'\u0617',dsc:'ARABIC SMALL HIGH ZAIN',scpd:1}, //

    // tanwin
    0x64B: {h:heb.patah+heb.nun_sofit,vowel:1, opt:1, accusative:1, forward:true,dsc:'(/-an/) - accusative case',href:"http://en.wikipedia.org/wiki/%CA%BCI%CA%BBr%C4%81b#Accusative_case_.28al-man.E1.B9.A3.C5.ABb.2C_.D8.A7.D9.84.D9.85.D9.86.D8.B5.D9.88.D8.A8.29"},  //(/-an/) - accusative case, also serves as an adverbial marker.
    0xFE70:{h:heb.patah+heb.nun_sofit,vowel:1, opt:1, accusative:1, forward:true},
    0xFE71:{h:heb.patah+heb.nun_sofit,vowel:1, opt:1, accusative:1, forward:true},

    0x64C: {h:heb.kubuts+heb.nun_sofit,vowel:1, opt:1, forward:true,dsc:'(/-un/) - nominative case',href:"http://en.wikipedia.org/wiki/%CA%BCI%CA%BBr%C4%81b#Nominative_case_.28al-marf.C5.AB.E2.80.98.2C_.D8.A7.D9.84.D9.85.D8.B1.D9.81.D9.88.D8.B9.29"}, //ٌ(/-un/) - nominative case
    0xFE72:  {h:heb.kubuts+heb.nun_sofit,vowel:1, opt:1, forward:true},


    0x64D: {h:heb.hiriq+heb.nun_sofit,vowel:1,  opt:1,  forward:true,dsc:'(/-in/) - genitive case',href:"http://en.wikipedia.org/wiki/%CA%BCI%CA%BBr%C4%81b#Genitive_case_.28al-majr.C5.ABr.2C_.D8.A7.D9.84.D9.85.D8.AC.D8.B1.D9.88.D8.B1.29"}, //(/-in/) - genitive case
    0xFE74:{h:heb.hiriq+heb.nun_sofit,vowel:1,  opt:1, forward:true},

    0xFDF2: {h:heb.alef+heb.patah+heb.lamed+heb.lamed+heb.qamats+heb.hey+heb.dagesh}, // Allah


    0x61f:  {h:'?',nol:true},
    0x61b: {h:';',nol:true},
    0x60C: {h:',',nol:true},
    0x66A: {h:'%',nol:true},
    0x609: {h:'(1/1000)',nol:true},
    0x60a: {h:'(1/10000)',nol:true},
    0x600: {h:'#',nol:true},
    0x60B: {h:'AFN',nol:true}, // AFGHANI SIGN


    0x671: {h:'['+heb.alef+']', dsc:"ALIF WASLA",alif_wasla:1, href:"http://en.wikipedia.org/wiki/Arabic_diacritics#.CA.BCAlif_wa.E1.B9.A3la"}, // alif wasla
    0xFB50: {h:'['+heb.alef+']',alif_wasla:1},
    0xFB51: {h:'['+heb.alef+']',alif_wasla:1},

    0x651: {h:ar.shadda,shadda:1,opt:true}, // shadda
    0xFE7c: {h:'\uFE7c',opt:true},
    0xFE7d: {h:'\uFE7d',opt:true},

    0x6AD: {h:heb.nun+heb.geresh, dsc: 'ARABIC LETTER NG'},

    /////////////////////////////
    // Syriac characters
    0x710:{h:heb.alef,dsc:"ALAPH"},
    0x712:{h:heb.beth,beth:1,dsc:"BETH"},
    0x713:{h:heb.gimel,gamal:1,dsc:"GAMAL"},
    0x714:{h:heb.gimel,gamal:1,dsc:"GAMAL GARSHUNI"},
    0x715:{h:heb.daleth, daleth:1, dsc:"DALATH"},
    0x716:{h:heb.daleth, daleth:1, dsc:"DOTLESS DALATH"},
    0x717:{h:heb.hey, dsc:"HE"},
    0x718:{h:heb.waw,waw:1,dsc:"SYRIAC WAW"},
    0x719:{h:heb.zayn,dsc:"ZAIN"},
    0x71A:{h:heb.heth,dsc:"HETH"},
    0x71B:{h:heb.teth,dsc:"TETH"},
    0x71C:{h:heb.teth,dsc:"TETH GARSHUNI"},
    0x71D:{h:heb.yud,yud:1,dsc:"YUDH"},
    0x71E:{h:heb.yud+heb.hey,dsc:"YUDH HE"},
    0x71F:{h:heb.kaf,kaf:1,dsc:"KAPH"},
    0x720:{h:heb.lamed,dsc:"LAMADH"},
    0x721:{h:heb.mem,mem:1,dsc:"MIM"},
    0x722:{h:heb.nun,dsc:"NUN"},
    0x723:{h:heb.samekh,dsc:"SEMKATH"},
    0x724:{h:heb.samekh,dsc:"FINAL SEMKATH",scpd:1},
    0x725:{h:heb.ayn,dsc:"‘Ē"},
    0x726:{h:heb.pey,dsc:"PE"},
    0x727:{h:heb.pey,dsc:"REVERSED PE"},
    0x728:{h:heb.tsadi,dsc:"SADHE"},
    0x729:{h:heb.quf,dsc:"QAF"},
    0x72A:{h:heb.reysh,dsc:"RISH"},
    0x72B:{h:heb.shin,dsc:"SHIN"},
    0x72C:{h:heb.tab,dsc:"TAW"},
    0x72D:{h:heb.beth,dsc:"PERSIAN BHETH"},
    0x72E:{h:heb.gimel,dsc:"PERSIAN GHAMAL"},
    0x72F:{h:heb.daleth, dsc:"PERSIAN DHALATH"},
    0x74D:{h:heb.zayn,dsc:"ZAIN"},
    0x74E:{h:heb.kaf,dsc:"SOGDIAN KHAPH"},
    0x74F:{h:heb.pey,dsc:"SOGDIAN FE"},

    0x730:{h:heb.patah,fatha:true,vowel:1,opt:true,dsc:"SYRIAC PTHAHA ABOVE"},
    0x731:{h:heb.patah,fatha:true,vowel:1,opt:true,dsc:"SYRIAC PTHAHA BELOW"},
    0x732:{h:heb.patah,fatha:true,vowel:1,opt:true,dsc:"SYRIAC PTHAHA DOTTED "},

    0x733:{h:heb.qamats,/*qamats:true,*/vowel:1,opt:true,dsc:"SYRIAC ZQAPHA  ABOVE"},  // zqopho
    0x734:{h:heb.qamats,/*qamats:true,*/vowel:1,opt:true,dsc:"SYRIAC ZQAPHA  BELOW"},

    0x735:{h:heb.qamats,/*qamats:true,*/vowel:1,opt:true,ZQAPHA_DOTTED:1,dsc:"SYRIAC ZQAPHA  DOTTED"},

    0x738:{h:/*heb.hiriq*/heb.segol,vowel:1,opt:true,dsc:"RBASA ARRIKA" /*  "זלמא פשיקא"    */,href:"http://en.wikipedia.org/wiki/Syriac_alphabet#Forms_of_the_Syriac_alphabet"},
    //0x308:{h:heb.segol,vowel:1,opt:true}, // COMBINING DIAERESIS

    0x739:{h:heb.tzeyre,vowel:1,opt:true,dsc:"SYRIAC DOTTED ZLAMA ANGULAR"},
    //0x707:{h:heb.tzeyre,vowel:1,opt:true},

    0x73A:{h:heb.hiriq,vowel:1,opt:true,dsc:"SYRIAC HBASA ABOVE"},
    0x73B:{h:heb.hiriq,vowel:1,opt:true,dsc:"SYRIAC HBASA BELOW"},
    0x73C:{h:heb.rafe,antidagesh:1,opt:1,dsc:"SYRIAC HBASA-ESASA DOTTED"},/*heb.hiriq,vowel:1*/

    0x73D:{h:/*heb.waw+heb.dagesh*/heb.kubuts,vowel:1,opt:true,	dsc:"SYRIAC ESASA ABOVE", damma:1},
    0x73E:{h:/*heb.waw+heb.dagesh*/heb.kubuts,vowel:1,opt:true,	dsc:"SYRIAC ESASA BELOW", damma:1},

    0x736:{h:heb.tzeyre,vowel:1,opt:true,	dsc:"SYRIAC RBASA ABOVE"},
    0x737:{h:heb.tzeyre,vowel:1,opt:true,	dsc:"SYRIAC RBASA BELOW"},
    0x73F:{h:heb.holam,vowel:1,opt:true,  dsc:"SYRIAC RWAHA"},

    0x749:{h:'\u0749',opt:1,dsc:'a music mark',scpd:1},
    0x748:{h:'[ ]',opt:1,dsc:'indication of a silent letter',silent_letter:1, marhetana_or_mtalqana:1},
    0x747:{h:'[ ]',opt:1,dsc:'indication of a silent letter',silent_letter:1, marhetana_or_mtalqana:1},

    0x740:{h:"",opt:1,dsc:"SYRIAC FEMININE DOT"},

    0x741:{h:heb.dagesh,opt:1,dagesh:1,dsc:'SYRIAC QUSHSHAYA -- indicates a plosive pronunciation'},
    0x742:{h:heb.rafe,opt:1,antidagesh:1,dsc:'SYRIAC RUKKAKHA -- indicates an aspirated (spirantized) pronunciation'}, // antidagesh
    0x307:{h:'',opt:1,dsc:'COMBINING DOT ABOVE'},
    0x323:{h:heb.rafe,opt:1,antidagesh:1,dsc:'COMBINING DOT BELOW'}, // antidagesh
    0x308:{h:heb.tzeyre,opt:1,syame:1,dsc:'Syriac Syame -- the plurality marker',
      href:"http://books.google.co.il/books?id=B8iB74qClQcC&pg=PA160&lpg=PA160&dq=syame+syriac&source=bl&ots=amHcl2oXpQ&sig=HToDKMWfWPSowqsU2BMD1JZUoW4&hl=en&ei=sj0SS-e_MOOfjAeQr6nRAw&sa=X&oi=book_result&ct=result&resnum=1&ved=0CAgQ6AEwAA#v=onepage&q=syame%20syriac&f=false"
    },
    0x304:{h:'[ ]',opt:1,dsc:'COMBINING MACRON -- indication of a silent letter',silent_letter:1},
    0x330:{h:'\u0330',geresh:1,opt:1,dsc:'COMBINING TILDE BELOW -- geresh'}, // shows that gimel is jim, kaf is ch "маджлияна"
    0x32E:{h:heb.rafe, opt:1,dsc:'This is a mark used in late and modern East Syriac texts, as well as Swadaya, to indicate a fricative pe', href:"http://www.bethmardutho.org/unicode/character/#misc"},

    0x707:{h:",",opt:1, nol:1,dsc:'SYRIAC COLON SKEWED RIGHT'},

   /////////////////////////////


    0x640: {h:'',opt:true}, // simply horizonal line,
    0x6db: {h:'',opt:true}, // ARABIC SMALL HIGH THREE DOTS
    0x6Ea: {h:'',opt:true}, //ARABIC EMPTY CENTRE LOW STOP
    0x6Eb: {h:'',opt:true}, //ARABIC EMPTY CENTRE HIGH STOP
    0x6EC: {h:'',opt:true}, //ARABIC ROUNDED HIGH STOP WITH FILLED CENTRE
    0x610: {h:'\u0610'}, // ARABIC SIGN SALLALLAHOU ALAYHE WASSALLAM  “may God’s peace and blessings be upon him”

    // Ethiopic block

     0x1369:{h:'1',gnum:1,nol:true,href:'http://en.wikipedia.org/wiki/Ge%27ez_alphabet#Numerals'},
     0x136a:{h:'2',gnum:2,nol:true},
     0x136b:{h:'3',gnum:3,nol:true},
     0x136c:{h:'4',gnum:4,nol:true},
     0x136d:{h:'5',gnum:5,nol:true},
     0x136e:{h:'6',gnum:6,nol:true},
     0x136f:{h:'7',gnum:7,nol:true},
     0x1370:{h:'8',gnum:8,nol:true},
     0x1371:{h:'9',gnum:9,nol:true},

     0x1372:{h:'10',gnum:10,nol:true},
     0x1373:{h:'20',gnum:20,nol:true},
     0x1374:{h:'30',gnum:30,nol:true},
     0x1375:{h:'40',gnum:40,nol:true},
     0x1376:{h:'50',gnum:50,nol:true},
     0x1377:{h:'60',gnum:60,nol:true},
     0x1378:{h:'70',gnum:70,nol:true},
     0x1379:{h:'80',gnum:80,nol:true},
     0x137a:{h:'90',gnum:90,nol:true},

     0x137b:{h:'100',gnum:100,nol:true},
     0x137c:{h:'10000',gnum:10000,nol:true,dsc:'\u12a5\u120d\u134d',href:"http://www.geez.org/Numerals/NumberSamples.html"},

     ///////////////////////////////

	//	alef:   '\u10900', //	PHOENICIAN LETTER ALF
     0x10900: {h:heb.alef},
	//	beth:   '\u10901', //	PHOENICIAN LETTER BET
     0x10901: {h:heb.beth},
	//	gimel:  '\u10902', //	PHOENICIAN LETTER GAML
     0x10902: {h:heb.gimel},
	//	daleth: '\u10903', //	PHOENICIAN LETTER DELT
     0x10903: {h:heb.daleth},
	//	hey:    '\u10904', //	PHOENICIAN LETTER HE
     0x10904: {h:heb.hey},
	//	waw:    '\u10905', //	PHOENICIAN LETTER WAU
     0x10905: {h:heb.waw},
	//	zayn:   '\u10906', //	PHOENICIAN LETTER ZAI
     0x10906: {h:heb.zayn},
	//	heth:      '\u10907', //	PHOENICIAN LETTER HET
     0x10907: {h:heb.heth},
	//	teth:      '\u10908', //	PHOENICIAN LETTER TET
     0x10908: {h:heb.teth},
	//	yud:       '\u10909', //	PHOENICIAN LETTER YOD
     0x10909: {h:heb.yud},
	//	kaf:       '\u1090A', //	PHOENICIAN LETTER KAF
     0x1090a: {h:heb.kaf},
	//	lamed: '\u1090B', //	PHOENICIAN LETTER LAMD
     0x1090b: {h:heb.lamed},
	//	mem: '\u1090C', //	PHOENICIAN LETTER MEM
     0x1090c: {h:heb.mem},
	//	nun: '\u1090D', //	PHOENICIAN LETTER NUN
     0x1090d: {h:heb.nun},
	//	samekh: '\u1090E', //	PHOENICIAN LETTER SEMK
     0x1090e: {h:heb.samekh},
	//	ayn: '\u1090F', //	PHOENICIAN LETTER AIN
     0x1090f: {h:heb.ayn},
	//	pey: '\u10910', //	PHOENICIAN LETTER PE
     0x10910: {h:heb.pey},
	//	tsadi: '\u10911', //	PHOENICIAN LETTER SADE
     0x10911: {h:heb.tsadi},
	//	quf:   '\u10912', //	PHOENICIAN LETTER QOF
     0x10912: {h:heb.quf},
	//	reysh: '\u10913', //	PHOENICIAN LETTER ROSH
     0x10913: {h:heb.reysh},
	//	shin: '\u10914', //	PHOENICIAN LETTER SHIN
     0x10914: {h:heb.shin},
	//	tab: '\u10915', //	PHOENICIAN LETTER TAU
     0x10915: {h:heb.tab},
     //====
     0x10916: {h:'1',nol:true},
     0x10917: {h:'10',nol:true},
     0x10918: {h:'20',nol:true},
     0x10919: {h:'100',nol:true},
     0x1091a: {h:'2',nol:true},
     0x1091b: {h:'3',nol:true},
     // Imperial aramaic
     0x10840: {h:heb.alef},  //	IMPERIAL ARAMAIC LETTER ALEPH
     0x10841: {h:heb.beth},  //	IMPERIAL ARAMAIC LETTER BETH
     0x10842: {h:heb.gimel}, //	IMPERIAL ARAMAIC LETTER GIMEL
     0x10843: {h:heb.daleth},//	IMPERIAL ARAMAIC LETTER DALETH
     0x10844: {h:heb.hey},   // IMPERIAL ARAMAIC LETTER HE
     0x10845: {h:heb.waw},  //	IMPERIAL ARAMAIC LETTER WAW
     0x10846: {h:heb.zayn}, //	IMPERIAL ARAMAIC LETTER ZAYIN
     0x10847: {h:heb.heth}, //	IMPERIAL ARAMAIC LETTER HETH
     0x10848: {h:heb.teth}, //	IMPERIAL ARAMAIC LETTER TETH
     0x10849: {h:heb.yud},  //	IMPERIAL ARAMAIC LETTER YODH
     0x1084A: {h:heb.kaf},	//  IMPERIAL ARAMAIC LETTER KAPH
     0x1084B: {h:heb.lamed},//	IMPERIAL ARAMAIC LETTER LAMEDH
     0x1084C: {h:heb.mem},	//  IMPERIAL ARAMAIC LETTER MEM
     0x1084D: {h:heb.nun},	//  IMPERIAL ARAMAIC LETTER NUN
     0x1084E: {h:heb.samekh},//	IMPERIAL ARAMAIC LETTER SAMEKH
     0x1084F: {h:heb.ayn},	//  IMPERIAL ARAMAIC LETTER AYIN
     0x10850: {h:heb.pey},	//  IMPERIAL ARAMAIC LETTER PE
     0x10851: {h:heb.tsadi},//	IMPERIAL ARAMAIC LETTER SADHE
     0x10852: {h:heb.quf}, //	IMPERIAL ARAMAIC LETTER QOPH
     0x10853: {h:heb.reysh},//	IMPERIAL ARAMAIC LETTER RESH
     0x10854: {h:heb.shin}, //	IMPERIAL ARAMAIC LETTER SHIN
     0x10855: {h:heb.tab}, //	IMPERIAL ARAMAIC LETTER TAW
     //0x10857	IMPERIAL ARAMAIC SECTION SIGN
     0x10858: {h:'1',nol:true},	//IMPERIAL ARAMAIC NUMBER ONE
     0x10859: {h:'2',nol:true},	//IMPERIAL ARAMAIC NUMBER TWO
     0x1085A: {h:'3',nol:true},	//IMPERIAL ARAMAIC NUMBER THREE
     0x1085B: {h:'10',nol:true},	//IMPERIAL ARAMAIC NUMBER TEN
     0x1085C: {h:'20',nol:true},	//IMPERIAL ARAMAIC NUMBER TWENTY
     0x1085D: {h:'100',nol:true},	//IMPERIAL ARAMAIC NUMBER ONE HUNDRED
     0x1085E: {h:'1000',nol:true},	//IMPERIAL ARAMAIC NUMBER ONE THOUSAND
     0x1085F:{h:'10000',nol:true},	//IMPERIAL ARAMAIC NUMBER TEN THOUSAND
};
/*
for (let [key, value]  of Object.entries(transTable)) {
   value.key=key;
}
*/

var arabPrepositions = [
   "مِنَ",
   "فِي",
   "عَلَى",
   "إِلَى",
];




function isGeezDigit(c) {
     c=charcode(c);
     var t=transTable[c];
     return t&&t.gnum;
}

function fillMappingTable() {
    var prevHeb='';
    for (var i in transTable) {
        let t = transTable[i];
        if (t.alef&&!(t.hamza_above||t.hamza_above||t.alif_madda)) {
           t.simpleAlif = true;
        }
        if (t.h && !t.scpd) {
            var c = String.fromCodePoint(i), h = t.h, dsc = t.dsc, href = t.href;
            if ((c != h && prevHeb != h) || dsc) {
                if (!dsc) dsc = '\u00A0'; // nbsp
                if (href) dsc = html.createElement({
                    tag: 'span',
                    style: 'font-size:13pt;',
                    _attr: {
                        'class': 'link',
                        url: href
                    },
                    add: dsc
                });

                var tr = html.createElement({
                    tag: 'tr',
                    add: [
                        {
                            tag: 'td',
                            _attr: {
                                'class': 'mytd',
                            },
                            add: c
                        },
                        {
                            tag: 'td',
                            _attr: {
                                'class': 'mytd',
                            },
                            add: h
                        },
                        {
                            tag: 'td',
                            style: 'font-size:13pt',
                            add: dsc
                        }
                    ]
                });

                if (t.moon || t.sun) {
                    tr.appendChild(
                        html.createElement({
                            tag: 'td',
                            add: {
                                tag: 'span',
                                style: 'font-size:11pt;',
                                _attr: {
                                    'class': 'link',
                                    url: 'http://he.wikipedia.org/wiki/%D7%90%D7%95%D7%AA%D7%99%D7%95%D7%AA_%D7%A9%D7%9E%D7%A9_%D7%95%D7%99%D7%A8%D7%97'
                                },
                                add: (t.moon ? '\u263D' : '\u2609')
                            }
                        })
                    );
                }

                html.insertHere(tr);

                prevHeb = h;
            }
        }
    }
}

export {
  allHejazi, anyHeb, anyHejazi, anyRus, anySemitic, anySyr,
  anyTransliterable, ar, ar_expantion, calcTextMetrics, et,
  fillMappingTable, heb, heb2lat_tab, hebLetters, isApostrophe,
  isCombiningDiacriticalMark, isGeezDigit, isGeneralPunctuation,
  isHeb, isSyr, isUnicodeLetters, isWordLetter, patchHebTransTab,
  syr, transTable, arabPrepositions
};
