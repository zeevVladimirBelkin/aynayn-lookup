# Arabic Tashkeel data

The frequency tables retain weighted counts of vocalized words and nearby
spellings and stems. The weighted counts rank readings. For each proposed
mark the filter divides its number of supporting observations by the total
number of compatible observations plus one. Statistical only uses a
threshold of 0.86 for internal marks and 0.94 for final vowels. Nominal case endings also require
contextual or grammatical evidence. The model uses agreement among
compatible stem readings to recover internal marks in unlisted nominal
forms with clitics.

## The Arabic E-Book Corpus

Hallberg, A. (2024). *The Arabic E-Book Corpus*, version 1. University of
Gothenburg. The corpus contains Hindawi editions that are in the public domain
or licensed under CC BY 4.0. The model uses the following UTF-8 files from
`corpus-txt.zip`. [Dataset and license](https://doi.org/10.5878/7rbh-gy93)

| Book ID | Author and title | Weight | Accepted word occurrences |
| --- | --- | ---: | ---: |
| 24827196 | Kamel Kilani, أم سند وأم هند | 4 | 4338 |
| 29068503 | Kamel Kilani, يوليوس قيصر | 4 | 7669 |
| 31720251 | Kamel Kilani, حارسة النهر | 4 | 3120 |
| 48639135 | Kamel Kilani, العنكب الحزين | 4 | 4121 |
| 91639260 | Kamel Kilani, مخاطرات أم مازن | 4 | 6416 |
| 50259706 | Ahmad al-Hashimi, ميزان الذهب في صناعة شعر العرب | 2 | 7673 |
| 85925824 | Ahmad al-Hashimi, جواهر البلاغة | 2 | 3838 |
| 75352027 | Nabawiyya Musa, المطالعة العربية لمدارس البنات | 4 | 11 |
| 25703937 | al-Jahiz, الحنين إلى الأوطان | 1 | 1210 |

The following 17 editions added 206,420 accepted word occurrences at
weight 4. The selection uses at least 0.65 diacritic marks per letter and
at least 80% of words with marks.

| Book ID | Author and title |
| --- | --- |
| 18528352 | Frédéric H. Martens, قِصَصٌ صِينِيَّةٌ لِلْأَطْفَالِ |
| 30852913 | Thornton W. Burgess, مُغَامَرَاتُ السِّنْجَابِ ثرثار |
| 39260479 | Thornton W. Burgess, الْغُرَابُ بلاكي |
| 47360402 | Jack London, نِدَاءُ البَرِّيَّةِ |
| 48246418 | Daniel Defoe, روبنسون كروزو |
| 60835807 | Johanna Spyri, هايدي |
| 61704802 | Thornton W. Burgess, مُغَامَرَاتُ الظَّرِبَانِ جيمي |
| 62815719 | Thornton W. Burgess, مُغَامَرَاتُ الثَّعْلَبِ ريدي |
| 70359374 | Ilyas Antun, أحاديث روسية |
| 71417581 | Thornton W. Burgess, الْجَدَّةُ ثعلبة الْعَجُوزُ |
| 72647050 | Jules Verne, حول العالم في ٨٠ يومًا |
| 82863627 | Ibrahim Zaydan, نوادر الخلفاء |
| 83091497 | Stephen Crane, شارة الشجاعة الحمراء |
| 85203509 | Thornton W. Burgess, مُغَامَرَاتُ بريكلي بوركي |
| 93947286 | Thornton W. Burgess, مُغَامَرَاتُ بوب وايت |
| 95247424 | Thornton W. Burgess, مُغَامَرَاتُ الْقُنْدُسِ بادي |
| 95979613 | Thornton W. Burgess, مُغَامَرَاتُ الْفَأْرِ داني |

Dense passages from 98 additional prose editions contributed 354,780
word occurrences at weight 2. The selection excluded the held-out book
and eight-word matches to evaluation texts and deduplicated passages by
their unpointed spelling. The catalog numbers refer to the editions and
credits in The Arabic E-Book Corpus metadata.

```text
35250715 75241938 37141640 15249474 97307907 42915048 51519061 71715038
49180919 85931905 36973840 70606316 97086179 84859079 63139629 35163592
20406195 79724183 74831581 26063048 71975308 31824247 35392038 35386195
27482482 97024639 19519196 64861869 47074694 51740752 36271935 71941829
28175092 62468028 81584297 17468173 18061924 83862515 82724081 83820741
71961717 82096470 68086952 93849638 86159750 37240839 39170305 73824096
64731463 80286903 40792927 94915351 73614975 42529636 95920492 84151709
85949170 53595179 42414252 27060507 38291373 71503171 90627571 83972649
95147413 49241384 95925062 19086314 83584295 91869286 95179747 70241851
37252582 29361909 18472906 62538293 31539728 31309463 86085948 39506480
41929628 50271702 80735394 83171415 28184294 29183694 79190709 15383148
82514958 39246850 37382716 19479368 70491730 38697074 95868042 95253796
27271725 64182791
```

## BAREC-10M

Elmadani, Wizani, Taha Thomure and Habash (2026). Raw text from the
training documents labeled `Emarati Curriculum` at revision
`1c60f0a9305d5840754e03b7ad12644170a8803f` contributed 210,001 accepted
word occurrences at weight 2. The selection kept densely pointed
passages, excluded duplicates and screened for eight-word matches to
evaluation texts. The dataset is licensed under
[CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt).
[Data and metadata](https://huggingface.co/datasets/CAMeL-Lab/BAREC-10M/tree/1c60f0a9305d5840754e03b7ad12644170a8803f/Data) ·
[Dataset paper](https://aclanthology.org/2026.lrec-1.921/)

## Additional sources

- Hana Kassas, *Arabic Level One*. Reading passages from chapters 11.7 and
  12.8, licensed under CC BY 4.0. The pointing filter retained four word
  occurrences at weight 4. [Chapter 11.7](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_One/11%3A_At_The_University/11.07%3A_Reading_Text) · [Chapter 12.8](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_One/12%3A_Living_and_Working/12.08%3A_Reading_Text)
- Kulkarni et al., *ClArTTS*. The text transcriptions of the first 40 training
  rows at revision `2f6e820abba8b5168b346c43479a324d8d37e35a` contributed
  329 word occurrences at weight 1. A further selection from the text
  columns of the 26 training shards contributed 75,080 occurrences at
  weight 1 after duplicate and evaluation-overlap filtering. The dataset
  is licensed under CC BY 4.0.
  [Dataset and license](https://huggingface.co/datasets/MBZUAI/ClArTTS)
- Nahw.ai, *Nahw Arabic Tashkeel Speech Dataset*. A selection of 75
  distinct transcribed passages at revision
  `67fe23fcce97629d29353498e74323d8775946b3` contributed 371 word
  occurrences at weight 2. The dataset is licensed under CC BY 4.0.
  [Dataset and license](https://huggingface.co/datasets/NahwAI/arabic-tashkeel-speech)
- Toyin et al., *ArVoice*. The text transcriptions of the Arabic Speech
  Corpus subset (`Human_3` train split, revision
  `98ade23b24851329f0a528dac4edc0f453f71121`) contributed 11,862 word
  occurrences at weight 2. The dataset is licensed under CC BY 4.0.
  [Selected subset](https://huggingface.co/datasets/MBZUAI/ArVoice/tree/98ade23b24851329f0a528dac4edc0f453f71121/Human_3) ·
  [Dataset paper](https://www.isca-archive.org/interspeech_2025/toyin25_interspeech.html)
- Hanaa Alkassas, Layla Bahar Al-Aloom and Samira Murtada, *Introduction to
  Arabic II*. Grammar section 2.6 contributed 43 word occurrences at weight 4.
  [Lesson and CC BY 4.0 license](https://human.libretexts.org/Bookshelves/Languages/Arabic/Introduction_to_Arabic_II_%28Hanaa_Alkassas_Layla_Bahar_Al-Aloom_and_Samira_Murtada%29/02%253A_My_School_and_My_Studies/2.06%253A_Grammar_%281%29)
- *Arabic Level Three*, Hana Kassas and LibreTexts. Grammar sections 4.3
  and 7.2 contributed 12 and 29 word occurrences respectively at weight 4.
  [Section 4.3 and CC BY 4.0 license](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_Three/04%3A_Personal_Appearance/4.03%3A_Grammar_Rules_for_Using_Body_Parts_in_Arabic) · [Section 7.2 and CC BY 4.0 license](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_Three/07%253A_Food_and_Meals/7.02%253A_Negating_the_Past_Tense_in_Arabic_with)

## Tanzil Quran Text

The complete Tanzil Quran Text in the Simple Plain edition, version 1.1,
provided 6,236 verses and 78,218 counted word occurrences at weight 1. Each
verse is processed separately and the general pointing filter is skipped for
this edition. The frequency file carries the publisher's copyright and
terms from the original download. The published text is licensed under
[CC BY 3.0](LICENSE-CC-BY-3.0.txt) with the stated Tanzil text terms.
[Official text and edition](https://tanzil.net/download/) · [Tanzil text terms](https://tanzil.net/docs/text_license)

The numbered source file has SHA-256
`99e5c6c43076f63aa81f9f22e5017dce477ee6d912bfb2a6b57c0c7931f4edfc`.

## Global Storybooks

The Arabic vowelled editions below contributed 394 word occurrences at
weight 4. Each story is marked CC BY in the source repository.
[Arabic editions and attribution at revision 0659a29](https://github.com/global-asp/gasp-alternates/tree/0659a2993e667a17896395d2821d1f0cdad6034e/ar-diacritics)

| Story ID | Text | Arabic translation | Accepted word occurrences |
| --- | --- | --- | ---: |
| 0027 | Ursula Nafula | Heba Tesheh, Maaouia Haj Mabrouk | 131 |
| 0089 | Ursula Nafula | Heba Tesheh, Maaouia Haj Mabrouk | 129 |
| 0210 | Ingrid Schechter | Heba Tesheh, Maaouia Haj Mabrouk | 56 |
| 0302 | Deborah Namugosa, Beatrice Nabune, Alison Tukei, Rose Sabano | Hanadi Traifeh, Maaouia Haj Mabrouk | 20 |
| 0327 | Zanele Buthelezi, Thembani Dladla, Clare Verbeek | Maaouia Haj Mabrouk | 58 |

An additional ten editions contributed 836 accepted word occurrences at
weight 4 under the same source terms.

| Story ID | Text | Arabic translation |
| --- | --- | --- |
| 0001 | Cornelius Gulere | Hanadi Traifeh, Maaouia Haj Mabrouk |
| 0004 | Fabian Wakholi | Heba Tesheh, Maaouia Haj Mabrouk |
| 0008 | Nina Orange | Heba Tesheh, Maaouia Haj Mabrouk |
| 0087 | Letta Machoga | Hanadi Traifeh, Maaouia Haj Mabrouk |
| 0095 | Michael Oguttu | Heba Tesheh, Maaouia Haj Mabrouk |
| 0111 | Basilio Gimo, David Ker | Heba Tesheh, Maaouia Haj Mabrouk |
| 0156 | Christian G. | Hanadi Traifeh, Maaouia Haj Mabrouk |
| 0296 | Humphreys Odunga | Maaouia Haj Mabrouk |
| 0337 | Southern African Folktale | Abrar Wafa, Maaouia Haj Mabrouk |
| 0342 | Adelheid Marie Bwire | Heba Tesheh, Maaouia Haj Mabrouk |

## Kuwait Scientific Encyclopedia for Children

The publisher’s public article API supplied the selection from volumes 11,
14 and 16. The 255 selected articles contributed 55,772 word occurrences
at weight 4. The input excluded the held-out article on rodents. The
packaged frequency table retains counts of word forms and short
combinations.
[Official article site](https://www.aspdkw.com/) · [Encyclopedia and publisher](https://sdr.shjlib.gov.ae/handle/123456789/31102)

| Volume | Selected articles |
| --- | ---: |
| 11 | 61 |
| 14 | 128 |
| 16 | 66 |

## Prophetic hadiths

HadeethEnc supplied 78,979 accepted word occurrences at weight 1. The
training input uses the Arabic text field of the official CSV export.
The export contained 3,582 entries and identified its version as 1.8.0,
dated 2026-10-14. [Source and terms](https://hadeethenc.com/ar/home)

## Grammar textbooks

- Muhammad ibn Ajurrum, *Al-Ajurrumiyya*. The vocalized digital edition
  at revision 490040 contributed 975 word occurrences at weight 2.
  [Wikisource edition and contributors](https://ar.wikisource.org/w/index.php?oldid=490040)
- Ibn Hisham al-Ansari, *Qatr al-Nada wa-ball al-Sada*. The digital edition
  at revision 498519 contributed 142 word occurrences at weight 2.
  [Wikisource edition and contributors](https://ar.wikisource.org/w/index.php?oldid=498519)

## Build

Context keys appear once in a shared dictionary. Each reading with context
evidence stores a row number. Typed arrays hold the key IDs, weighted
counts, and observation counts for that row.

Run `node tools/build-tashkeel-model.mjs corpus.json src/lex/tashkeel/model-data.js`
from the extension repository. The input is a JSON array of objects with
`file` and positive integer `weight` fields. Paths are relative to the
manifest. Use UTF-8 plain text for ordinary inputs and `"format": "tanzil"`
for the complete, numbered Tanzil download. Use `"advisory": true` to
increase the ranking weight of matching readings and contexts while
keeping the number of supporting observations unchanged. Archives,
original texts and audio are training inputs kept outside extension
packages.

## Rawi inference in the extension

Transliteration uses certain syntax-derived endings even when Arabic
source restoration is disabled. Provider queries use the source-based
reading and lookup variants.

When **Arabic — Restore Harakat (Tashkeel)** is enabled, the restoration
mode controls how the result window adds marks to the first-stage reading.

| Mode | How it fills gaps |
| --- | --- |
| Balanced (filtered Rawi) | The default. Checks Rawi proposals against corpus counts, morphology and syntactic evidence. |
| Higher coverage (Rawi) | Adds compatible Rawi proposals directly, with a higher risk of errors. |
| Statistical only (AynAyn) | Uses the statistical AynAyn reading from the local tables. |
| Unconditional only | Uses the fixed first-stage recovery and certain syntactic endings without neural or statistical proposals. |

Balanced uses the following flow. Higher coverage merges compatible
proposals from step 2 into the reading. Statistical only displays the
statistical reading prepared in step 1 and keeps Rawi idle.
Unconditional only uses the same fixed recovery and certain endings as Balanced,
without loading Rawi, statistical gap filling, or the optional experimental
poetry and dictionary-agreement stages.

Each restored mark retains its direct provenance for downstream dialect
rules:

| Origin category | Token source |
| --- | --- |
| Written or recovered by the fixed stage | `original`, `unconditional` |
| Rawi proposal accepted by the Balanced statistical/morphosyntactic filter | `rawi_confirmed` |
| Compatible Rawi proposal without corpus confirmation in Higher coverage | `rawi_unfiltered` |
| Statistical-only proposal or fallback | `statistical` |

Statistical restoration and Balanced corpus confirmation retain measured
per-mark corpus support when available. Other proposals, including unfiltered
Rawi output, carry null confidence. Original and unconditionally recovered
marks carry confidence 1. These fields describe each mark's direct source
and support. The dependence of later recovery on inferred morphology remains
partially modelled.

1. **Prepare the first-stage reading.** The window displays the statistical
   AynAyn reading while neural inference runs. For the hybrid reading,
   ordinary AynAyn recovery supplies the fixed marks together with any marks
   written in the source. A clicked word uses its saved passage for context.
   All four modes also use the rule-based Arabic parser on source
   spellings. The trees can supply an ending when they agree on the
   mark and a separate grammatical cue establishes it. Cues include a
   governing preposition, an explicitly marked إِنَّ or أَنَّ, and
   أَنْ with a regular imperfect verb. The parser follows government
   through compound prepositions and demonstratives. An agreeing adjective
   or conjunct can inherit a case established in the same unpruned tree.
   Construct complements can receive a genitive supported by the written
   or governed head. Clitic boundaries locate an ending on the stem
   before an attached pronoun. Morphology or attested inflection must
   support the written form. Source marks take precedence.
   Agreement among unpruned trees can also establish the accusative on
   day expressions such as يَوْمَ الجُمُعَةِ. An explicitly pointed
   copula and a written nominative subject can establish accusative
   nunation on a compatible feminine singular participial predicate
   ending in tāʾ marbūṭa.
2. **Generate proposals locally.** On the first eligible request in a result
   window, a worker loads the shared `onnxruntime/` directory, the Rawi
   Ensemble INT8 model and its vocabulary. It reuses a single-threaded WASM
   session for subsequent requests in that window. The model takes the
   original Arabic passages as bare letters with spaces between words.
   Passage breaks include line breaks, punctuation and non-Arabic parts.
   Batches follow word boundaries and contain up to 1,024 characters
   including spaces. The worker maps the predicted classes to marks at the
   original letter positions. [Model attribution](rawi/vendor/rawi/NOTICE.md)
3. **Choose the evidence for each word.** The bundled table supplies readings
   of the same spelling that agree with the source and ordinary recovery.
   The filter looks at neighboring spellings and stems, including extended
   contexts around prepositions. The previous word can contribute its
   first-stage marks.
   Stored contexts have at least eight observations before filtering for
   compatibility. The first usable context distinguishes the compatible
   readings and meets the internal-mark confidence threshold for their
   combined support. When no such context is available,
   use the overall counts for the compatible readings of that word form.
   After a governing preposition, prefer table readings that allow a
   nonverbal interpretation. A preposition with an attached object
   pronoun already has its complement.
   Written argument cases, a personal subject pronoun, or a recognized
   mood marker can corroborate verbal features in every available tree.
   Balanced and Statistical only use these features to check whole-word
   readings before comparing corpus support.
   In an agreed adjectival attachment with a grounded head case, the
   expected singular or dual number and known gender can rule out
   contradictory corpus readings. The original counts remain available
   when no compatible reading confirms the agreement.
4. **Check each proposed mark.** Divide the observations supporting that
   mark by the total observations for the chosen evidence plus one. Accept
   a mark at 0.84 confidence, or at 0.94 for final vowels, including
   fathatan written before a final alif. A selected context governs the
   decision even when the word-form counts favor the proposal. Keep the
   source and first-stage marks and add supported marks in the remaining
   positions. After a governing preposition, omit a newly proposed
   ending that makes the reading exclusively verbal and retain compatible
   internal marks. New sukun is added only on waw (`و`) or ya (`ي`).

   For a definite form absent from the word-form table, Balanced can use
   the stem table to confirm internal marks proposed by Rawi. The
   compatible stem observations must reach 0.94 confidence. A proposal
   that conflicts with a fixed vowel is ineligible for this fallback.
   Independent case rules continue to determine the final vowel.

   Balanced can use the 0.84 threshold for a proposed short case vowel
   when every complete tree in an unpruned analysis of the source
   gives the same ending. Corpus evidence still has to reach that
   threshold for the proposal. A syntactically determined ending
   added in step 1 takes precedence over a conflicting proposal.
   For an internal verb mark, an unpruned whole-verb analysis can
   corroborate a proposal at 0.80 when all compatible corpus readings
   support that mark and at least one matches the proposal's internal
   marks. A compatible shape is a complete combination of features
   from a single tree.

   A governing preposition or confirmed attached preposition can
   confirm Rawi's proposed final kasra on a simple declinable form with
   a definite article. The proposed ending must be genitive in all
   compatible analyses. This confirmation skips the first word of a
   recognized compound ordinal.

   In recognized verb contexts, compare the proposal with the regular
   imperfect templates compatible with the existing marks. This applies
   to `لن`, `لَمْ`, `سَوْفَ` and an unambiguous attached future `سـ`.
   If the proposal fits a template, an internal mark shared by all the
   compatible templates uses 0.80 confidence. The governed ending and
   the vowel on a resolved future prefix can confirm a matching proposal
   directly from morphology, including for an unlisted form.
5. **Update the display.** Apply the confirmed reading to the current
   result. The original spelling and source-based variants supply provider
   queries. If the worker fails, the result uses the statistical AynAyn
   reading.

## Evaluation

### Accuracy and coverage

Run `node --experimental-vm-modules tools/evaluate-tashkeel-model.cjs reference.txt`
with a held-out, vocalized UTF-8 reference. An optional second argument
selects another generated statistical table. The utility compares ordinary
AynAyn recovery with statistical recovery and reports counts in JSON.

The primary criterion for model selection is the **percentage of incorrect
marks among all placed marks**, calculated as `100 × incorrect / (correct + incorrect)`.
Report omissions as `100 × omitted / reference marks`. These rates use the
final reading, including the first-stage marks. A letter is counted once
in the letter error rate if any mark is incorrect or omitted.

For each passage, give every engine the same Arabic words stripped of
their marks. Score readings against the reference by base letter and
compare marks independently of their order. Count sukun only on waw and
ya in both the reference and the output. A mark absent from the reference
at that position counts as incorrect. A reference mark absent from the
output counts as omitted. A substituted vowel contributes to both counts.
If a news word has two accepted references, choose the one with fewer
incorrect marks, breaking ties by omitted marks. The primary reference
supplies the denominator for the omission rate.

### Comparative benchmark

| Selection | Reference | Words | Letters |
| --- | --- | ---: | ---: |
| WikiNewsMax | Evaluation documents from `WikiNewsMax.tsv` | 3,121 | 14,852 |
| Kilani | Vocalized book `28183971.txt` by Kamel Kilani | 1,250 | 5,314 |
| Kuwait | Held-out encyclopedia article on rodents | 187 | 935 |
| Total | | 4,558 | 21,101 |

WikiNewsMax is partitioned by document, with every fourth document assigned
to development. The comparison uses aligned runs of four to 32 words with
pointed references. The two plain-text references are split at punctuation
or line breaks and retain passages of at least four Arabic words with
marks on at least 90% of the words. Word boundaries and base letters are
checked against the input before scoring.

Report development results separately. For the combined test result, sum
the counts for the three selections before calculating percentages.
The overlap check matches runs of eight consecutive normalized words
between the corpus inputs and the evaluation references. Screen added
corpus passages for these matches before building the tables. Report
any additional overlap analysis with the corpus revision it uses.

### Package and latency checks

Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\test\arabic-tashkeel.test.ps1`
from the repository root. The tests check source and packaged behavior,
including context precedence, word-form fallback, source spelling and
provider queries. They also compare source and packaged files by SHA-256.

For the browser check, use a disposable Chromium profile and load the
unpacked Chrome build with `--disable-extensions-except` and
`--load-extension`. Open an Arabic result in Statistical only, then
switch to Balanced and Higher coverage. Check that the statistical
reading is available on its own, that the Rawi modes update the open
display and that disabling the setting restores the ordinary reading.
The runtime check can run with external HTTP requests blocked.

For latency, measure from worker creation to the first prediction for
the cold run. This includes loading the runtime and model. With the same
worker active, repeat each input length seven times and report the median
prediction time. Record the browser and the length of each input in
characters including spaces.

## Supplemental UniMorph reading index

The derived unimorph-readings.js is CC BY-SA 3.0, from pinned UniMorph Arabic ara_atb and ara_new (revision e9b7521ab75e3a7da6f996a428031164993e6f19). See ../semitic/lemma-data/README-UniMorph-Arabic.md and ../semitic/lemma-data/NOTICE.md for upstream credits, and LICENSE-CC-BY-SA-3.0.txt. Exact spellings intersect the existing corpus vocabulary; duplicates and malformed conflicting-vowel forms removed; wasla normalized to alif. Hexadecimal per-letter mark sets preserve incomplete forms; no frequencies are synthesized.
