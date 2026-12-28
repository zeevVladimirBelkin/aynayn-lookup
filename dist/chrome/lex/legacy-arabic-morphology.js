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
import { heb } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";
import { unimorphPluralRows } from "./semitic/lemma-data/unimorph-ar-plurals.js";

const YUD = 1, MAKSURA = 2;
const key = word => word.replace(/[يىی]$/, 'ى');
const wordSet = words => new Set(words.trim().split(/\s+/u).map(key));

const maksuraParticles = wordSet('إلى الى على حتى بلى أنى انى متى لدى');
// Unvocalized lexical exceptions, including feminine elatives (فُعْلَى),
// place nouns and common passive readings. Explicit marks take precedence.
const maksuraNouns = wordSet(`
    كبرى صغرى عظمى أولى اولى أخرى وسطى عليا سفلى قصوى دنيا مثلى فضلى
    مستشفى منتهى مبتغى منتدى ملتقى مأوى مرعى مسعى مقهى
    هدى فتى موسى عيسى يحيى مصطفى ذكرى بشرى حبلى سكرى جرحى مرضى
    قتلى موتى أسرى نجوى تقوى فتوى دعوى دعاوى شكاوى بلوى عدوى سلوى
`);
// A finite lexicon for common unmarked nisbas; arbitrary nouns cannot be
// identified as nisbas from their last letter alone.
const yudWords = wordSet(`
    في الذي التي اللاتي اللائي محامي مفتي
    عربي مصري سوري لبناني فلسطيني أردني عراقي سعودي يمني خليجي
    تونسي جزائري مغربي ليبي سوداني عماني قطري كويتي بحريني
    تركي عبري روسي إنجليزي انجليزي فرنسي ألماني الماني أمريكي امريكي
    أوروبي اوروبي آسيوي افريقي أفريقي صيني هندي إسلامي اسلامي
    علمي عملي رسمي وطني دولي سياسي اجتماعي اقتصادي تاريخي ثقافي دركي
`);
const pronounSuffixes = ['هما', 'كما', 'كم', 'كن', 'هم', 'هن', 'ها', 'نا', 'ه', 'ك'];
const punctuation = /^[\p{P}\p{Z}\p{S}\s]$/u;
const arabicLetter = /^[ء-غف-يٱ]$/u;
const formatControl = /^[\u061C\u200C-\u200F\u202A-\u202E\u2066-\u2069]$/u;
const articlePrefix = /^(?:أ)?(?:[وف])?(?:[بك]?ال|لل|آل)$/u;
const relativePronouns = new Set('الذي التي الذين اللذان اللذين اللتان اللتين اللاتي اللائي اللواتي'.split(' '));

function isSunLetter(record) {
    return Boolean(record && (record.attributes.sun || 'تثدذرزسشصضطظلن'.includes(record.letter)));
}

function wordCharacters(parsedWord) {
    const letters = Array.from(parsedWord, (character, index) => ({ character, index }))
        .filter(record => !formatControl.test(String(record.character)));
    while (letters.length && punctuation.test(String(letters.at(-1).character))) letters.pop();
    while (letters.length && punctuation.test(String(letters[0].character))) letters.shift();
    const records = letters.map(({ character, index }) => {
        // Compose hamza modifiers only. Standalone maddah is vowel elongation;
        // alif madda has already been resolved by the parser's composition policy.
        const combining = character.attributes.modifiers
            .filter(item => /^[\u0654-\u0655]$/u.test(item.character)).map(item => item.character).join('');
        return { character, index,
            letter: (String(character).normalize('NFKC') + combining).normalize('NFC')
                .replace('ی', 'ى').replace('ک', 'ك').replace('ٱ', 'ا'),
            attributes: character.attributes };
    });
    return records.every((record, index) => arabicLetter.test(record.letter) &&
        (index === records.length - 1 || !record.attributes.nol)) ? records : [];
}

function spelling(letters) {
    return letters.map(record => record.letter).join('');
}

function stemVariants(letters, includeFuture = false) {
    const text = spelling(letters);
    const starts = new Set([0]);
    if (text.startsWith('أ')) starts.add(1);
    for (const start of [...starts]) {
        if (/^[وف]/u.test(text.slice(start))) starts.add(start + 1);
    }
    if (includeFuture) {
        for (const start of [...starts]) {
            if (/^س[أنيت]/u.test(text.slice(start))) starts.add(start + 1);
        }
    }
    for (const start of [...starts]) {
        if (/^[بكل]/u.test(text.slice(start))) starts.add(start + 1);
    }
    for (const start of [...starts]) {
        if (text.startsWith('ال', start) || text.startsWith('لل', start) || text.startsWith('آل', start)) starts.add(start + 2);
    }
    return [...starts].filter(start => letters.length - start >= 2)
        .sort((a, b) => a - b).map(start => letters.slice(start));
}

function isRelativeCompound(text) {
    const bases = new Set([text.replace(/ى/g, 'ي')]);
    for (const base of [...bases]) if (base.startsWith('أ')) bases.add(base.slice(1));
    for (const base of [...bases]) if (/^[وف]/u.test(base)) bases.add(base.slice(1));
    for (const base of [...bases]) if (/^[بك]/u.test(base)) bases.add(base.slice(1));
    return [...bases].some(base => relativePronouns.has(base) ||
        (base.startsWith('لل') && (relativePronouns.has('ا' + base.slice(1)) ||
            relativePronouns.has('ال' + base.slice(1)))));
}

// Locate the written article independently of vocabulary/pattern coverage.
// Indices refer to parsed characters, not UTF-16 offsets or vowel positions.
function articleCandidatesFor(letters) {
    const text = spelling(letters);
    if (isRelativeCompound(text)) return [];
    const match = /^(?:أ)?(?:[وف])?(?:[بك]?ال|لل|آل)/u.exec(text);
    if (!match) return [];
    const prefix = match[0], end = prefix.length;
    const contracted = prefix.endsWith('لل');
    const alif = contracted ? null : letters[end - 2];
    if (alif && !prefix.endsWith('آل') && (alif.attributes.hamza_above || alif.attributes.hamza_below || alif.attributes.madda)) return [];
    const lam = letters[end - 1];
    // Hamzat al-wasl of the article has a fatha when pronounced initially.
    // In اِلتهاب / اُلعب the opening alif and lam belong to the lexical word.
    if (alif && ['i', 'u', '0'].includes(vowelName(alif.attributes))) return [];
    const lamVowel = vowelName(lam.attributes);
    const linkingKasra = lamVowel === 'i' && letters[end]?.letter === 'ا';
    const result = [];
    function add(stemOffset, sharedLam) {
        if (letters.length - stemOffset < 2) return;
        result.push({ prefix, stem: spelling(letters.slice(stemOffset)),
            alifIndex: alif?.index ?? -1, lamIndex: lam.index,
            stemIndex: letters[stemOffset].index, stemOffset,
            contracted, sharedLam, sunLetter: isSunLetter(letters[stemOffset]) });
    }
    if (!lam.attributes.shadda && (!lamVowel || lamVowel === '0' || linkingKasra)) add(end, false);
    // ل + ال + ليل may be written للّيل: the second lam also begins the stem.
    if (contracted && (lam.attributes.shadda || !lamVowel)) add(end - 1, true);
    return result;
}

