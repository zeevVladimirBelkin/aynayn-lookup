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
const ONSETS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const CODAS = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const CLUSTERS = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ',
  ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ'
};
const YALE_CONSONANTS = 'k kk n t tt l m p pp s ss ng c cc ch kh th ph h'.split(' ');
const RR_ONSETS = 'g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' ');
const MR_ONSETS = "k kk n t tt r m p pp s ss  ch tch ch' k' t' p' h".split(' ');
const KONTSEVICH_ONSETS = 'к кк н т тт р м п пп с сс  ч чч чх кх тх пх х'.split(' ');
const YALE_VOWELS = 'a ay ya yay e ey ye yey o wa way oy yo wu we wey wi yu u uy i'.split(' ');
const RR_VOWELS = 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ');
const MR_VOWELS = 'a ae ya yae ŏ e yŏ ye o wa wae oe yo u wŏ we wi yu ŭ ŭi i'.split(' ');
const KONTSEVICH_VOWELS = 'а э я йя о е ё йе о ва вэ ве ё у во ве ви ю ы ый и'.split(' ');
const FINAL_SOUND = ' ㄱㄱㄱㄴㄴㄴㄷㄹㄱㅁㄹㄹㄹㅂㄹㅁㅂㅂㄷㄷㅇㄷㄷㄱㄷㅂㄷ';
const FINAL_LATIN = { ' ': '', ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };
const FINAL_CYRILLIC = { ' ': '', ㄱ: 'к', ㄴ: 'н', ㄷ: 'т', ㄹ: 'ль', ㅁ: 'м', ㅂ: 'п', ㅇ: 'н' };
const PHONETIC_SYSTEMS = {
  rr: { onsets: RR_ONSETS, vowels: RR_VOWELS, finals: FINAL_LATIN },
  mr: { onsets: MR_ONSETS, vowels: MR_VOWELS, finals: FINAL_LATIN },
  kontsevich: { onsets: KONTSEVICH_ONSETS, vowels: KONTSEVICH_VOWELS, finals: FINAL_CYRILLIC }
};
const ASPIRATED = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const NASALIZED = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };
const MR_VOICED = { ㄱ: 'g', ㄷ: 'd', ㅂ: 'b', ㅈ: 'j' };
const KONTSEVICH_VOICED = { ㄱ: 'г', ㄷ: 'д', ㅂ: 'б', ㅈ: 'дж' };

// These compound boundaries and pronunciations are not recoverable from jamo alone.
const COMPOUND_READINGS = {
  꽃잎: '꼰닙', 깻잎: '깬닙', 나뭇잎: '나문닙', 솜이불: '솜니불',
  학여울: '항녀울', 알약: '알략', 물엿: '물렫', 신문로: '신문노', 겉옷: '거돋'
};
const RR_WRITTEN_H = new Set(['묵호', '집현전']);

function decomposeSyllable(character) {
  const offset = character.charCodeAt(0) - 0xac00;
  return {
    onset: ONSETS[Math.floor(offset / 588)],
    vowel: VOWELS[Math.floor(offset / 28) % 21],
    coda: CODAS[offset % 28]
  };
}

function spellVowel(vowel, table, useBarredI) {
  if (useBarredI && vowel === 'ㅡ') return 'ɨ';
  if (useBarredI && vowel === 'ㅢ') return table === YALE_VOWELS ? 'ɨy' : 'ɨi';
  return table[VOWELS.indexOf(vowel)];
}

function yaleConsonants(jamo) {
  return Array.from(CLUSTERS[jamo] ?? jamo, letter => YALE_CONSONANTS[ONSETS.indexOf(letter)]).join('');
}

function spellYale(syllables, useBarredI) {
  return syllables.map(({ onset, vowel, coda }, index) => {
    const initial = onset === 'ㅇ' ? '' : yaleConsonants(onset);
    const medial = vowel === 'ㅜ' && 'ㅁㅂㅃㅍ'.includes(onset) ? 'u' : spellVowel(vowel, YALE_VOWELS, useBarredI);
    const previousCoda = syllables[index - 1]?.coda ?? ' ';
    const junction = yaleConsonants(previousCoda).slice(-1) + initial;
    // Keep a written coda distinct from a following onset or a single digraph.
    const separatesCoda = onset === 'ㅇ' && !' ㅇ'.includes(previousCoda) ||
      /^(?:kk|tt|pp|ss|cc|kh|th|ph|ch)$/.test(junction) && initial.length === 1;
    return (separatesCoda ? '.' : '') + initial + medial + yaleConsonants(coda);
  }).join('');
}

