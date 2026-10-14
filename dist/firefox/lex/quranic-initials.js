/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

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