function resolveArticle(candidates, analyses) {
    if (!candidates.length) return { hasArticle: false, article: null, articleCandidates: [] };
    const supported = analyses.filter(item => item.article).map(item => item.article);
    const independent = analyses.some(item => !item.article);
    const possible = [...new Map((supported.length ? supported : candidates)
        .map(item => [JSON.stringify(item), item])).values()];
    const hasArticle = independent ? null : true;
    // Several candidates may agree that an article is present but disagree
    // whether its lam also starts the stem. Return only their common facts.
    const article = hasArticle === true ? Object.fromEntries(Object.entries(possible[0])
        .map(([field, value]) => [field, possible.every(item => item[field] === value) ? value : null])) : null;
    return { hasArticle, article, articleCandidates: possible };
}

function markedReading(letters) {
    const attrs = letters.at(-1)?.attributes;
    const previous = letters.at(-2)?.attributes;
    if (!attrs) return 0;
    if (attrs.shadda || attrs.sukoon) return YUD;
    const modifiers = [...(previous?.modifiers || []), ...attrs.modifiers];
    if (modifiers.some(item => item.attributes?.accusative ||
        (item.attributes?.alif && item.attributes?.vowel))) return MAKSURA;
    if (previous?.last_vowel === heb.hiriq) return YUD;
    if (previous?.last_vowel === heb.patah) return MAKSURA;
    return 0;
}

function lexicalReading(variants) {
    for (const letters of variants) {
        const word = key(spelling(letters));
        if (maksuraParticles.has(word) || maksuraNouns.has(word)) return MAKSURA;
        if (yudWords.has(word)) return YUD;
    }
    for (const letters of variants) {
        // The vocalized feminine فُعْلَى template protects even unknown roots.
        if (letters.length === 4 && letters[0].attributes.damma &&
            letters[1].attributes.sukoon) return MAKSURA;
        // Form-I defective active participles: قاضي، داعي، راعي، باقي ...
        // Derived مُـ patterns are ambiguous without vowels or related forms.
        if (/^[ء-غف-ي]ا[ء-غف-ي]ى$/u.test(spelling(letters))) return YUD;
    }
    return 0;
}

// Index attested forms once per input, without inventing an inflection and
// assuming it is valid. A bit mask retains conflicting readings as ambiguous.
function buildFinalYudEvidence(words) {
    const evidence = new Map();
    function remember(letters, reading) {
        if (!reading || letters.length < 2) return;
        for (const variant of stemVariants(letters)) {
            const word = key(spelling(variant).replace(/ا$/, 'ى'));
            evidence.set(word, (evidence.get(word) || 0) | reading);
        }
    }
    for (const word of words) {
        const letters = wordCharacters(typeof word === "string" ? parseWord(word) : word);
        const text = spelling(letters);
        if (/[يى]$/u.test(text)) {
            remember(letters, text.endsWith('ي') ? YUD : markedReading(letters));
        }
        for (const suffix of pronounSuffixes) {
            if (!text.endsWith(suffix)) continue;
            const base = letters.slice(0, -suffix.length);
            const last = base.at(-1)?.letter;
            // هدى -> هداه, قاضي -> قاضيه. إلى/على/لدى are protected
            // separately: their suffixed forms also contain a yud.
            if (last === 'ا') remember(base, MAKSURA);
            else if (last === 'ي') remember(base, YUD);
        }
        for (const suffix of ['ان', 'ين']) {
            if (!text.endsWith(suffix)) continue;
            const base = letters.slice(0, -suffix.length);
            if (base.at(-1)?.letter !== 'ي') continue;
            // Both فَتَيَان and قَاضِيَان have ي: its preceding vowel,
            // not its mere presence, distinguishes their singular endings.
            const vowel = base.at(-2)?.attributes.last_vowel;
            if (vowel === heb.hiriq) remember(base, YUD);
            else if (vowel === heb.patah) remember(base, MAKSURA);
        }
    }
    return evidence;
}

const elatives = wordSet('كبرى صغرى عظمى أولى اولى أخرى وسطى عليا سفلى قصوى دنيا مثلى فضلى');
const places = wordSet('مستشفى منتهى منتدى ملتقى مأوى مرعى مسعى مقهى');
const functionYuds = wordSet('في الذي التي اللاتي اللائي');
// Common two-letter nouns cannot match a triliteral surface template.
const shortNouns = new Set('أب أخ أم يد دم فم'.split(' '));
const knownRoots = new Map(Object.entries({
    'قاضى': 'قضي', 'محامى': 'حمي', 'مفتى': 'فتي', 'مربى': 'ربو',
    'مستشفى': 'شفي', 'منتهى': 'نهي', 'هدى': 'هدي', 'فتى': 'فتي',
    'كبرى': 'كبر', 'عظمى': 'عظم', 'صغرى': 'صغر',
    'تاج': 'توج', // Cairo Arabic Academy, entry التاج (root توج).
    'دركى': 'درك'
}));

// Inherent gender is lexical: a consonantal pattern cannot supply it.
// This enriches successful noun analyses without restricting pattern matching.
const nounGenders = new Map([['شمس', 'feminine'], ['تاج', 'masculine'], ['بيت', 'masculine']]);
// Attested noun patterns can resolve article readings against speculative
// suffix splits (الركن must not turn into an invented verb الرك + ن).
const attestedNounPatterns = new Map([['ركن', 'فُعْل'], ['كتاب', 'فِعَال']]);

function vowelName(attrs) {
    const v = attrs.modifiers.findLast(item => item.attributes?.fatha ||
        item.attributes?.kasrah || item.attributes?.damma || item.attributes?.sukoon)?.attributes;
    return v?.fatha ? 'a' : v?.kasrah ? 'i' : v?.damma ? 'u' : v?.sukoon ? '0' : null;
}

