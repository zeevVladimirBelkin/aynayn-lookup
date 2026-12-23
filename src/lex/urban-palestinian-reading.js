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
import { ar, heb, isWordLetter } from '../legacy/tables.js';

// A conservative urban Palestinian pronunciation projection, not a translator.
// Sources and scope: docs/urban-palestinian-reading.md.
// Lexical gates deliberately avoid applying the urban reflex to unknown loans,
// homographs and learned words. Keys are exact stems (or confirmed article stems).
const consonantReflexes = {
    ق: [heb.alef, 'ʾ'], ث: [heb.tab + heb.dagesh, 't'],
    ذ: [heb.daleth + heb.dagesh, 'd'], ظ: [heb.tsadi + heb.upperDot, 'ḍ']
};
const inherited = new Set(['قلب', 'قمر', 'قال', 'قهوة', 'فوق', 'قدس', 'وقت',
    'قريب', 'قديم', 'طريق', 'ذهب', 'ثاني', 'ثلاثة', 'ثعلب', 'كثير', 'هذا', 'هذه', 'ظل']);
const consonantExceptions = {
    'ثقافة': { ث: [heb.samekh, 's'], ق: [heb.quf, 'q'] },
    'ذكي': { ذ: [heb.zayn, 'z'] },
    'نظام': { ظ: [heb.zayn + heb.upperDot, 'ẓ'] },
    'ظروف': { ظ: [heb.zayn + heb.upperDot, 'ẓ'] },
    'قرآن': { ق: [heb.quf, 'q'] }
};
const diphthongStems = new Set(['بيت', 'يوم', 'فوق', 'عين', 'ليل', 'كيف', 'وين', 'لون', 'صوت']);
// Common inherited feminine forms that the MSA morphology may not recognize.
// Final /r/ and /w/ are not regular raising environments without extra evidence.
const imalaStems = new Set(['مدرسة', 'غرفة', 'ثلاثة', 'جميلة', 'كبيرة', 'صغيرة',
    'مدينة', 'قهوة', 'جزيرة', 'جديدة', 'قديمة', 'طويلة', 'لطيفة', 'سهلة',
    'صعبة', 'حلوة', 'مكتبة', 'حبة', 'حكاية', 'مجلة', 'كتابة']);
const imalaFrontConsonants = new Set('بتثجدذزسشفكلمني');
// Lexically established /e/ variants of short /i/, not a general kasra replacement.
// Value is the stem-relative index of the consonant bearing a short kasra.
const shortEStems = new Map([['لازم', 2], ['كاتب', 2], ['واحد', 2], ['صاحب', 2]]);
const imalaExceptions = new Set(['هبة', 'صفة', 'سيارة']);
// Strict Maknuune CAPHI++ alignments where a written final waw represents
// short /o/, not long /ō/. Keep this inventory lexical: the 58 inferred rows
// are not promoted to productive rules.
const finalShortOStems = new Set(['أخو', 'ألمنيو', 'بدو', 'بيرو', 'خريستو', 'ساكو', 'سبيرتو', 'هرعيتو']);
// Strict CAPHI++ suffix-h-silent alignments: exact surface forms are retained
// as a conservative fallback where the MSA morphology cannot analyze the
// Palestinian form. The productive path below still accepts parsed pronoun ه.
const masculinePossessiveSuffixForms = new Set(`
أخته أصابعه أصله أعطته أقده أمره أمله إجره إله إمه إنه إيده بأرضه بإيده باطه ببطنه بثمه بحاله بحسرته بحطه بخته بده بذيله براسه بطنه بعضه بعينه بلقمته بله بمحله بوجعه بوعه بيضه بيومه تحته ترابه تمنه تنه ثمه ثيابه جبينه جثمانه جلده حالته حاله حباله حسابه حسه حطه حظه حقه حواجبه حوصلته حيلته خابزه خاطره خامره خبره خشبه خطيته خلقه خميرته خيره دبساته دفنه دقه دماغه دمعته دمه ذانه ذبحه ذكره ذيله راسه راكبه رجله ريته زعله زمانه زيته ساعته سكوته سلامته سمعه سنانه شبابه شرابه شعره شلته شوره شوكه صاحبه صباحه صدره صفحته ضميره ضوه طبعه طوله طيزه ظهره عاطسه عخاطره عخده عدامره عدنه عذانه عذنبه عراسه عرقبته عشنه عشواربه عصدره عظمه عظهره عقلاته عقله عمره عمزاجه عمنه عنده عوجهه عينه عيونه غرضه غله غمره فراقه فشله فوقه قبره قده قرميته قلبه قماره قيمته كلامه كله كماته كوعه لازمه لسانه لوزه لونه ماله مجاميعه مخه مسموعياته مناخيره منه مياته نجمه نظره نعسته نفسه نومه نيعه هرله هويله وبره وجهه وطنه يطسه يطلعه يومه
`.trim().split(/\s+/u));
// A small attested medial loanword pattern: short /o/ is carried by the
// preceding consonant and the written waw is only an orthographic annotation.
const medialShortOWaw = new Map([['دولار', [0, 1]]]);

