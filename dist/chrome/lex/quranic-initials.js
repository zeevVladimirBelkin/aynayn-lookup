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

// The attested initial groups, rather than arbitrary Arabic abbreviations:
// https://corpus.quran.com/java/example/chapterinitialsexample.jsp
const initialGroups = new Set('الم المص الر المر كهيعص طه طسم طس يس ص حم عسق ق ن'.split(' '));
const letterNames = {
    ا: 'أَلِف', ل: 'لَام', م: 'مِيم', ص: 'صَاد', ر: 'رَا', ك: 'كَاف', ه: 'هَا',
    ي: 'يَا', ع: 'عَيْن', ط: 'طَا', س: 'سِين', ح: 'حَا', ق: 'قَاف', ن: 'نُون'
};
const lengthenedNames = new Set('لمصكعسقن');

function isAlifLamMimOpening(word, context) {
    const parts = context?.textParts, index = context?.partIndex;
    if (!Array.isArray(parts) || !Number.isInteger(index) || parts[index]?.src !== word) return false;
    const unpointed = text => text.normalize('NFKC').replace(/[\p{M}ـ]/gu, '')
        .replace(/\p{Cf}/gu, character => character === '\u06DD' ? character : '').replace(/ٱ/gu, 'ا');
    let following = '';
    for (let cursor = index + 1; cursor < parts.length; cursor++) {
        following += unpointed(parts[cursor].src);
        if (/\p{L}/u.test(following)) break;
    }
    // Recognize this opening locally, not every ambiguous الم in the passage.
    const next = /^\s*(?:(﴿\s*[1١۱]\s*﴾|\u06DD\s*[1١۱])\s*)?ذلك(?:$|[^\p{L}])/u.exec(following);
    if (!next) return false;
    if (next[1]) return true;
    const previousWords = [];
    for (let cursor = index - 1; cursor >= 0 && previousWords.length < 4; cursor--) {
        if (parts[cursor].isword) previousWords.unshift(unpointed(parts[cursor].src));
    }
    return previousWords.join(' ') === 'بسم الله الرحمن الرحيم';
}

function readQuranicInitials(word, context = undefined) {
    // Read source evidence before ordinary article/wasla interpretation.
    // Bare forms such as الم and طه remain ambiguous outside Quranic context.
    if (!/[\u0653\u06E4]/u.test(word) && !context?.textParts) return null;
    const match = /^([\p{Cf}\p{P}]*)(.*?)([\u06D6-\u06DE\u06E9-\u06ED\p{Cf}\p{P}]*)$/u.exec(word);
    if (!match) return null;
    const [, prefix, body, suffix] = match;
    const letters = [];
    for (const character of body.normalize('NFKC')) {
        const letter = character === 'ٱ' ? 'ا' : character;
        if (Object.hasOwn(letterNames, letter)) {
            letters.push({ letter, maddah: false });
        } else if (character === 'ـ') {
            continue;
        } else if (letters.length && /[\u0653\u06E4]/u.test(character)) {
            letters.at(-1).maddah = true;
        } else if (letters.length && /[\u0652\u0670\u06E1]/u.test(character)) {
            continue;
        } else if (character === '\u0651' && letters.at(-1)?.letter === 'م') {
            // Lam/Seen followed by Meem may carry a recitation shadda.
            // It does not turn the initial into two letter names.
            continue;
        } else {
            // Short vowels, tanwin, hamza and other letters belong to words.
            return null;
        }
    }
    const group = letters.map(item => item.letter).join('');
    const marked = letters.some(item => item.maddah) &&
        letters.every(item => !lengthenedNames.has(item.letter) || item.maddah);
    if (!initialGroups.has(group) || !marked &&
        !(group === 'الم' && isAlifLamMimOpening(word, context))) return null;
    return { prefix, words: letters.map(item => item.maddah
        ? letterNames[item.letter].replace(/[اوي]/u, '$&\u06E4') : letterNames[item.letter]), suffix };
}

export { readQuranicInitials };