// A written prefix is not a grammatical role. In particular, lam admits
// preposition, emphasis, purpose and imperative readings with different vowels.
// Segment indices refer to parser characters, including leading punctuation.
function prefixForms(letters, prefix) {
    const segments = [], source = letters.slice(0, prefix.length);
    let offset = 0;
    for (const [pattern, kind] of [[/^أ/u, 'interrogative'], [/^[وف]/u, 'conjunction']]) {
        if (!pattern.test(prefix.slice(offset))) continue;
        segments.push({ kind, letter: source[offset].letter, index: source[offset].index, vowel: 'fatha' });
        offset++;
    }
    if (prefix.slice(offset) === 'س') {
        const sin = source[offset];
        const vowel = vowelName(sin.attributes);
        if ((vowel && vowel !== 'a') || sin.attributes.shadda || sin.attributes.tanwin) return [];
        return [{ role: 'future', segments: [...segments,
            { kind: 'future', letter: 'س', index: sin.index, vowel: 'fatha' }] }];
    }
    const bound = /^[بكل]/u.test(prefix.slice(offset)) ? source[offset++] : null;
    const rest = prefix.slice(offset);
    if (rest && !/^(?:ال|آل|ل)$/u.test(rest)) return [];
    if (rest === 'ل' && bound?.letter !== 'ل') return [];
    const article = rest ? { kind: 'article', letter: 'ل', index: source.at(-1).index, text: rest } : null;
    let readings = bound?.letter === 'ل'
        ? [['preposition', 'kasrah'], ['emphasis', 'fatha'],
            ...(!rest ? [['purpose', 'kasrah'], ['imperative', 'kasrah'],
                ...(segments.some(segment => segment.kind === 'conjunction') ? [['imperative', 'sukoon']] : [])] : [])]
        : bound ? [['preposition', bound.letter === 'ب' ? 'kasrah' : 'fatha']] : [[null, null]];
    if (bound) {
        const actual = vowelName(bound.attributes);
        const names = { kasrah: 'i', fatha: 'a', sukoon: '0' };
        readings = readings.filter(([, vowel]) => (!actual || actual === names[vowel]) &&
            !(bound.attributes.shadda || bound.attributes.tanwin || bound.attributes.a_dead_mother ||
              bound.attributes.silent_letter));
    }
    return readings.map(([role, vowel]) => ({ role,
        segments: [...segments, ...(bound ? [{ kind: role, letter: bound.letter, index: bound.index, vowel }] : []),
            ...(article ? [article] : [])] }));
}

function hasAttestedNominalStem({ stem, grammar, evidence }) {
    const normalized = key(stem);
    return ['noun', 'adjective', 'participle', 'pronoun'].includes(grammar.pos) &&
        (evidence.includes('lexicon') || knownRoots.has(normalized) || nounGenders.has(normalized) ||
            attestedNounPatterns.has(normalized));
}

function withPrefixSegments(reading, form) {
    const attested = hasAttestedNominalStem(reading);
    return { ...reading, prefixSegments: form.segments.map(segment => segment.kind === 'preposition'
        ? { ...segment, confirmed: attested } : { ...segment }) };
}

// Template vowels are parsed by the same parser as the input.
function template(pattern, grammar, ending = null) {
    return { pattern, letters: wordCharacters(parseWord(pattern)), grammar, ending };
}
const nominalPatterns = [
    ['فَاعِل', 1, 'active'], ['مَفْعُول', 1, 'passive'],
    ['مُفَعِّل', 2, 'active'], ['مُفَعَّل', 2, 'passive'],
    ['مُفَاعِل', 3, 'active'], ['مُفَاعَل', 3, 'passive'],
    ['مُفْعِل', 4, 'active'], ['مُفْعَل', 4, 'passive'],
    ['مُتَفَعِّل', 5, 'active'], ['مُتَفَعَّل', 5, 'passive'],
    ['مُتَفَاعِل', 6, 'active'], ['مُتَفَاعَل', 6, 'passive'],
    ['مُنْفَعِل', 7, 'active'], ['مُنْفَعَل', 7, 'passive'],
    ['مُفْتَعِل', 8, 'active'], ['مُفْتَعَل', 8, 'passive'],
    ['مُسْتَفْعِل', 10, 'active'], ['مُسْتَفْعَل', 10, 'passive']
].map(([pattern, form, voice]) => template(pattern,
    { pos: 'participle', derivation: 'participle', form, voice, gender: 'masculine' }));
nominalPatterns.push(
    template('مَفْعِيّ', { pos: 'participle', derivation: 'participle', form: 1,
        voice: 'passive', gender: 'masculine' }, 'yud'),
    template('فُعْلَى', { pos: 'adjective', derivation: 'elative', gender: 'feminine' }, 'maksura'),
    ...['فَعْل', 'فُعْل', 'فِعْل', 'فِعَال'].map(pattern => template(pattern, { pos: 'noun' })),
    template('مَفْعَل', { pos: 'noun', derivation: 'place' }),
    template('مَفْعِل', { pos: 'noun', derivation: 'place' }),
    template('مَفْعَلَة', { pos: 'noun', derivation: 'place', gender: 'feminine' })
);
nominalPatterns.push(
    template('فَعْلَان', { pos: 'adjective', derivation: 'intensive', gender: 'masculine' }),
    { ...template('فَعْلَٰن', { pos: 'adjective', derivation: 'intensive', gender: 'masculine' }),
        pattern: 'فَعْلَان', superscriptAlef: true },
    template('فَعَلِيّ', { pos: 'adjective', derivation: 'nisba', gender: 'masculine' }, 'yud'),
    // Includes lexical initial ال in التزام / التهاب, not a definite article.
    template('اِفْتِعَال', { pos: 'noun', derivation: 'verbal-noun', form: 8 })
);
// Surface long-a pattern: the middle weak radical is absent from the spelling.
const hollowNounPattern = { ...template('فَال', { pos: 'noun' }), weakMiddle: true };

