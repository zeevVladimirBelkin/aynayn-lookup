# Hebrew, Aramaic and Arabic lookup data

These uncompressed UTF-8 tables supply local single-word lookup candidates.
Each row starts with a normalized spelling and continues with lemmas or roots,
separated by tabs. The tables and their source materials retain their respective
licenses.

## Arabic

**unimorph-ar.tsv** derives from the Modern Standard Arabic paradigms annotated
by Salam Khalifa and Nizar Habash (CAMeL Lab, NYU Abu Dhabi). Their `ara_atb`
and `ara_new` tables contain inflections generated with CalimaStar. Each export
row groups readings under one consonantal spelling. Verb readings have a
`V:` prefix so that article-bearing words select nominal readings. A reading may carry a
different dictionary form after `|`. The export omits final short vowels
and productive definite articles from indexed readings and supplies the predictable
fatha before long alif and at the end of regular perfect verb headwords.
The derived table is distributed under CC BY-SA 3.0. [License](LICENSE-CC-BY-SA-3.0.txt) · [Upstream documentation and credits](README-UniMorph-Arabic.md) · [Pinned UniMorph Arabic source](https://github.com/unimorph/ara/tree/e9b7521ab75e3a7da6f996a428031164993e6f19)

Run the exporter with both pinned files in the input directory.

```powershell
python -B tools/build-arabic-lemma-data.py .\arabic-inputs src/lex/semitic/lemma-data/unimorph-ar.tsv
```

**unimorph-ar-plurals.js** is a compact derived index from the same pinned
`ara_atb` and `ara_new` sources and is likewise distributed under CC BY-SA 3.0.
It retains nominal plural forms with nontransparent plural morphology,
their dictionary lemmas, form/lemma gender when available, and diptote
evidence from indefinite genitive/accusative paradigms. The export uses
a conservative spelling heuristic to exclude regular suffixes; it is
not an exhaustive linguistic classification of all plurals.

Reproduce it from the same SHA-256-verified inputs:

```powershell
node tools/build-arabic-plural-data.cjs .\arabic-inputs src/lex/semitic/lemma-data/unimorph-ar-plurals.js
```

The supplemental noun and verb readings used by the lookup rules follow the Cairo Arabic
Language Academy's *al-Muʿjam al-Wasīṭ*. [بصر](https://www.arabicacademy.gov.eg/ar/search_engine/roots/بصر) · [دبر](https://www.arabicacademy.gov.eg/ar/search_engine/roots/دبر) · [ضغث](https://www.arabicacademy.gov.eg/ar/search_engine/roots/ضغث) · [ضغن](https://www.arabicacademy.gov.eg/ar/search_engine/roots/ضغن) · [صلب](https://www.arabicacademy.gov.eg/ar/search_engine/roots/صلب) · [نعم](https://www.arabicacademy.gov.eg/ar/search_engine/roots/نعم) · [عشي](https://www.arabicacademy.gov.eg/ar/محرك-البحث/العشي) · [أَهْوَى](https://www.arabicacademy.gov.eg/ar/محرك-البحث/أهوى)
[أمانيّ](https://www.arabicacademy.gov.eg/ar/search_engine/roots/مني) · [مليون](https://www.arabicacademy.gov.eg/ar/search_engine/roots/مليون) · [وصيّ](https://www.arabicacademy.gov.eg/ar/search_engine/roots/وصي) · [نجّى](https://www.arabicacademy.gov.eg/ar/search_engine/roots/نجو) · [عصى](https://www.arabicacademy.gov.eg/ar/search_engine/roots/عصي)
[عَبْد](https://www.arabicacademy.gov.eg/ar/search_engine/roots/عبد) · [إِلَه](https://www.arabicacademy.gov.eg/ar/search_engine/roots/أله) · [مَلَك](https://www.arabicacademy.gov.eg/ar/search_engine/roots/ملك) · [رُؤْيَا](https://www.arabicacademy.gov.eg/ar/search_engine/roots/رأي) · [فَرْج](https://www.arabicacademy.gov.eg/ar/search_engine/roots/فرج)

## Hebrew

**simplemma-he.tsv** comes from Adrien Barbaresi and the contributors to
Simplemma 2.0.0. The export decodes the Hebrew front-coded table, removes
diacritics and keeps single-word readings. The upstream code is
[MIT-licensed](LICENSE-SIMPLEMMA-MIT.txt). Simplemma lists license terms for its
dictionary sources separately. Its Hebrew build includes reviewed overrides
from Universal Dependencies training data. The Hebrew HTB data is
[CC BY-NC-SA 4.0](LICENSE-CC-BY-NC-SA-4.0.txt). The noncommercial terms apply to
that material. [Simplemma dictionary sources](https://github.com/adbar/simplemma/blob/v2.0.0/README.md#credits-and-licenses) · [Hebrew override pipeline](https://github.com/adbar/simplemma/blob/v2.0.0/training/README.rst#the-dictionary-data-pipeline) · [UD Hebrew HTB contributors and license](https://universaldependencies.org/treebanks/he_htb/)

**diverse-lemmas-he.tsv** derives from `@hg0428/diverse-lemmas-data` 1.0.0 by
hg0428. The export uses both Hebrew tables and removes pairs already present
in Simplemma as well as pairs that repeat the input. The published
[npm metadata](diverse-lemmas-data-package.json) declares MIT. The package
describes its Hebrew sources as a custom dictionary, Stanza and verb
conjugations. The tarballs omit a standalone license file, so the standard
[MIT license text](LICENSE-DIVERSE-LEMMAS-MIT.txt) accompanies the npm metadata.
[Upstream package](https://www.npmjs.com/package/@hg0428/diverse-lemmas-data) · [Hebrew lemmas](https://unpkg.com/@hg0428/diverse-lemmas-data@1.0.0/he/lemmas.json) · [Hebrew ambiguity map](https://unpkg.com/@hg0428/diverse-lemmas-data@1.0.0/he/ambiguity_map.json)

### Pointed Hebrew

**oshb-he-pointed.tsv** derives from the Open Scriptures Hebrew Bible Project
and Hebrew Lexicon. The export joins the parts of each Hebrew word in the
Westminster Leningrad Codex and looks up the pointed headword by its Strong
number. It indexes pointed and unpointed spellings of the original word and
unpointed headwords. Lookup keys keep niqqud and omit cantillation and meteg.
[CC BY 4.0](LICENSE-CC-BY-4.0.txt) · [Upstream license and attribution](LICENSE-OSHB.md) · [Pinned OSHB corpus](https://github.com/openscriptures/morphhb/tree/db6c5c9b46b8f39346f10915ddb1a70dcd429901) · [Pinned Hebrew Lexicon](https://github.com/openscriptures/HebrewLexicon/tree/21c9add13bc727d3a951361778e97e3ff7afd1ce)

**unimorph-he-pointed.tsv** derives from UniMorph's vocalized Hebrew paradigms
annotated by Omer Goldman from Wiktionary. The export retains single-word
pointed forms and lemmas and indexes their unpointed headwords.
[CC BY-SA 3.0](LICENSE-CC-BY-SA-3.0.txt) · [Pinned UniMorph source and credits](https://github.com/unimorph/heb/tree/b2bff12338caa1922e6aeea128c617730f93d334)

Regenerate these tables with the pinned OSHB tarball as `oshb.tar.gz`, the
pinned lexicon file as `HebrewStrong.xml` and the pinned UniMorph file as
`heb_voc` in the input directory.

```powershell
python -B tools/build-semitic-lemma-data.py --pointed-only .\pointed-hebrew-inputs src/lex/semitic/lemma-data
```

## Aramaic

**macula-arc.tsv** derives from MACULA Hebrew Linguistic Datasets, available at
<https://github.com/Clear-Bible/macula-hebrew/>, © 2022–2024 Biblica, Inc. The
linguistic annotations include work by the Open Scriptures Hebrew Bible
Project. The export joins the annotated parts of Aramaic words and retains
the lemma when a single lexical head can be identified. It uses the chapters
containing Aramaic in Genesis, Jeremiah, Daniel and Ezra.
[CC BY 4.0](LICENSE-CC-BY-4.0.txt) · [MACULA source notice](LICENSE-MACULA.md) · [Pinned MACULA revision](https://github.com/Clear-Bible/macula-hebrew/tree/47db250bd55d0d8577f2a94fba114ef16c35b23c)

**kaikki-arc.tsv** derives from English Wiktionary contributors through Tatu
Ylonen's Kaikki and Wiktextract extraction of October 30, 2026, from the
October 1, 2026 Wiktionary dump. The export keeps attested form, inflection
and alternate-spelling links in square script and removes pairs already
found in MACULA. Entry histories in English Wiktionary list the contributors.
This table is available under [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt).
[Kaikki Aramaic](https://kaikki.org/dictionary/Aramaic/index.html) · [Wiktionary copyrights](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)

The reviewed Talmudic links for `אמרינן` and `למימר` follow the headwords in
Marcus Jastrow's public-domain dictionary as digitized by Sefaria.
[Jastrow](https://www.sefaria.org/Jastrow) · [Sefaria lexicon data](https://developers.sefaria.org/docs/lexicon-docs)

## Aramaic Root Atlas

Jose Fresco Benaim's [Aramaic Root Atlas](https://github.com/Jossifresben/aramaic-root-atlas/tree/c91369a22378c0236accb6a8050685cbabb7303f)
supplies the [Apache-2.0 root extractor](LICENSE-ATLAS-APACHE-2.0.txt), the
curated roots and the corpus inputs used for the exports. The generator
runs the original Python extractor offline, keeps analyses the extractor
scores at 0.8 or higher, and reprojects roots to the spelling of each
index. The scores are heuristic. The extension uses these roots as
fallbacks for square-script lookups and as candidates for Syriac lookups.
The [upstream corpus notices](LICENSE-ATLAS-DATA.md) credit the specific
texts used by Atlas.

| File | Source corpora |
| --- | --- |
| `atlas-square.tsv` | Biblical Aramaic from Sefaria/WLC and Targum Jonathan from Sefaria under CC BY-SA 4.0. Targums to the Writings from Sefaria public-domain editions. The combined table is available under [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt). |
| `atlas-syriac.tsv` | The public-domain BFBS Peshitta New Testament via Dukhrana and SEDRA. Ephrem's *Hymns on Nisibis* and other works via the Digital Syriac Corpus under CC BY 4.0. The combined table is available under [CC BY 4.0](LICENSE-CC-BY-4.0.txt). |

The source snapshot also contains separate Peshitta Old Testament and SEDRA
cache materials with noncommercial terms. Atlas's Onkelos fetch script and
data notice identify different license terms for that corpus. The two atlas
tables above use the six listed corpora.

## Regenerating the tables

Use Python 3.10 or later and the following inputs in one directory.

| Path | Input |
| --- | --- |
| `simplemma-he.plzma` | [Simplemma Hebrew data](https://github.com/adbar/simplemma/blob/v2.0.0/simplemma/strategies/dictionaries/data/he.plzma), SHA-256 `3387feba003f746dd5bf79ae2ff946ca339eca395790c07212b3d0382f141df1` |
| `simplemma-frontcode.py` | [Simplemma 2.0.0 decoder](https://github.com/adbar/simplemma/blob/v2.0.0/simplemma/strategies/dictionaries/frontcode.py) |
| `diverse-house-lemmas.json` | Hebrew `lemmas.json` from the pinned npm package above, SHA-256 `2a0651d6fc95176759935ef2fc27fb643f4dabcdfa0e41c5307b497d4e513bf7` |
| `diverse-house-ambiguity.json` | Hebrew `ambiguity_map.json` from the same package, SHA-256 `b3e29e3b40ac58d3d8b7d66776c781c118a660148fe4ff50fb68371b3ca60f6d` |
| `kaikki-aramaic.jsonl` | Kaikki's Aramaic JSONL, SHA-256 `8f415e72c0eec72369b90052f3d31e30a1ee46f34daf43acc36dbc6d1a293c93` |
| `macula/` | The `WLC/lowfat` XML files for Genesis 31, Jeremiah 10, Ezra 4–7 and Daniel 2–7 from the pinned MACULA revision above |
| `atlas/` | The pinned Atlas checkout with the extractor, corpus CSVs, `known_roots.json` and `stopwords.json` |

```powershell
python -B tools/build-semitic-lemma-data.py .\semitic-inputs src/lex/semitic/lemma-data
```
