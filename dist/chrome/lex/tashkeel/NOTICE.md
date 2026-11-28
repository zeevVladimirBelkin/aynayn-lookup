# Arabic Tashkeel data

The frequency tables retain weighted counts of vocalized words and nearby
spellings and stems. The weighted counts rank readings. For each proposed
mark the filter divides its number of supporting observations by the total
number of compatible observations plus one. The threshold is 0.88 for
internal marks and 0.94 for final vowels. Nominal case endings also require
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

## Additional sources

- Hana Kassas, *Arabic Level One*. Reading passages from chapters 11.7 and
  12.8, licensed under CC BY 4.0. The pointing filter retained four word
  occurrences at weight 4. [Chapter 11.7](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_One/11%3A_At_The_University/11.07%3A_Reading_Text) · [Chapter 12.8](https://human.libretexts.org/Bookshelves/Languages/Arabic/Arabic_Level_One/12%3A_Living_and_Working/12.08%3A_Reading_Text)
- Kulkarni et al., *ClArTTS*. The text transcriptions of the first 40 training
  rows at revision `2f6e820abba8b5168b346c43479a324d8d37e35a` contributed
  329 word occurrences at weight 1. The dataset is licensed under CC BY 4.0.
  [Dataset and license](https://huggingface.co/datasets/MBZUAI/ClArTTS/blob/2f6e820abba8b5168b346c43479a324d8d37e35a/README.md)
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

## Tashkeela

Taha Zerrouki collected *Tashkeela*. The training inputs come from the
UTF-8 archive version 0.3. SourceForge lists [GNU GPL v2](LICENSE-TASHKEELA-GPL-2.0.txt)
for the corpus. The tables contain counts extracted from the selections
below. [Corpus archive](https://sourceforge.net/projects/tashkeela/files/) ·
[Zerrouki and Balla, Data in Brief (2017)](https://doi.org/10.1016/j.dib.2017.01.011)

- The modern book files `texts.txt/msa/كتب حديثة/u01.txt` through `u12.txt`
  contributed 290,617 accepted word occurrences at weight 2.
- The two Al Jazeera files in `texts.txt/msa/aljazeera/` contributed 37,498
  accepted word occurrences at weight 4.
- A sample of 1,792 numbered paragraphs from *Tafsir Ibn Abi Hatim al-Razi*
  (`texts.txt/تفسير ابن أبي حاتم.txt`) contributed 46,967 occurrences of
  readings already present in the main corpus. The digital edition
  carries a note about automatic preparation and differences from the
  print edition. The extraction removed marked verse quotations and 303
  additional fragments matching the Tanzil text. The remaining
  occurrences contribute weight 1 to
  ranking existing readings and contexts.

The modern book and news inputs excluded 799 fragments whose unpointed
text duplicated training or evaluation passages.

## TigreGotico Arabic diacritized text

Tigre Gótico Lda's `arabic_diacritized_text` training split at revision
`b9ac17960a5d01bd110267a0b736ab844ad30f71` contributed 343,543 accepted word
occurrences from 31,000 sampled passages at weight 1. The bundled tables
retain counts of word forms and short contexts from the sample. The dataset
license is unspecified in the upstream repository.
[Source revision](https://huggingface.co/datasets/TigreGotico/arabic_diacritized_text/commit/b9ac17960a5d01bd110267a0b736ab844ad30f71)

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

Run `node tools/build-tashkeel-model.mjs corpus.json src/lex/tashkeel/model-data.js`
from the extension repository. The input is a JSON array of objects with
`file` and positive integer `weight` fields. Paths are relative to the
manifest. Use UTF-8 plain text for ordinary inputs and `"format": "tanzil"`
for the complete, numbered Tanzil download. Use `"advisory": true` to
increase the ranking weight of matching readings and contexts while
keeping the number of supporting observations unchanged. Archives,
original texts and audio are training inputs kept outside extension
packages.

## Evaluation

Run `node --experimental-vm-modules tools/evaluate-tashkeel-model.cjs reference.txt`
with a held-out, vocalized UTF-8 reference. An optional second argument
selects another generated model.

The primary criterion for model selection is the **percentage of incorrect
marks among all placed marks**. Report omissions separately as a percentage
of reference marks. A substituted vowel contributes to both counts.