// Attested nominal readings, not guesses from four consonants alone.
// Cairo Arabic Academy: حمر / سود / أسد. أسود admits both black and lions.
const attestedNominalReadings = [
    { words: wordSet('أحمر أصفر أخضر أزرق أبيض أسمر أشقر أسود'),
        model: template('أَفْعَل', { pos: 'adjective', derivation: 'color', gender: 'masculine' }) },
    { words: wordSet('أعور أعرج أبكم'),
        model: template('أَفْعَل', { pos: 'adjective', derivation: 'defect', gender: 'masculine' }) },
    { words: wordSet('أكبر أصغر أكثر أفضل أحسن أقرب أبعد أجمل أقدم أحدث أطول أقصر'),
        model: template('أَفْعَل', { pos: 'adjective', derivation: 'elative', gender: 'masculine' }) },
    { words: wordSet('أسود'), root: 'أسد', lemma: 'أسد',
        model: template('فُعُول', { pos: 'noun', derivation: 'broken-plural', number: 'plural' }) },
    // Number is lexical: فِعَال also occurs in singular كِتَاب / جِدَار.
    // Cairo Arabic Academy, entries رجل / كتب; KSU, المثنى والجموع:
    // https://chss.ksu.edu.sa/ar/node/5255
    { words: wordSet('رجال'), lemma: 'رجل',
        model: template('فِعَال', { pos: 'noun', derivation: 'broken-plural', number: 'plural', gender: 'masculine' }) },
    { words: wordSet('رجال'), lemma: 'رجل',
        model: template('فُعَّال', { pos: 'noun', derivation: 'broken-plural', number: 'plural', gender: 'masculine' }) },
    // رَجَّال is also a singular foot soldier (Dozy, supplement, entry رجل).
    // https://arabiclexicon.hawramani.com/رجل/
    { words: wordSet('رجال'),
        model: template('فَعَّال', { pos: 'noun', number: 'singular', gender: 'masculine' }) },
    { words: wordSet('كتب'), lemma: 'كتاب',
        model: template('فُعُل', { pos: 'noun', derivation: 'broken-plural', number: 'plural' }) },
    { words: wordSet('كتب'),
        model: template('فَعْل', { pos: 'noun', derivation: 'verbal-noun', number: 'singular' }) },
    { words: wordSet('مساجد'), lemma: 'مسجد',
        model: template('مَفَاعِل', { pos: 'noun', derivation: 'broken-plural', number: 'plural', declension: 'diptote' }) }
];

const perfectPatterns = [
    ['فَعَل', 1, 'active'], ['فَعِل', 1, 'active'], ['فَعُل', 1, 'active'], ['فُعِل', 1, 'passive'],
    ['فَعَّل', 2, 'active'], ['فُعِّل', 2, 'passive'],
    ['فَاعَل', 3, 'active'], ['فُوعِل', 3, 'passive'],
    ['أَفْعَل', 4, 'active'], ['أُفْعِل', 4, 'passive'],
    ['تَفَعَّل', 5, 'active'], ['تُفُعِّل', 5, 'passive'],
    ['تَفَاعَل', 6, 'active'], ['تُفُوعِل', 6, 'passive'],
    ['اِنْفَعَل', 7, 'active'], ['اُنْفُعِل', 7, 'passive'],
    ['اِفْتَعَل', 8, 'active'], ['اُفْتُعِل', 8, 'passive'],
    ['اِفْعَلّ', 9, 'active'],
    ['اِسْتَفْعَل', 10, 'active'], ['اُسْتُفْعِل', 10, 'passive']
].map(([pattern, form, voice]) => template(pattern, { pos: 'verb', aspect: 'perfect', form, voice }));
const hollowPerfect = { ...template('فَال', { pos: 'verb', aspect: 'perfect', form: 1, voice: 'active' }), weakMiddle: true };
const activePerfect = new Map(perfectPatterns.filter(model => model.grammar.voice === 'active')
    .map(model => [model.grammar.form, model]));
const imperfectPatterns = [
    ['يَفْعَل', 1, 'active'], ['يَفْعِل', 1, 'active'], ['يَفْعُل', 1, 'active'], ['يُفْعَل', 1, 'passive'],
    ['يُفَعِّل', 2, 'active'], ['يُفَعَّل', 2, 'passive'],
    ['يُفَاعِل', 3, 'active'], ['يُفَاعَل', 3, 'passive'],
    ['يُفْعِل', 4, 'active'], ['يُفْعَل', 4, 'passive'],
    ['يَتَفَعَّل', 5, 'active'], ['يُتَفَعَّل', 5, 'passive'],
    ['يَتَفَاعَل', 6, 'active'], ['يُتَفَاعَل', 6, 'passive'],
    ['يَنْفَعِل', 7, 'active'], ['يُنْفَعَل', 7, 'passive'],
    ['يَفْتَعِل', 8, 'active'], ['يُفْتَعَل', 8, 'passive'],
    ['يَفْعَلّ', 9, 'active'],
    ['يَسْتَفْعِل', 10, 'active'], ['يُسْتَفْعَل', 10, 'passive']
].map(([pattern, form, voice]) => template(pattern, { pos: 'verb', aspect: 'imperfect', form, voice }));

const imperativePatterns = [
    ['اِفْعَل', 1], ['اِفْعِل', 1], ['اُفْعُل', 1], ['فَعِّل', 2], ['فَاعِل', 3],
    ['أَفْعِل', 4], ['تَفَعَّل', 5], ['تَفَاعَل', 6], ['اِنْفَعِل', 7],
    ['اِفْتَعِل', 8], ['اِفْعَلّ', 9], ['اِسْتَفْعِل', 10]
].map(([pattern, form]) => template(pattern,
    { pos: 'verb', aspect: 'imperative', form, voice: 'active', person: 2, mood: null }));