function finalSound(coda) {
  return FINAL_SOUND[CODAS.indexOf(coda)];
}

function applySoundChanges(syllables, word, keepWrittenH) {
  for (let index = 0; index < syllables.length - 1; index++) {
    const left = syllables[index];
    const right = syllables[index + 1];
    if (left.coda === ' ') continue;
    const cluster = CLUSTERS[left.coda];
    const last = cluster?.[1] ?? left.coda;
    const first = cluster?.[0] ?? ' ';

    if (right.onset === 'ㅇ') {
      if (last !== 'ㅇ') {
        left.coda = first;
        right.onset = last === 'ㅎ' ? 'ㅇ' : last;
        if (right.vowel === 'ㅣ') {
          if (last === 'ㄷ') right.onset = 'ㅈ';
          if (last === 'ㅌ') right.onset = 'ㅊ';
        }
      }
      continue;
    }

    if (last === 'ㅎ' && Object.hasOwn(ASPIRATED, right.onset)) {
      left.coda = first;
      right.onset = ASPIRATED[right.onset];
      continue;
    }
    if (last === 'ㅎ' && right.onset === 'ㅅ') {
      left.coda = first;
      right.tenseS = true;
      continue;
    }
    if (last === 'ㅎ' && first === ' ' && right.onset === 'ㄴ') {
      left.coda = 'ㄴ';
      continue;
    }
    if (!keepWrittenH && right.onset === 'ㅎ') {
      const aspirated = ASPIRATED[last] ?? ASPIRATED[finalSound(last)];
      if (aspirated) {
        left.coda = first;
        right.onset = aspirated === 'ㅌ' && right.vowel === 'ㅣ' ? 'ㅊ' : aspirated;
        continue;
      }
    }

    let coda = finalSound(left.coda);
    if (left.coda === 'ㄼ' && word[index] === '밟') coda = 'ㅂ';
    if (left.coda === 'ㄺ' && right.onset === 'ㄱ' && '갉긁늙맑묽밝붉얽읽'.includes(word[index])) coda = 'ㄹ';
    if ((right.onset === 'ㄹ' && 'ㄴㄹ'.includes(coda)) || (right.onset === 'ㄴ' && coda === 'ㄹ')) {
      coda = right.onset = 'ㄹ';
    } else {
      if (right.onset === 'ㄹ') right.onset = 'ㄴ';
      if (right.onset === 'ㄴ' || right.onset === 'ㅁ') coda = NASALIZED[coda] ?? coda;
    }
    left.coda = coda;
  }
}

function spellKontsevich({ onset, vowel, coda, tenseS }, index, syllables) {
  const previous = syllables[index - 1]?.coda;
  const next = syllables[index + 1];
  let initial = KONTSEVICH_ONSETS[ONSETS.indexOf(onset)];
  let medial = KONTSEVICH_VOWELS[VOWELS.indexOf(vowel)];
  let final = FINAL_CYRILLIC[finalSound(coda)];
  if (index > 0 && ' ㄴㄹㅁㅇ'.includes(previous)) initial = KONTSEVICH_VOICED[onset] ?? initial;
  if (onset === 'ㄹ' && previous === 'ㄹ') initial = 'л';
  if (tenseS) initial = 'сс';
  if (vowel === 'ㅢ' && (index > 0 || onset !== 'ㅇ')) medial = 'и';
  if (vowel === 'ㅖ' && (onset !== 'ㅇ' || previous === 'ㅇ')) medial = 'е';
  if (coda === 'ㄹ' && next?.onset === 'ㄹ') final = 'л';
  if (coda === 'ㄹ' && next?.onset === 'ㅎ') final = 'р';
  if (coda === 'ㅇ' && next?.onset === 'ㅇ' && 'ㅑㅒㅕㅖㅛㅠㅣ'.includes(next.vowel)) final = 'нъ';
  return initial + medial + final;
}

