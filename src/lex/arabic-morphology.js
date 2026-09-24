/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { heb } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";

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
    علمي عملي رسمي وطني دولي سياسي اجتماعي اقتصادي تاريخي ثقافي
`);
const pronounSuffixes = ['هما', 'كما', 'كم', 'كن', 'هم', 'هن', 'ها', 'نا', 'ه', 'ك'];
const punctuation = /^[\p{P}\p{Z}\p{S}\s]$/u;
const arabicLetter = /^[ء-غف-يٱ]$/u;

function wordCharacters(parsedWord) {
    const letters = Array.from(parsedWord);
    while (letters.length && punctuation.test(String(letters.at(-1)))) letters.pop();
    while (letters.length && punctuation.test(String(letters[0]))) letters.shift();
    const records = letters.map(character => ({
        character,
        letter: String(character).normalize('NFKC').replace('ی', 'ى').replace('ٱ', 'ا'),
        attributes: character.attributes
    }));
    return records.every(record => arabicLetter.test(record.letter)) ? records : [];
}

function spelling(letters) {
    return letters.map(record => record.letter).join('');
}

function stemVariants(letters) {
    const text = spelling(letters);
    const starts = new Set([0]);
    if (/^[وف]/u.test(text)) starts.add(1);
    for (const start of [...starts]) {
        if (/^[بكل]/u.test(text.slice(start))) starts.add(start + 1);
    }
    for (const start of [...starts]) {
        if (text.startsWith('ال', start) || text.startsWith('لل', start)) starts.add(start + 2);
    }
    return [...starts].filter(start => letters.length - start >= 2)
        .sort((a, b) => a - b).map(start => letters.slice(start));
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
        const letters = wordCharacters(parseWord(word));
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
const knownRoots = new Map(Object.entries({
    'قاضى': 'قضي', 'محامى': 'حمي', 'مفتى': 'فتي', 'مربى': 'ربو',
    'مستشفى': 'شفي', 'منتهى': 'نهي', 'هدى': 'هدي', 'فتى': 'فتي',
    'كبرى': 'كبر', 'عظمى': 'عظم', 'صغرى': 'صغر'
}));

function vowelName(attrs) {
    const v = attrs.modifiers.findLast(item => item.attributes?.fatha ||
        item.attributes?.kasrah || item.attributes?.damma || item.attributes?.sukoon)?.attributes;
    return v?.fatha ? 'a' : v?.kasrah ? 'i' : v?.damma ? 'u' : v?.sukoon ? '0' : null;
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

function matchTemplate(letters, model) {
    if (letters.length !== model.letters.length) return null;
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
        if (actual.attributes.shadda && !expected.attributes.shadda) return null;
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
    const lexicalRoot = knownRoots.get(key(spelling(letters)));
    const known = lexicalRoot?.startsWith(rootLetters.slice(0, 2).join('')) ? lexicalRoot : null;
    return {
        pattern: model.pattern, grammar: { ...model.grammar }, finalLetter: ending,
        root: known || (rootLetters.every(Boolean) && !weak ? rootLetters.join('') : null),
        rootCandidates: weak && !known ? ['ي', 'و'].map(last => rootLetters.slice(0, 2).join('') + last) : [],
        evidence: ['pattern']
    };
}

function lexicalAnalyses(letters) {
    const word = key(spelling(letters));
    let grammar, ending;
    if (maksuraParticles.has(word) || functionYuds.has(word)) {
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

function nominalSegments(letters) {
    const segments = [{ letters, suffix: '', number: 'singular', gender: null, cases: [] }];
    const text = spelling(letters);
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

function nominalAnalyses(letters, prefix, pronoun) {
    const results = [];
    const definite = prefix.includes('ال') || prefix.endsWith('لل');
    const preposition = /^(?:[وف])?(?:[بكل](?:ال)?|لل)$/u.test(prefix);
    for (const segment of nominalSegments(letters)) {
        const base = segment.letters;
        const lookupBase = pronoun && base.at(-1)?.letter === 'ا'
            ? base.map((record, index) => index === base.length - 1 ? { ...record, letter: 'ى' } : record)
            : base;
        const marked = markedReading(base);
        const lexical = lexicalAnalyses(lookupBase).filter(candidate =>
            (!marked || candidate.finalLetter === (marked === YUD ? 'yud' : 'maksura')) &&
            !(base.at(-1)?.letter === 'ي' && candidate.finalLetter === 'maksura' &&
                !segment.suffix && !pronoun));
        let candidates = lexical.length ? lexical : nominalPatterns.flatMap(model => {
            const candidate = matchTemplate(base, model);
            return candidate ? [candidate] : [];
        });
        if (!candidates.length && /[يى]$/u.test(spelling(base)) && base.at(-1).attributes.shadda) {
            candidates = [{ grammar: { pos: 'adjective', derivation: 'nisba', gender: 'masculine' },
                finalLetter: 'yud', root: null, rootCandidates: [], pattern: null, evidence: ['shadda'] }];
        }
        for (const candidate of candidates) {
            if (candidate.grammar.inflectable === false && (segment.suffix || definite)) continue;
            if (base.at(-1)?.letter === 'ي' && candidate.finalLetter === 'maksura' &&
                !segment.suffix && !pronoun) continue;
            if (segment.suffix === 'ة' && candidate.grammar.pos === 'noun') continue;
            const caseMarks = segment.suffix && !['ة', 'ات'].includes(segment.suffix) ? [] : nominalCases(letters);
            let cases = segment.cases.length ? segment.cases : caseMarks;
            if (preposition) cases = cases.length ? cases.filter(value => value === 'genitive') : ['genitive'];
            if (preposition && !cases.length) continue;
            const stem = spelling(base).replace(/[يىا]$/u, final => candidate.finalLetter === 'yud'
                ? 'ي' : candidate.finalLetter === 'maksura' ? 'ى' : final);
            results.push({ ...candidate, stem, prefix, suffix: segment.suffix, pronoun,
                grammar: { ...candidate.grammar, number: candidate.grammar.inflectable === false
                    ? candidate.grammar.number : segment.number,
                    gender: segment.gender || candidate.grammar.gender || null,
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

function verbalAnalyses(letters, prefix, pronoun) {
    if (prefix && !/^[وف]$/u.test(prefix)) return [];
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
        for (const model of perfectPatterns) {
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
    return results;
}

/** Read a string or parseWord result. Analysis never mutates its input.
 * Stems and roots are distinct. Pattern matches describe candidates, not
 * attested dictionary entries; missing features remain null or alternatives.
 */
function analyzeArabicWord(word, context = {}) {
    const parsedWord = typeof word === 'string' ? parseWord(word) : word;
    const letters = wordCharacters(parsedWord);
    const normalized = spelling(letters), analyses = [];
    for (const variant of stemVariants(letters)) {
        const prefix = normalized.slice(0, letters.length - variant.length);
        const segments = [{ base: variant, pronoun: '' }];
        for (const suffix of pronounSuffixes) {
            if (spelling(variant).endsWith(suffix) && variant.length - suffix.length >= 2) {
                segments.push({ base: variant.slice(0, -suffix.length), pronoun: suffix });
            }
        }
        for (const { base, pronoun } of segments) {
            const nominal = nominalAnalyses(base, prefix, pronoun);
            analyses.push(...nominal);
            if (!nominal.some(candidate => candidate.evidence.includes('lexicon'))) {
                analyses.push(...verbalAnalyses(base, prefix, pronoun));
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
    const unique = [...new Map(selected.map(candidate => [JSON.stringify(candidate), candidate])).values()];
    return { normalized, analyses: unique, stems: [...new Set(unique.map(candidate => candidate.stem))],
        status: unique.length > 1 ? 'ambiguous' : unique.length ? 'recognized' : 'unknown',
        finalLetter: reading === YUD ? 'yud' : reading === MAKSURA ? 'maksura' : reading === 3 ? 'ambiguous' : null,
        finalCharacterIndex: letters.length ? Array.from(parsedWord).indexOf(letters.at(-1).character) : -1 };
}

export { analyzeArabicWord, buildFinalYudEvidence };