function matchTemplate(letters, model, articleAssimilation = false) {
    if (letters.length !== model.letters.length) return null;
    if (model.superscriptAlef && spelling(letters) !== 'رحمن' &&
        !letters[2].attributes.modifiers.some(item => item.character === '\u0670')) return null;
    const radicals = {};
    for (let i = 0; i < letters.length; i++) {
        const actual = letters[i], expected = model.letters[i];
        if ('فعل'.includes(expected.letter)) {
            // Contracted weak roots need their own rules; alif is not a
            // recovered radical merely because it fits an unpointed pattern.
            if (/[اة]/u.test(actual.letter)) return null;
            if (radicals[expected.letter] && radicals[expected.letter] !== actual.letter) return null;
            radicals[expected.letter] = actual.letter;
        } else if (expected.letter !== actual.letter &&
            !(i === letters.length - 1 && /[يى]/u.test(expected.letter) && /[يى]/u.test(actual.letter))) {
            return null;
        }
        if (i !== letters.length - 1) {
            const actualVowel = vowelName(actual.attributes), expectedVowel = vowelName(expected.attributes);
            if (actualVowel && actualVowel !== expectedVowel) return null;
        }
        // A definite article contributes the first sun letter's shadda.
        // It is not a doubled root consonant; all other shaddas remain lexical.
        if (actual.attributes.shadda && !expected.attributes.shadda &&
            !(articleAssimilation && i === 0)) return null;
        if (expected.attributes.shadda && !actual.attributes.shadda &&
            letters.every(record => vowelName(record.attributes) || record.letter === 'ا')) return null;
    }
    let ending = model.ending;
    if (!ending && /[يى]$/u.test(spelling(letters)) && model.grammar.pos === 'participle') {
        ending = model.grammar.voice === 'active' ? 'yud' : 'maksura';
    }
    const rootLetters = ['ف', 'ع', 'ل'].map(radical => radicals[radical]);
    if (model.pattern === 'مَفْعِيّ') rootLetters[2] = 'ى';
    const weak = rootLetters[2] === 'ى' || (ending && /[يو]/u.test(rootLetters[2] || ''));
    const weakRootCandidates = model.weakMiddle
        ? ['و', 'ي'].map(middle => rootLetters[0] + middle + rootLetters[2])
        : weak ? ['ي', 'و'].map(last => rootLetters.slice(0, 2).join('') + last) : [];
    const lexicalRoot = knownRoots.get(key(spelling(letters)));
    const known = model.weakMiddle
        ? (weakRootCandidates.includes(lexicalRoot) ? lexicalRoot : null)
        : lexicalRoot?.startsWith(rootLetters.slice(0, 2).join('')) ? lexicalRoot : null;
    // Fixed-prefix derivations can prove a consonantal zero before hamza.
    // Bare triliteral noun templates alone cannot: e.g. الخطأ is not خَطْأ.
    const preHamzaSukuns = 'فعل'.includes(model.letters[0]?.letter) ? [] : model.letters.flatMap((record, index) => {
        const next = letters[index + 1]?.attributes;
        return record.attributes.sukoon && next && (next.hamza || next.hamza_above || next.hamza_below || next.madda)
            ? [letters[index].index] : [];
    });
    return {
        pattern: model.pattern, grammar: { ...model.grammar }, finalLetter: ending,
        preHamzaSukuns,
        root: known || (rootLetters.every(Boolean) && !weak ? rootLetters.join('') : null),
        rootCandidates: known ? [] : weakRootCandidates,
        evidence: model.weakMiddle && known ? ['pattern', 'lexicon'] : ['pattern']
    };
}


const corpusPluralRows = new Map(Object.entries(unimorphPluralRows));
const corpusPluralProfiles = new Map();
function corpusPluralAnalyses(letters, articleAssimilation) {
    const word = spelling(letters);
    const rows = corpusPluralRows.get(word);
    if (!rows) return [];
    let profiles = corpusPluralProfiles.get(word);
    if (!profiles) {
        profiles = rows.map(([form, lemma, gender, lemmaGender, declension]) => ({
            letters: wordCharacters(parseWord(form)), lemma, gender, lemmaGender, declension
        }));
        corpusPluralProfiles.set(word, profiles);
    }
    return profiles.flatMap(profile => {
        if (profile.letters.length !== letters.length) return [];
        for (let i = 0; i < letters.length; i++) {
            const a = letters[i], b = profile.letters[i];
            if (a.letter !== b.letter) return [];
            if (i !== letters.length - 1) {
                const actual = vowelName(a.attributes);
                const expected = vowelName(b.attributes) || (profile.letters[i + 1]?.letter === "\u0627" ? "a" : null);
                if (actual && actual !== expected) return [];
            }
            if (a.attributes.shadda && !b.attributes.shadda && !(articleAssimilation && i === 0)) return [];
            if (b.attributes.shadda && !a.attributes.shadda &&
                letters.every(record => vowelName(record.attributes) || record.letter === "\u0627")) return [];
        }
        if (profile.declension && letters.at(-1).attributes.tanwin) return [];
        return [{ pattern: null, root: knownRoots.get(word) || null, rootCandidates: [],
            lemma: profile.lemma, lemmaGender: profile.lemmaGender, finalLetter: null,
            grammar: { pos: "noun", derivation: "broken-plural", number: "plural",
                gender: profile.gender, ...(profile.declension ? { declension: profile.declension } : {}) },
            evidence: ["lexicon", "unimorph"], inherentVowels: [] }];
    });
}

function lexicalAnalyses(letters, articleAssimilation = false) {
    const word = key(spelling(letters));
    const attested = attestedNominalReadings.filter(reading => reading.words.has(word)).flatMap(reading => {
        const candidate = matchTemplate(letters, reading.model, articleAssimilation);
        if (!candidate) return [];
        return [{ ...candidate, root: reading.root || candidate.root,
            ...(reading.lemma ? { lemma: reading.lemma } : {}),
            evidence: [...candidate.evidence, 'lexicon'],
            inherentVowels: reading.model.letters.map((record, index) => ({
                index: letters[index].index, vowels: record.attributes.vowels_without_tanwin || ''
            })) }];
    });
    if (attested.length) return attested;
    let grammar, ending;
    if (shortNouns.has(word)) {
        grammar = { pos: 'noun' };
        ending = null;
    } else if (maksuraParticles.has(word) || functionYuds.has(word)) {
        const relative = /^(الذي|التي|اللاتي|اللائي)$/u.test(spelling(letters).replace(/ى$/, 'ي'));
        grammar = { pos: relative ? 'pronoun' : ['أنى', 'انى', 'متى', 'لدى'].includes(word)
            ? 'adverb' : word === 'بلى' ? 'particle' : 'preposition', inflectable: false,
            number: relative ? (/^اللا/u.test(word) ? 'plural' : 'singular') : null,
            gender: relative ? (word === 'الذى' ? 'masculine' : 'feminine') : null };
        ending = functionYuds.has(word) ? 'yud' : 'maksura';
    } else if (elatives.has(word)) {
        grammar = { pos: 'adjective', derivation: 'elative', gender: 'feminine' };
        ending = 'maksura';
    } else if (places.has(word) || maksuraNouns.has(word)) {
        grammar = { pos: 'noun', derivation: places.has(word) ? 'place' : null };
        ending = 'maksura';
    } else if (yudWords.has(word)) {
        grammar = ['محامى', 'مفتى'].includes(word)
            ? { pos: 'participle', derivation: 'participle', voice: 'active', form: word === 'محامى' ? 3 : 4,
                gender: 'masculine' }
            : { pos: 'adjective', derivation: 'nisba', gender: 'masculine' };
        ending = 'yud';
    }
    if (!grammar) return [];
    return [{ grammar, finalLetter: ending, root: knownRoots.get(word) || null,
        rootCandidates: [], pattern: null, evidence: ['lexicon'] }];
}