function resolveUrbanPalestinianReading(characters, analysis, { omittedAlifIndices = new Set(),
    omitDageshFromUngeminatedDaletTav = false, jimAsZh = false, shortOStyle = 'holamHaser',
    suffixHolamMale = true, phonetics } = {}) {
    const readings = new Map();
    const indices = characters.map((c, i) => isWordLetter(String(c)) && !omittedAlifIndices.has(i) ? i : -1)
        .filter(i => i >= 0);
    const letters = indices.map(i => String(characters[i]).normalize('NFKC').replace('ٱ', 'ا'));
    let article = analysis.hasArticle === true ? analysis.article : null;
    // The MSA parser deliberately rejects initial kasra as definite article
    // evidence. Accept the explicit dialect il- spelling only for known moon-
    // letter stems, without an independent MSA analysis or a competing article.
    const candidateStem = letters.slice(2).join('');
    if (!article && analysis.hasArticle === false && !analysis.analyses?.length &&
        letters[0] === 'ا' && letters[1] === 'ل' &&
        characters[indices[0]].attributes.hasOnlyKasrah &&
        !characters[indices[0]].attributes.hasFatha &&
        !characters[indices[0]].attributes.sukoon &&
        !characters[indices[0]].attributes.tanwin &&
        !characters[indices[0]].attributes.hasDaggerAlif &&
        characters[indices[1]].attributes.sukoon &&
        !characters[indices[1]].attributes.hasAnySoundingVowel &&
        /^[ابجحخعغفقكمهوي]/u.test(candidateStem) &&
        (imalaStems.has(candidateStem) || ['ولد', 'بيت', 'يوم', 'قلب', 'قمر'].includes(candidateStem))) {
        article = { prefix: 'ال', alifIndex: indices[0], stemIndex: indices[2] };
    }
    const stemStart = article?.stemIndex != null ? indices.indexOf(article.stemIndex) : 0;
    const candidates = analysis.analyses || [];
    const masculinePossessive = masculinePossessiveSuffixForms.has(letters.join('')) ||
        candidates.some(({ pronoun }) => pronoun === 'ه');
    const stemLetters = letters.slice(Math.max(0, stemStart));
    const stem = (masculinePossessive && stemLetters.at(-1) === 'ه' ? stemLetters.slice(0, -1) : stemLetters).join('');
    const shortO = ({ holamHaser: heb.holam, qamatsQatan: '\u05C7',
        hatafQamats: heb.hataf_qamats })[shortOStyle] ?? heb.holam;
    const update = (index, value) => readings.set(index, { ...readings.get(index), ...value });
    const vowel = (index, quality, spelling, rule, long = false, from = 'a') => update(index, {
        vowelQuality: quality, vowelSpelling: spelling, longVowel: long,
        changes: [...(readings.get(index)?.changes || []), { kind: 'vowel', rule, from, to: quality, long }]
    });
    const hasSingleFatha = a => a.hasFatha && !a.hasOnlyKasrah && !a.hasOnlyDamma &&
        !a.modifiers.some(m => m.attributes?.kasrah || m.attributes?.damma) &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
    const hasSingleKasrah = a => a.hasOnlyKasrah && !a.hasFatha && !a.hasOnlyDamma &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;

    const hasSingleDamma = a => a.hasOnlyDamma && !a.hasFatha && !a.hasOnlyKasrah &&
        !a.sukoon && !a.tanwin && !a.hasDaggerAlif;
    const bareMater = a => a && !a.hasAnySoundingVowel && !a.shadda && !a.hasHamza &&
        !a.hasDaggerAlif && !a.a_dead_mother && !a.madda && !a.madda_above && !a.tanwin;
    const consume = (index, rule) => update(index, {
        kind: 'dialect-consumed',
        changes: [...(readings.get(index)?.changes || []), {
            kind: 'vowel', rule, from: String(characters[index]), to: ''
        }]
    });
    const stemOffset = Math.max(0, stemStart);

    // The known stem جزيرة contains medial long ī even when its kasra is absent.
    // Recover it on the cloned pronunciation tokens, never the Arabic source.
    if (stem === 'جزيرة') {
        const owner = indices[stemOffset + 1], mater = indices[stemOffset + 2];
        const a = characters[owner].attributes, y = characters[mater].attributes;
        if (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin && !a.shadda &&
            !y.hasAnySoundingVowel && !y.sukoon && !y.shadda && !y.hasHamza) {
            a.addModifierCharacter(ar.kasrah);
            update(owner, { changes: [{ kind: 'vowel', rule: 'lexical-long-i',
                from: '', to: 'ī' }] });
        }
    }
    const shortE = shortEStems.get(stem);
    if (shortE !== undefined) {
        const owner = indices[stemOffset + shortE], a = characters[owner].attributes;
        if (hasSingleKasrah(a) && !a.shadda)
            vowel(owner, 'e', heb.segol, 'lexical-short-e', false, 'i');
    }

    for (let p = Math.max(0, stemStart); p < indices.length; p++) {
        const i = indices[p], a = characters[i].attributes, letter = letters[p];
        const choice = jimAsZh && letter === 'ج' ? [heb.zayn + heb.geresh, 'ž'] :
            consonantExceptions[stem]?.[letter] || (inherited.has(stem) ? consonantReflexes[letter] : null);
        if (choice && choice[1] !== 'q') {
            const [spelling, latinConsonant] = choice;
            const baseSpelling = omitDageshFromUngeminatedDaletTav && !a.shadda
                ? spelling.replace(heb.dagesh, '') : spelling;
            update(i, { baseSpelling, latinConsonant,
                changes: [...(readings.get(i)?.changes || []),
                    { kind: 'consonant', rule: letter === 'ج' ? 'urban-jim-zh' : 'urban-consonant-reflex',
                        from: letter, to: latinConsonant }] });
        }
        const j = indices[p + 1], next = characters[j]?.attributes;
        // Written colloquial kasra/damma may stand for /ē/ or /ō/ in a
        // small inventory of independently known historical diphthong stems.
        const explicitDialectMonophthong = ['بيت', 'يوم', 'فوق', 'ليل', 'كيف', 'لون', 'صوت'].includes(stem) &&
            (letters[p + 1] === 'ي' && hasSingleKasrah(a) || letters[p + 1] === 'و' && hasSingleDamma(a));
        if ((diphthongStems.has(stem) || explicitDialectMonophthong) && next && p + 2 < indices.length &&
            (hasSingleFatha(a) || explicitDialectMonophthong) &&
            (letters[p + 1] === 'ي' || letters[p + 1] === 'و') && (next.sukoon || explicitDialectMonophthong && bareMater(next)) &&
            !next.shadda && !next.hasHamza && !next.hasAnySoundingVowel && !next.a_dead_mother) {
            const y = letters[p + 1] === 'ي';
            vowel(i, y ? 'e' : 'o', y ? heb.tzeyre + heb.yud : heb.waw + heb.holam,
                'diphthong-monophthongization', true, explicitDialectMonophthong ? (y ? 'ī' : 'ū') : 'a');
            update(j, { kind: 'dialect-consumed', changes: [
                { kind: 'consonant', rule: 'diphthong-monophthongization', from: letters[p + 1], to: '' }
            ] });
        }
    }
    const last = indices.at(-1), previous = indices.at(-2);
    // A confirmed third-person masculine suffix ه (nominal possessive or
    // verbal object) is pronounced /-o/. Exact strict CAPHI++ forms provide
    // a conservative fallback where the MSA analyzer has no dialect analysis.
    // Its final he is retained only as a bracketed orthographic annotation.
    const suffix = characters[last]?.attributes;
    if (letters.at(-1) === 'ه' && masculinePossessive && suffix && previous != null &&
        (hasSingleDamma(suffix) || bareMater(suffix))) {
        const spelling = suffixHolamMale ? heb.waw + heb.holam : shortO;
        vowel(previous, 'o', spelling, 'masculine-possessive-suffix', false,
            hasSingleDamma(suffix) ? 'u' : '');
        suffix.removeModifierByAttribute('vowel');
        update(last, { kind: 'possessive-suffix', bracketed: true, latinConsonant: '',
            changes: [...(readings.get(last)?.changes || []),
                { kind: 'suffix', rule: 'masculine-possessive-suffix', from: 'ه', to: 'o' }] });
    }
    const shortOWawPosition = medialShortOWaw.get(stem);
    const finalShortOWaw = finalShortOStems.has(stem) && letters.at(-1) === 'و'
        ? [indices.length - 2, indices.length - 1] : null;
    const shortOWawPositions = shortOWawPosition
        ? [stemOffset + shortOWawPosition[0], stemOffset + shortOWawPosition[1]]
        : finalShortOWaw;
    if (shortOWawPositions && shortOWawPositions[0] >= 0) {
        const [ownerPosition, wawPosition] = shortOWawPositions;
        const ownerIndex = indices[ownerPosition], wawIndex = indices[wawPosition];
        const owner = characters[ownerIndex]?.attributes, waw = characters[wawIndex]?.attributes;
        const ownerHasShortDamma = owner && (hasSingleDamma(owner) ||
            !owner.hasAnySoundingVowel && !owner.sukoon && !owner.tanwin && !owner.hasHamza);
        if (ownerHasShortDamma && waw && !waw.shadda && !waw.hasHamza &&
            !waw.madda && !waw.madda_above && !waw.a_dead_mother) {
            const rule = shortOWawPosition ? 'medial-short-o' : 'final-short-o';
            vowel(ownerIndex, 'o', shortO, rule, false, hasSingleDamma(owner) ? 'u' : '');
            update(wawIndex, { kind: 'dialect-consumed', bracketed: true, annotationSpelling: heb.waw,
                changes: [{ kind: 'consonant', rule: 'short-o-orthographic-waw', from: 'و', to: '' }] });
        }
    }
    // Productive feminine raising is safe for regular native derivations where
    // every analysis agrees on a feminine nominal. Unknown names, loans,
    // weak-root /w/ exceptions and ambiguous morphology are not guessed.
    const regularFeminine = candidates.length > 0 && candidates.every(({ grammar, pronoun, root }) =>
        !pronoun && grammar.gender === 'feminine' && grammar.number === 'singular' &&
        ['noun', 'adjective', 'participle'].includes(grammar.pos) &&
        (grammar.derivation === 'nisba' ||
            (root && !root.startsWith('و') && ['participle', 'place'].includes(grammar.derivation))));
    const beforeSuffix = letters.at(-2);
    const frontR = beforeSuffix === 'ر' && letters.at(-3) === 'ي' &&
        indices.length >= stemOffset + 4 &&
        !characters[indices.at(-3)].attributes.shadda &&
        !characters[indices.at(-3)].attributes.hasAnySoundingVowel &&
        !characters[indices.at(-3)].attributes.hasHamza &&
        hasSingleKasrah(characters[indices.at(-4)].attributes);
    const canRaise = !imalaExceptions.has(stem) &&
        (imalaStems.has(stem) && (beforeSuffix !== 'ر' || frontR) || regularFeminine &&
            (imalaFrontConsonants.has(beforeSuffix) || frontR));
    if (letters.at(-1) === 'ة' && previous != null && (canRaise ||
        !imalaExceptions.has(stem) && hasSingleKasrah(characters[previous].attributes) &&
        (imalaFrontConsonants.has(beforeSuffix) || frontR))) {
        const a = characters[previous].attributes;
        // In colloquial input, kasra is also conventionally used for suffix /e/.
        if (hasSingleFatha(a) || hasSingleKasrah(a))
            vowel(previous, 'e', heb.segol, 'feminine-imala', false, hasSingleKasrah(a) ? 'i' : 'a');
    }
    // Select the documented el variant for a confirmed unprefixed article.
    // Cross-word elision is not reconstructed here.
    if (article?.prefix === 'ال' && article.alifIndex === indices[0]) {
        const a = characters[article.alifIndex].attributes;
        if (hasSingleFatha(a) || hasSingleKasrah(a) ||
            (!a.hasAnySoundingVowel && !a.sukoon && !a.tanwin)) {
            vowel(article.alifIndex, 'e', heb.segol, 'definite-article', false,
                hasSingleKasrah(a) ? 'i' : hasSingleFatha(a) ? 'a' : '');
            update(article.alifIndex, { initialVowel: true, latinConsonant: '' });
        }
    }

    // A vowelled proclitic already supplies the article onset.
    if (article?.alifIndex > indices[0] && /^(?:[وف]?[بك]|[وف])ال$/u.test(article.prefix)) {
        const i = article.alifIndex, p = indices.indexOf(i), prior = indices[p - 1];
        const a = characters[i].attributes, b = characters[prior].attributes;
        if (bareMater(a) && !a.sukoon &&
            (hasSingleFatha(b) || hasSingleKasrah(b) || hasSingleDamma(b))) {
            consume(i, 'prefixed-article-elision');
        }
    }
    // Erase overt nominal case endings only when the morphology agrees.
    // Do not touch written accusative carriers, pronominal suffixes, etc.
    const nominalCase = candidates.length && candidates.every(({ grammar, pronoun }) =>
        ['noun', 'adjective', 'participle'].includes(grammar.pos) && !pronoun &&
        grammar.inflectable !== false && grammar.cases?.length);
    const articleNominal = article?.prefix === 'ال' && (regularFeminine ||
        !candidates.length && (imalaStems.has(stem) ||
            ['ولد', 'بيت', 'يوم', 'قلب', 'قمر'].includes(stem)));
    const perfect3ms = candidates.length && candidates.every(({ grammar, pronoun }) =>
        grammar.pos === 'verb' && grammar.aspect === 'perfect' && grammar.person === 3 &&
        grammar.gender === 'masculine' && grammar.number === 'singular' && !pronoun);
    const ending = characters[last]?.attributes;
    if (ending && !ending.alif && !ending.yud && !ending.waw && !ending.hasHamza &&
        !ending.hasDaggerAlif && !ending.sukoon) {
        const sounding = ending.modifiers.filter(m => m.attributes?.fatha ||
            m.attributes?.kasrah || m.attributes?.damma || m.attributes?.tanwin ||
            m.attributes?.accusative || /^[\u064B-\u064D]$/u.test(m.character));
        if (sounding.length === 1 &&
            (nominalCase || articleNominal || perfect3ms && hasSingleFatha(ending))) {
            const rule = perfect3ms ? 'perfect-3ms-ending' : 'nominal-case-ending';
            update(last, { changes: [...(readings.get(last)?.changes || []),
                { kind: 'vowel', rule, from: sounding[0].character, to: '' }] });
            ending.removeModifierByAttribute('vowel');
        }
    }

    // Palestinian word-final open vowels typically shorten (Abu-Salim 1986;
    // Palestinian Arabic CODA guidelines, section 2.5.2). Require a compatible
    // single point and a bare mater. Leave two-letter words, consonantal
    // glides, suffix-followed vowels and competing points untouched.
    // Final وا can be the plural marker /u/ with orthographically silent alif.
    if (indices.length >= 3 && stem && !readings.has(last)) {
        let p = indices.length - 1;
        let carrier = indices[p], pluralAlif;
        if (letters[p] === 'ا' && letters[p - 1] === 'و' && p >= 2 &&
            bareMater(characters[carrier].attributes) && bareMater(characters[indices[p - 1]].attributes)) {
            pluralAlif = carrier;
            carrier = indices[--p];
        }
        const owner = indices[p - 1], a = characters[owner]?.attributes;
        const c = letters[p], m = characters[carrier].attributes;
        const q = a && bareMater(m) && !readings.get(owner)?.vowelQuality &&
            ((c === 'ا' || c === 'ى') && hasSingleFatha(a) ? 'a' :
            c === 'ي' && hasSingleKasrah(a) ? 'i' :
            c === 'و' && hasSingleDamma(a) ? 'u' : null);
        if (q && (pluralAlif == null || q === 'u')) {
            const rule = 'unstressed-final-vowel';
            vowel(owner, q, {a:heb.patah,i:heb.hiriq,u:heb.kubuts}[q], rule, false,
                {a:'ā',i:'ī',u:'ū'}[q]);
            consume(carrier, rule);
            if (pluralAlif != null) consume(pluralAlif, rule);
        }
    }
    // Neural corrections describe pronunciation only. Preserve the existing
    // structural rules (article, length, silent letters and consonant reflexes).
    // Limit the pilot to high-confidence replacements of short, present vowels.
    const predicted = phonetics?.vowelQuality;
    const predictionLetters = phonetics?.graphemes?.map(g => g.replace(/\p{M}/gu, ''));
    if (predicted?.length === indices.length && predictionLetters?.length === letters.length &&
        predictionLetters.every((letter, p) => letter === letters[p])) {
        const spellings = { a: heb.patah, e: heb.segol, i: heb.hiriq, o: shortO, u: heb.kubuts };
        for (let p = stemOffset; p < indices.length - 1; p++) {
            const i = indices[p], a = characters[i].attributes;
            const next = characters[indices[p + 1]].attributes;
            const previousReading = readings.get(i);
            const feminine = letters.at(-1) === 'ة' && p === indices.length - 2;
            if (previousReading?.kind === 'dialect-consumed' || previousReading?.longVowel ||
                previousReading?.changes?.some(change => change.kind === 'vowel' &&
                    !(feminine && change.rule === 'feminine-imala'))) continue;
            const guess = predicted[p];
            const shortOWaw = guess?.value === 'o' && letters[p + 1] === 'و' && bareMater(next) && !next.sukoon;
            if (a.hasHamza || a.madda || a.madda_above || a.a_dead_mother ||
                'اوىي'.includes(letters[p]) || 'اوىي'.includes(letters[p + 1]) && !shortOWaw ||
                next.hasDaggerAlif || letters[p] === 'ة') continue;
            const from = hasSingleFatha(a) ? 'a' : hasSingleKasrah(a) ? 'i' : hasSingleDamma(a) ? 'u' : null;
            if (!from || !Object.hasOwn(spellings, guess?.value) || !(guess.confidence >= 0.90) ||
                feminine && !['a', 'e'].includes(guess.value) ||
                (previousReading?.vowelQuality ?? from) === guess.value) continue;
            vowel(i, guess.value, spellings[guess.value], 'neural-vowel-quality', false,
                previousReading?.vowelQuality ?? from);
            update(i, { neuralConfidence: guess.confidence });
            if (shortOWaw) update(indices[p + 1], { kind: 'dialect-consumed', bracketed: true,
                annotationSpelling: heb.waw, changes: [{ kind: 'consonant',
                    rule: 'short-o-orthographic-waw', from: 'و', to: '' }] });
        }
    }
    return readings;
}

export { resolveUrbanPalestinianReading };
