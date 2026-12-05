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
// Entries may expand one Unicode shorthand into text from any script.
// These are the spacing Arabic honorific ligatures which have no Unicode
// compatibility decomposition.  The expansions retain their vocalization.
const INPUT_TEXT_EXPANSIONS = Object.freeze({
  // U+FBC3..U+FBD2
  "\uFBC3": "جَلَّ وَعَلَا",
  "\uFBC4": "دَامَتْ بَرَكَاتُهُمْ",
  "\uFBC5": "رَحْمَةُ ٱللَّهِ تَعَالَىٰ عَلَيْهِ",
  "\uFBC6": "رَحْمَةُ ٱللَّهِ تَعَالَىٰ عَلَيْهِمْ",
  "\uFBC7": "رَحْمَةُ ٱللَّهِ تَعَالَىٰ عَلَيْهِمَا",
  "\uFBC8": "رَحِمَهُمُ ٱللَّهُ تَعَالَىٰ",
  "\uFBC9": "رَحِمَهُمَا ٱللَّهُ",
  "\uFBCA": "رَحِمَهُمَا ٱللَّهُ تَعَالَىٰ",
  "\uFBCB": "رَضِيَ ٱللَّهُ تَعَالَىٰ عَنْهُمْ",
  "\uFBCC": "حَفِظَهُ ٱللَّهُ",
  "\uFBCD": "حَفِظَهُ ٱللَّهُ تَعَالَىٰ",
  "\uFBCE": "حَفِظَهُمُ ٱللَّهُ تَعَالَىٰ",
  "\uFBCF": "حَفِظَهُمَا ٱللَّهُ تَعَالَىٰ",
  "\uFBD0": "صَلَّى ٱللَّهُ تَعَالَىٰ عَلَيْهِ وَسَلَّمَ",
  "\uFBD1": "عَجَّلَ ٱللَّهُ فَرَجَهُ ٱلشَّرِيفَ",
  "\uFBD2": "عَلَيْهِ ٱلرَّحْمَةُ",

  // U+FD40..U+FD4F
  "\uFD40": "رَحِمَهُ ٱللَّهُ",
  "\uFD41": "رَضِيَ ٱللَّهُ عَنْهُ",
  "\uFD42": "رَضِيَ ٱللَّهُ عَنْهَا",
  "\uFD43": "رَضِيَ ٱللَّهُ عَنْهُمْ",
  "\uFD44": "رَضِيَ ٱللَّهُ عَنْهُمَا",
  "\uFD45": "رَضِيَ ٱللَّهُ عَنْهُنَّ",
  "\uFD46": "صَلَّى ٱللَّهُ عَلَيْهِ وَآلِهِ",
  "\uFD47": "عَلَيْهِ ٱلسَّلَامُ",
  "\uFD48": "عَلَيْهِمُ ٱلسَّلَامُ",
  "\uFD49": "عَلَيْهِمَا ٱلسَّلَامُ",
  "\uFD4A": "عَلَيْهِ ٱلصَّلَاةُ وَٱلسَّلَامُ",
  "\uFD4B": "قُدِّسَ سِرُّهُ",
  "\uFD4C": "صَلَّى ٱللَّهُ عَلَيْهِ وَآلِهِ وَسَلَّمَ",
  "\uFD4D": "عَلَيْهَا ٱلسَّلَامُ",
  "\uFD4E": "تَبَارَكَ وَتَعَالَىٰ",
  "\uFD4F": "رَحِمَهُمُ ٱللَّهُ",

  // U+FD90..U+FD91
  "\uFD90": "رَحْمَةُ ٱللَّهِ عَلَيْهِ",
  "\uFD91": "رَحْمَةُ ٱللَّهِ عَلَيْهَا",

  // U+FDC8..U+FDCF
  "\uFDC8": "رَحِمَهُ ٱللَّهُ تَعَالَىٰ",
  "\uFDC9": "رَضِيَ ٱللَّهُ تَعَالَىٰ عَنْهُ",
  "\uFDCA": "رَضِيَ ٱللَّهُ تَعَالَىٰ عَنْهَا",
  "\uFDCB": "رَضِيَ ٱللَّهُ تَعَالَىٰ عَنْهُمَا",
  "\uFDCC": "صَلَّى ٱللَّهُ عَلَيْهِ وَعَلَىٰ آلِهِ وَسَلَّمَ",
  "\uFDCD": "عَجَّلَ ٱللَّهُ تَعَالَىٰ فَرَجَهُ ٱلشَّرِيفَ",
  "\uFDCE": "كَرَّمَ ٱللَّهُ وَجْهَهُ",
  "\uFDCF": "سَلَامُهُ عَلَيْنَا",

  // U+FDFD..U+FDFF
  "\uFDFD": "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
  "\uFDFE": "سُبْحَانَهُ وَتَعَالَىٰ",
  "\uFDFF": "عَزَّ وَجَلَّ",

  // U+10ED1..U+10ED8
  "\u{10ED1}": "عَلَيْهَا ٱلصَّلَاةُ وَٱلسَّلَامُ",
  "\u{10ED2}": "عَلَيْهِمُ ٱلصَّلَاةُ وَٱلسَّلَامُ",
  "\u{10ED3}": "عَلَيْهِمَا ٱلصَّلَاةُ وَٱلسَّلَامُ",
  "\u{10ED4}": "قَدَّسَ ٱللَّهُ سِرَّهُ",
  "\u{10ED5}": "قُدِّسَ سِرُّهُمْ",
  "\u{10ED6}": "قُدِّسَ سِرُّهُمَا",
  "\u{10ED7}": "قُدِّسَتْ أَسْرَارُهُمْ",
  "\u{10ED8}": "نَوَّرَ ٱللَّهُ مَرْقَدَهُ"
});

export function preprocessInputText(text) {
  // Normalize only Arabic Presentation Forms-A/B, leaving other scripts and
  // ordinary Arabic combining sequences untouched. Spacing/medial vowel forms
  // use a space or tatweel as a glyph carrier; retain just their actual marks.
  let expanded = String(text || "").replace(/[\uFB50-\uFDFF\uFE70-\uFEFF]/gu,
    character => character.normalize("NFKC").replace(/^[ \u0640](?=\p{M})/u, ""));
  for (const [source, replacement] of Object.entries(INPUT_TEXT_EXPANSIONS)) {
    expanded = expanded.replaceAll(source, replacement);
  }
  return expanded;
}