function nominalSegments(letters, pronoun) {
    const segments = [{ letters, suffix: '', number: 'singular', gender: null, cases: [] }];
    const text = spelling(letters);
    // A feminine ة is written ت before a possessive pronoun, as in مدرستهم.
    // Keep the original segment too: the ت in بيتهم belongs to the noun.
    if (pronoun && text.endsWith('ت')) {
        const feminine = [...letters.slice(0, -1), { ...letters.at(-1), letter: 'ة' }];
        segments.push(...nominalSegments(feminine));
    }
    const endings = [
        ['تان', 'dual', 'feminine', ['nominative']], ['تين', 'dual', 'feminine', ['accusative', 'genitive']],
        ['ان', 'dual', null, ['nominative']], ['ين', 'dual', null, ['accusative', 'genitive']],
        ['ون', 'plural', 'masculine', ['nominative']], ['ين', 'plural', 'masculine', ['accusative', 'genitive']],
        ['ات', 'plural', 'feminine', []], ['ة', 'singular', 'feminine', []]
    ];
    for (const [suffix, number, gender, cases] of endings) {
        if (text.endsWith(suffix) && letters.length - suffix.length >= 2) {
            const nunVowel = vowelName(letters.at(-1).attributes);
            if (number === 'dual' && nunVowel && nunVowel !== 'i') continue;
            if (number === 'plural' && gender === 'masculine' && nunVowel && nunVowel !== 'a') continue;
            segments.push({ letters: letters.slice(0, -suffix.length), suffix, number, gender, cases });
        }
    }
    return segments;
}

function nominalCases(letters) {
    const attrs = letters.at(-1)?.attributes;
    if (!attrs) return [];
    const mark = attrs.modifiers.findLast(item => item.attributes?.vowel)?.attributes;
    if (!mark || mark.sukoon || mark.alif) return [];
    if (mark.accusative || mark.fatha) return ['accusative'];
    if (mark.damma || mark.h === heb.kubuts + heb.nun_sofit) return ['nominative'];
    if (mark.kasrah || mark.h === heb.hiriq + heb.nun_sofit) return ['genitive'];
    return [];
}

function nominalAnalyses(letters, prefix, pronoun, prefixRole = null) {
    if (prefixRole && !['preposition', 'emphasis'].includes(prefixRole)) return [];
    const results = [];
    const definite = articlePrefix.test(prefix);
    const preposition = prefixRole === 'preposition';
    const emphasis = prefixRole === 'emphasis';
    for (const segment of nominalSegments(letters, pronoun)) {
        const base = segment.letters;
        const articleAssimilation = Boolean(definite && isSunLetter(base[0]) && base[0].attributes.shadda);
        const lookupBase = pronoun && base.at(-1)?.letter === 'ا'
            ? base.map((record, index) => index === base.length - 1 ? { ...record, letter: 'ى' } : record)
            : base;
        const marked = markedReading(base);
        const lexical = lexicalAnalyses(lookupBase, articleAssimilation).filter(candidate =>
            (!candidate.finalLetter || !marked || candidate.finalLetter === (marked === YUD ? 'yud' : 'maksura')) &&
            !(base.at(-1)?.letter === 'ي' && candidate.finalLetter === 'maksura' &&
                !segment.suffix && !pronoun));
        // A surface such as قال also matches فَال. Require a nominal cue or
        // a known noun before proposing this otherwise ambiguous reading.
        const patterns = definite || preposition || letters.some(record => record.attributes.tanwin) ||
            nounGenders.has(spelling(base)) ? [...nominalPatterns, hollowNounPattern] : nominalPatterns;
        // Unpointed مساجد also fits مُسَاجِد / مُسَاجَد. Keep those
        // participles, but do not duplicate a known plural as a generic
        // singular noun merely because it shares its consonantal pattern.
        const retainParticiples = lexical.some(candidate => candidate.grammar.derivation === 'broken-plural');
        let candidates = lexical.length && !retainParticiples ? lexical : [...lexical, ...patterns.flatMap(model => {
            if (lexical.length && model.grammar.pos !== 'participle') return [];
            const candidate = matchTemplate(base, model, articleAssimilation);
            return candidate ? [candidate] : [];
        })];
        // Require a matching pattern, including any written vowels. Without
        // an article, retain possible verb readings of the same bare stem.
        const attestedPattern = definite && attestedNounPatterns.get(spelling(base));
        const attested = candidates.filter(candidate => candidate.pattern === attestedPattern);
        if (attested.length) {
            candidates = attested.map(candidate => ({ ...candidate,
                evidence: [...candidate.evidence, 'lexicon'] }));
        }
        if (!candidates.length && !articleCandidatesFor(base).length &&
            /[يى]$/u.test(spelling(base)) && base.at(-1).attributes.shadda) {
            candidates = [{ grammar: { pos: 'adjective', derivation: 'nisba', gender: 'masculine' },
                finalLetter: 'yud', root: null, rootCandidates: [], pattern: null, evidence: ['shadda'] }];
        }
        if (!segment.suffix) {
            const supplemental = corpusPluralAnalyses(base, articleAssimilation).filter(reading =>
                !candidates.some(candidate => candidate.grammar.derivation === "broken-plural" &&
                    candidate.lemma === reading.lemma));
            candidates = [...candidates, ...supplemental];
        }
        for (const candidate of candidates) {
            if (prefixRole && !['noun', 'adjective', 'participle', 'pronoun'].includes(candidate.grammar.pos)) continue;
            if (candidate.grammar.inflectable === false && (segment.suffix || definite)) continue;
            if (base.at(-1)?.letter === 'ي' && candidate.finalLetter === 'maksura' &&
                !segment.suffix && !pronoun) continue;
            if (segment.suffix === 'ة' && candidate.grammar.pos === 'noun') continue;
            const caseMarks = segment.suffix && !['ة', 'ات'].includes(segment.suffix) ? [] : nominalCases(letters);
            let cases = segment.cases.length ? segment.cases : caseMarks;
            // Indefinite diptotes such as مَسَاجِد take fatha in the genitive.
            // Article/possessive forms use the ordinary case marks again.
            if (candidate.grammar.declension === 'diptote' && !segment.suffix && !definite && !pronoun &&
                !letters.at(-1).attributes.tanwin && caseMarks.includes('accusative')) {
                cases = ['accusative', 'genitive'];
            }
            if (preposition) cases = cases.length ? cases.filter(value => value === 'genitive') : ['genitive'];
            if (preposition && !cases.length) continue;
            if (emphasis) cases = cases.length ? cases.filter(value => value === 'nominative') : ['nominative'];
            if (emphasis && !cases.length) continue;
            const stem = spelling(base).replace(/[يىا]$/u, final => candidate.finalLetter === 'yud'
                ? 'ي' : candidate.finalLetter === 'maksura' ? 'ى' : final);
            results.push({ ...candidate, stem, prefix, suffix: segment.suffix, pronoun,
                evidence: articleAssimilation ? [...candidate.evidence, 'article-assimilation'] : candidate.evidence,
                grammar: { ...candidate.grammar, number: candidate.grammar.inflectable === false
                    ? candidate.grammar.number : segment.suffix ? segment.number : candidate.grammar.number || segment.number,
                    gender: segment.gender || candidate.grammar.gender ||
                        (candidate.grammar.pos === 'noun' ? nounGenders.get(stem) : null) || null,
                    articleAssimilation,
                    hasArticle: definite,
                    definite: candidate.grammar.inflectable === false ? null : definite || Boolean(pronoun),
                    state: candidate.grammar.inflectable === false ? null : pronoun ? 'construct' : definite ? 'definite' : letters.some(record => record.attributes.tanwin)
                        ? 'indefinite' : null,
                    cases: candidate.grammar.inflectable === false ? [] : cases },
                finalLetter: !segment.suffix && !pronoun ? candidate.finalLetter : null
            });
        }
    }
    return results;
}