function readWord(word, system, useBarredI) {
  const pronunciation = COMPOUND_READINGS[word] ?? word;
  const syllables = Array.from(pronunciation, decomposeSyllable);
  applySoundChanges(syllables, pronunciation, system === 'rr' && RR_WRITTEN_H.has(word));
  if (system === 'kontsevich') return syllables.map(spellKontsevich).join('');

  const { onsets, vowels, finals } = PHONETIC_SYSTEMS[system];
  return syllables.map(({ onset, vowel, coda, tenseS }, index) => {
    const previous = syllables[index - 1]?.coda;
    const liquid = onset === 'ㄹ' && previous === 'ㄹ';
    let initial = onsets[ONSETS.indexOf(onset)];
    let medial = spellVowel(vowel, vowels, useBarredI);
    let final = finals[finalSound(coda)];
    if (liquid) initial = 'l';
    if (system === 'mr') {
      // MR represents voicing after vowels and sonorants and disambiguates n+g.
      if (index > 0 && ' ㄴㄹㅁㅇ'.includes(previous)) initial = MR_VOICED[onset] ?? initial;
      if (previous === 'ㄴ' && initial === 'g') initial = "'g";
      if (onset === 'ㅅ' && vowel === 'ㅟ') initial = 'sh';
      if ('ㅅㅆㅈㅉㅊ'.includes(onset) && medial.startsWith('y')) medial = medial.slice(1);
      if (vowel === 'ㅢ' && !'ㅇㅎ'.includes(onset)) medial = 'i';
      if (tenseS) initial = 'ss';
      if (final === 't' && 'ㅅㅆ'.includes(syllables[index + 1]?.onset ?? ' ')) final = 's';
      const previousVowel = syllables[index - 1]?.vowel;
      if (vowel === 'ㅔ' && onset === 'ㅇ' && (index === 0 || previous === ' ' && 'ㅏㅗ'.includes(previousVowel))) medial = 'ë';
    }
    return initial + medial + final;
  }).join('');
}

function standaloneJamo(character, system, useBarredI) {
  const inputCode = character.charCodeAt(0);
  const compatible = inputCode >= 0xffa1 && inputCode <= 0xffbe ?
    String.fromCharCode(inputCode - 0xffa1 + 0x3131) : character;
  const code = compatible.normalize('NFKC').charCodeAt(0);
  if (code >= 0x1161 && code <= 0x1175) {
    const vowels = system === 'yale' ? YALE_VOWELS : PHONETIC_SYSTEMS[system].vowels;
    return spellVowel(VOWELS[code - 0x1161], vowels, useBarredI && system !== 'kontsevich');
  }
  const trailing = code >= 0x11a8 && code <= 0x11c2;
  // Some compatibility cluster letters normalize to historical onsets.
  const consonant = CLUSTERS[compatible] ? compatible : trailing ? CODAS[code - 0x11a7] : ONSETS[code - 0x1100];
  if (!consonant) return character;
  if (system === 'yale') return yaleConsonants(consonant);
  const { onsets, finals } = PHONETIC_SYSTEMS[system];
  if (trailing || consonant === 'ㅇ' || Object.hasOwn(CLUSTERS, consonant)) return finals[finalSound(consonant)];
  return onsets[ONSETS.indexOf(consonant)];
}

export function transliterateKorean(text, preferences = {}) {
  if (preferences.translitKorean === false) return text;
  const mode = preferences.koreanTransliterationMode;
  const system = Object.hasOwn(PHONETIC_SYSTEMS, preferences.koreanPhoneticSystem) ? preferences.koreanPhoneticSystem : 'mr';
  const useBarredI = preferences.koreanUseBarredI === true;
  return text.replace(/\p{Script=Hangul}+/gu, run => run.normalize('NFC').replace(
    /[가-힣]+|[ᄀ-하-ᅵᆨ-ᇂㄱ-ㅣ\uffa1-\uffdc]/gu, word => {
      let spell, read;
      if (/^[가-힣]/u.test(word)) {
        if (mode !== 'phonetic') spell = spellYale(Array.from(word, decomposeSyllable), useBarredI);
        if (mode !== 'yale') read = readWord(word, system, useBarredI);
      } else {
        if (mode !== 'phonetic') spell = standaloneJamo(word, 'yale', useBarredI);
        if (mode !== 'yale') read = standaloneJamo(word, system, useBarredI);
      }
      if (spell === undefined || spell === read) return read;
      return read === undefined ? spell : spell + ':' + read;
    }));
}