function verbalAnalyses(letters, prefix, pronoun, prefixRole = null) {
    if (prefixRole === 'preposition' || prefix && !/^[وف]$/u.test(prefix) && !prefixRole) return [];
    const results = [], text = spelling(letters);
    const endings = [
        ['', 3, 'singular', 'masculine', null], ['ت', 1, 'singular', null, 'u'],
        ['ت', 2, 'singular', 'masculine', 'a'], ['ت', 2, 'singular', 'feminine', 'i'],
        ['ت', 3, 'singular', 'feminine', '0'], ['نا', 1, 'plural', null, null],
        ['تما', 2, 'dual', null, null], ['تم', 2, 'plural', 'masculine', null],
        ['تن', 2, 'plural', 'feminine', null], ['وا', 3, 'plural', 'masculine', null],
        ['ا', 3, 'dual', 'masculine', null], ['ن', 3, 'plural', 'feminine', null]
    ];
    for (const [suffix, person, number, gender, suffixVowel] of endings) {
        if (suffix && !text.endsWith(suffix)) continue;
        const base = suffix ? letters.slice(0, -suffix.length) : letters;
        if (base.length < 3) continue;
        const actualVowel = suffix ? vowelName(letters[base.length].attributes) : null;
        if (suffixVowel && actualVowel && suffixVowel !== actualVowel) continue;
        // The long alif survives in قالوا / قالت, but disappears in قُلْتُ.
        const keepsHollowAlif = base.length === 3 && base[1].letter === 'ا' && person === 3 && suffix !== 'ن';
        const models = keepsHollowAlif ? [...perfectPatterns, hollowPerfect] : perfectPatterns;
        for (const model of models) {
            const candidate = matchTemplate(base, model);
            if (!candidate || base.some(record => record.attributes.tanwin)) continue;
            const lastVowel = vowelName(base.at(-1).attributes);
            if (!suffix && lastVowel && lastVowel !== 'a') continue;
            results.push({ ...candidate, stem: spelling(base), prefix, suffix, pronoun,
                grammar: { ...candidate.grammar, person, number, gender, mood: null } });
        }
    }
    if (/^[أنيت]/u.test(text)) {
        const subject = text[0];
        for (const suffix of ['', 'ون', 'ين', 'ان', 'ن']) {
            if (suffix && !text.endsWith(suffix)) continue;
            if ((subject === 'أ' || subject === 'ن') && suffix) continue;
            if (suffix === 'ين' && subject !== 'ت') continue;
            const base = (suffix ? letters.slice(0, -suffix.length) : letters).map(record => ({ ...record }));
            if (base.length < 4) continue;
            base[0].letter = 'ي';
            for (const model of imperfectPatterns) {
                const candidate = matchTemplate(base, model);
                if (!candidate || base.some(record => record.attributes.tanwin)) continue;
                const subjects = subject === 'ت' ? [{ person: 2, gender: ['ين', 'ن'].includes(suffix) ? 'feminine' : null },
                    ...(suffix && suffix !== 'ان' ? [] : [{ person: 3, gender: 'feminine' }])]
                    : [{ person: subject === 'ي' ? 3 : 1,
                        gender: subject === 'ي' ? (suffix === 'ن' ? 'feminine' : 'masculine') : null }];
                for (const features of subjects) {
                    const v = vowelName(base.at(-1).attributes);
                    results.push({ ...candidate, stem: spelling(base.slice(1)), prefix: prefix + subject, suffix, pronoun,
                        grammar: { ...candidate.grammar, ...features,
                            number: suffix === 'ان' ? 'dual' : ['ون', 'ن'].includes(suffix) || subject === 'ن'
                                ? 'plural' : 'singular',
                            mood: suffix === 'ن' ? null : suffix ? 'indicative' : v === 'u' ? 'indicative'
                                : v === 'a' ? 'subjunctive' : v === '0' ? 'jussive' : null } });
                }
            }
        }
    }
    for (const [suffix, number, gender] of [['', 'singular', 'masculine'], ['ي', 'singular', 'feminine'],
        ['ا', 'dual', null], ['وا', 'plural', 'masculine'], ['ن', 'plural', 'feminine']]) {
        if (suffix && !text.endsWith(suffix)) continue;
        const base = suffix ? letters.slice(0, -suffix.length) : letters;
        if (!suffix && vowelName(base.at(-1)?.attributes || { modifiers: [] }) &&
            vowelName(base.at(-1).attributes) !== '0') continue;
        for (const model of imperativePatterns) {
            const candidate = matchTemplate(base, model);
            if (!candidate || base.some(record => record.attributes.tanwin)) continue;
            results.push({ ...candidate, stem: spelling(base), prefix, suffix, pronoun,
                grammar: { ...candidate.grammar, number, gender } });
        }
    }
    if (!prefixRole) return results;
    const mood = prefixRole === 'purpose' ? 'subjunctive' : prefixRole === 'imperative' ? 'jussive' : 'indicative';
    return results.filter(reading => prefixRole === 'emphasis' && reading.grammar.aspect === 'perfect' ||
        reading.grammar.aspect === 'imperfect' && (!reading.grammar.mood || reading.grammar.mood === mood))
        .map(reading => ({ ...reading, grammar: { ...reading.grammar,
            mood: reading.grammar.aspect === 'imperfect' ? mood : reading.grammar.mood } }));
}

// Rebuild a regular verb in the same derived form. Form I needs lexical
// evidence for its middle vowel, so its pattern supplies only the letters.
function regularVerbCitation({ grammar, root }, vocalized = false) {
    if (grammar.pos !== 'verb' || root?.length !== 3 || /[ويىءأإؤئآ]/u.test(root)) return '';
    const model = activePerfect.get(grammar.form);
    const pattern = vocalized && grammar.form !== 1 ? model.pattern + 'َ' : spelling(model.letters);
    return pattern.replace(/[فعل]/gu, slot => root['فعل'.indexOf(slot)]).normalize('NFC');
}

function dictionaryForms(analyses, article, letters) {
    const forms = new Set();
    // A dictionary may stop at the first hit. Prefer an attested reading
    // such as الذي in وبالذي over a shorter split supported only by a pattern.
    const readings = [...analyses].sort((a, b) =>
        Number(b.evidence.includes('lexicon')) - Number(a.evidence.includes('lexicon')));
    for (const reading of readings) {
        const { stem, lemma, suffix } = reading;
        if (lemma) forms.add(lemma);
        const citation = regularVerbCitation(reading);
        if (citation) {
            forms.add(citation);
        } else {
            if (['ات', 'تان', 'تين', 'ة'].includes(suffix)) forms.add(stem + 'ة');
            forms.add(stem);
        }
    }
    if (!analyses.length && article.hasArticle === true) {
        // The article licenses a nominal reading even outside our template inventory.
        for (const candidate of article.articleCandidates) {
            for (const segment of nominalSegments(letters.slice(candidate.stemOffset))) {
                if (segment.number === 'singular' || segment.letters.length < 3) continue;
                const stem = spelling(segment.letters);
                if (segment.gender === 'feminine') forms.add(stem + 'ة');
                forms.add(stem);
            }
        }
    }
    return [...forms];
}

/** Read a string or parseWord result. Analysis never mutates its input.
 * Stems and roots are distinct. Pattern matches describe candidates, not
 * attested dictionary entries; missing features remain null or alternatives.
 */
function analyzeArabicWord(word, context = {}) {
    const parsedWord = typeof word === 'string' ? parseWord(word) : word;
    const letters = wordCharacters(parsedWord);
    const normalized = spelling(letters), analyses = [];
    const articleCandidates = articleCandidatesFor(letters);
    const variants = stemVariants(letters, true).map(variant => {
        const stemOffset = letters.length - variant.length;
        const prefix = normalized.slice(0, stemOffset);
        return { variant, prefix, article: articleCandidates.find(item => item.prefix === prefix && item.stemOffset === stemOffset) };
    });
    for (const article of articleCandidates.filter(item => item.sharedLam)) {
        variants.push({ variant: letters.slice(article.stemOffset), prefix: article.prefix, article });
    }
    for (const { variant, prefix, article } of variants) {
        if (articlePrefix.test(prefix) && !article) continue;
        const segments = [{ base: variant, pronoun: '' }];
        for (const suffix of pronounSuffixes) {
            if (spelling(variant).endsWith(suffix) && variant.length - suffix.length >= 2) {
                segments.push({ base: variant.slice(0, -suffix.length), pronoun: suffix });
            }
        }
        for (const { base, pronoun } of segments) {
            for (const form of prefixForms(letters, prefix)) {
                const nominal = nominalAnalyses(base, prefix, pronoun, form.role);
                analyses.push(...nominal.map(item => withPrefixSegments({ ...item, article: article || null }, form)));
                // A color/elative can also spell a verb without an article:
                // أحمر must retain أُحْمِرَ, not acquire a guessed initial fatha.
                if (!nominal.some(candidate => candidate.evidence.includes('lexicon') && !candidate.inherentVowels)) {
                    analyses.push(...verbalAnalyses(base, prefix, pronoun, form.role)
                        .map(item => withPrefixSegments(item, form)));
                }
            }
        }
    }
    let reading = 0;
    const attrs = letters.at(-1)?.attributes;
    if (attrs?.maksura && !(attrs.hamza_above || attrs.hamza_below)) {
        reading = markedReading(letters);
        if (!reading) {
            const variants = stemVariants(letters);
            if (variants.some(variant => maksuraParticles.has(key(spelling(variant))))) reading = MAKSURA;
            else {
                for (const variant of variants) reading |= context.finalYudEvidence?.get(key(spelling(variant))) || 0;
                if (!reading) {
                    reading = lexicalReading(variants);
                    if (!reading) {
                        for (const candidate of analyses) reading |= candidate.finalLetter === 'yud'
                            ? YUD : candidate.finalLetter === 'maksura' ? MAKSURA : 0;
                    }
                }
            }
        }
    }
    const selected = analyses.filter(candidate => !candidate.finalLetter || !reading || reading === 3 ||
        candidate.finalLetter === (reading === YUD ? 'yud' : 'maksura'));
    let unique = [...new Map(selected.map(candidate => [JSON.stringify(candidate), candidate])).values()];
    // An attested article+noun split outranks a bare verb formed solely by
    // fitting arbitrary radicals (e.g. الأب must not invent the root لأب).
    if (unique.some(item => item.article && item.evidence.includes('lexicon'))) {
        unique = unique.filter(item => item.article || item.evidence.includes('lexicon'));
    }
    const article = resolveArticle(articleCandidates, unique);
    const stems = [...new Set(unique.map(candidate => candidate.stem))];
    if (!stems.length && article.hasArticle === true) {
        stems.push(...new Set(article.articleCandidates.map(item => item.stem)));
    }
    return { normalized, analyses: unique, stems, ...article,
        ...(context.forLookup ? { lookupForms: dictionaryForms(unique, article, letters) } : {}),
        status: unique.length > 1 ? 'ambiguous' : unique.length ? 'recognized' : 'unknown',
        finalLetter: reading === YUD ? 'yud' : reading === MAKSURA ? 'maksura' : reading === 3 ? 'ambiguous' : null,
        finalCharacterIndex: letters.length ? Array.from(parsedWord).indexOf(letters.at(-1).character) : -1 };
}

export { analyzeArabicWord, buildFinalYudEvidence, hasAttestedNominalStem, regularVerbCitation };
