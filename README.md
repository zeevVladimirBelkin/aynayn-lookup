# ע\ع (Ayn\Ayn) Lookup

AynAyn is a multilingual text-research companion for Arabic, Syriac/Aramaic,
Hebrew, Ge'ez/Ethiopic, and related material. Enter text in the extension, or
select it on a webpage, to open a dedicated research window with
transliteration and configurable lookup sources.

The project dates back to 2009, when it began as a Mozilla XUL add-on.
The current version is a modern WebExtension port that retains the familiar
research workflow while updating the implementation and providers for current
browsers.

## Availability

- [Chrome Web Store](https://chromewebstore.google.com/detail/hoadinodgndhloefejgifbimjdnkcgcb)
- [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/dlnofpgjhnfpafjpojneomadmijlfhkf)
- [Official website and Firefox installation instructions](https://aynay.in/)

## What it does

- Transliterates Arabic, Syriac, Phoenician, and Imperial Aramaic into Hebrew
  writing, preserving vocalization where applicable.
- Transliterates Korean Hangul offline in Latin or Cyrillic script.
- Converts Mandarin Bopomofo (Zhuyin) to tone-marked Hanyu Pinyin offline.
- Generates useful word forms and lets you drill into individual words from a
  multiword lookup.
- Opens enabled dictionaries, translation services, encyclopedias,
  etymological references, Wikimedia projects, and web-search sources.
- Uses Wikipedia language links to find an article about the same subject in
  other enabled languages.
- Keeps a searchable local lookup history with starred entries, editable
  research notes, transliteration-aware search and JSON backup and restore.
- Lets you choose the sources used in the Options page.

An internet connection is needed for external lookup sources; their content
and availability are controlled by their respective providers. Transliteration
itself runs locally in the browser.

## Use it

1. Click the AynAyn toolbar button and enter or paste text, then start a
   lookup.
2. Or select text on any webpage and use the **Ayn Ayn …** context-menu
   command.
3. Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>0</kbd> to look up the current
   selection with the keyboard shortcut.
4. In the result window, click a word to research it independently while
   keeping the original text available.

Use the Options page to enable or disable translation, dictionary, search,
and Wikimedia sources. Preferences are saved automatically.

Under **Translit → Indic scripts → Devanagari / Brahmi / Gupta**, choose **Hindi** or **Sanskrit**.
All three input scripts share this checkbox and every ISO/Reading setting.
Brahmi and Gupta input uses Brahmi Unicode characters (U+11000–U+1107F),
adapted to equivalent Devanagari letters for the existing reading pipeline.
The original text and clickable word identities are preserved. Bengali/Assamese,
Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam and Sinhala controls
are also on **Indic scripts**.

On **Translation**, **Look up Brahmi / Gupta text in Devanagari** is enabled
by default. It sends the equivalent Devanagari spelling to all online lookup
providers, including dictionaries, translation and search, independently of the
transliteration checkbox. Uncheck it to query the original script. Original
text, lookup history and the Unicode information tool retain the actual input.

In the lookup window, **Sanskrit sandhi** can show a split recorded in the
corpus even when a dictionary finds the whole form. For example, अग्निमीळे
splits into अग्निम् and ईळे. When the corpus has no matching split and the
dictionaries find no entry, AynAyn can suggest up to three closely ranked
splits using local Vedic or classical data. Click a component to look it up.
**Morphology** can break down compounds and look up the parts by dictionary
form or root when available. For example, the analysis of देवपुत्रेण links
पुत्रेण to पुत्र.

**ISO 15919:2001** is checked by default. Check **Reading** for approximate Hindi
romanization, or check both outputs for pairs such as `bhārata:bharat` (भारत).
**Read ज्ञ as gg** is off by default. This colloquial option retains the
inherent `a` before a following consonant, as in यज्ञस्य → `yaggasya`.
For Sanskrit, **Default reading** follows reference ISO. **North Indian
(approximate)** shows its settings as read-only, with `gy` for ज्ञ and `ri` for ऋ.
**FPMT Sanskrit (approximate)** uses class nasals before stops, final `m` for
anusvara, and a vowel echo for final visarga. It follows the Sanskrit-oriented
[FPMT guide](https://fpmt.org/wp-content/uploads/education/translation/guide_to_sanskrit_transliteration_and_pronunciation.pdf).
Editing a setting in **Default reading** starts a **Custom** reading from those
values. **Reset reading parameters** restores the defaults within Custom.

| Parameter | Available choices |
| --- | --- |
| ज्ञ | `jñ`, `gy`, `gñ`, `dñ`, custom `gg` or `ñ`. |
| Vocalic ऋ/ॠ and ऌ/ॡ | Reference vowels; `ri/rī`, `ru/rū`; `li/lī`. |
| श/ष and व | Distinct sibilants, `sh`, or `s`; `v`, `w`, `ʋ`, `b`, or approximate `w` in written clusters. |
| Anusvara | Written `ṁ`, class nasal before a following stop with word-final `m`, or fixed `m`. |
| Visarga | Written `ḥ`, `h`, or an approximate word-final short-vowel echo. Internal visarga uses `h` in echo mode. |
| Palatals and retroflexes | `c/ch` or `ch/chh`; preserve retroflex stops/ṇ or use `t/th/d/dh/n`. |
| Vowel length and chandrabindu | Macrons, doubled ordinary vowels or unmarked length; written chandrabindu or vowel tilde. |

These settings affect Reading only. They do not select a regional, Vedic or
Buddhist tradition automatically and do not infer cross-word sandhi or chanting
intonation. Some settings are explicit approximations. For example, combining
`ri`, merged `sh`, plain retroflexes and visarga echo reads कृष्णः as `krishnaha`.
Encoded vowel accents are retained.

The pure [Sanskrit reading module](src/lex/lat/sanskrit-reading.js) also accepts
exact whole-word exceptions in a profile's `wordReadings` data object, for future
documented mantra conventions. Keys are complete generated ISO forms in NFC;
an explicit word reading bypasses generic parameter rules for that word. These
exceptions are an API facility; no named Tibetan or Newar preset is supplied.
The Devanagari path passes source provenance for ambiguous nasal signs. For
ISO-only API calls, ambiguous `m̐` before a semivowel is retained conservatively.

**Hide equivalent readings** is checked by default and applies when both
outputs are enabled. If the spellings differ only in diacritics or vowel length
(including repeated vowel letters such as `aa`), ISO is shown once: for example,
`hindī:hindi` becomes `hindī`. Consonant spellings such as `ś/sh` and `c/ch`
remain distinct, as does vowel deletion. Uncheck the option to show every pair.

Hindi reading runs locally using a JavaScript adaptation of
[Gomanize 1.2.1](https://github.com/budhash/gomanize/tree/3e519d5cfb689c2444545396e4cfab24d3a2d84a)
and bundled data derived from [Google Dakshina](https://github.com/google-research-datasets/dakshina)
under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The reading dictionary and models total 472,254 uncompressed bytes and load only
when Hindi Reading is requested in a result window. Context-menu previews use
the available ISO fallback. Readings are approximate; names, dialects and unknown
words can differ. See the [full attribution and adaptation notes](src/lex/hi/vendor/gomanize/NOTICE.md).

### Korean (Hangul)

Korean transliteration is enabled by default under **Options → Translit → Other
scripts → Korean (Hangul)**. Choose **Letter-by-letter (Yale)**, **Phonetic**, or
**Yale + phonetic**. The default shows both forms for each word using
McCune–Reischauer (MR) for the reading, as in 같이 → `kath.i:kach'i`.
The **Phonetic system** list also offers Revised Romanization (RR) and
Kontsevich (Cyrillic).

**Use ɨ for ㅡ in Latin output** is off by default. Kontsevich writes `ㅡ` as `ы`.

### Chinese Pinyin and Bopomofo

Chinese transliteration is available under **Options > Translit > CJK > Chinese**.
It offers character-by-character readings, contextual phonetic readings, or both separated
by a colon (the default). Character readings are joined into words by default;
turn off **Join character readings into words** to separate individual readings
with hyphens. Contextual readings use phrase dictionaries and automatically apply Mandarin
tone sandhi for yi/bu and third-tone sequences.

The optional **Show Bopomofo alongside Chinese characters** setting (off by default) adds each
character's Zhuyin reading beside the source in the combined result view. Existing
Bopomofo (Zhuyin) input is also converted to tone-marked Hanyu Pinyin offline.
Unmarked Zhuyin syllables are treated as first tone; the neutral tone uses the
Zhuyin neutral-tone dot.

The **Additional transliteration** dropdown defaults to None. Select **Palladius
(Cyrillic)** to append a contextual Russian practical transcription after the
selected Pinyin output, including in character-based mode. It is computed from
individual syllables, without tone marks, and preserves word boundaries and
syllable separators (e.g. chang'an → чанъань). The common practical spelling
хуэй is used for hui; conventional geographical and personal-name spellings
are not separately looked up. See [Palladius transcription](https://ru.wikipedia.org/wiki/Транскрипционная_система_Палладия).

The same dropdown offers **Choe–Kim C-K (Hangul)** (1985) and **Korean standard
1986 (Hangul)** (original Ministry of Education notice 85-11, table 5 and
section 7). Both convert the contextual Pinyin syllables to modern Hangul
without tones; e.g. zhōngguó → 종꾸어 / 중궈. The C-K rules distinguish tense
stops and separate some medial vowels. Rare syllabic interjections and explicit
erhua use practical approximations; conventional Sino-Korean names are not
substituted. References: [C-K syllable chart](https://ftpmirror.your.org/pub/wikimedia/images/wikipedia/ko/0/07/CKSystemChineseA4.pdf),
[1986 transcription rules](https://ko.wikisource.org/wiki/외래어_표기법_(제85-11호)).

The downloadable unified Chinese dictionary also includes 414,552 name entries
marked with `isName`. These entries are used to preserve known names as clickable
units and expose name metadata on result parts; they do not contain guessed Pinyin,
so pronunciation still comes from pinyin-pro. Entries that collide with the ordinary
Pinyin dictionary are excluded to reduce false positives. The name list is derived
from the Apache-2.0 [Chinese-Names-Corpus](https://github.com/wainshine/Chinese-Names-Corpus);
its license and attribution are preserved with the resource.

## Lookup history and notes

The **History** control in the result window restores earlier lookups,
including their original context and selected Sanskrit sandhi component.
Use **All**, **Starred** or **Unstarred** to filter the list. Search across
saved fields, including notes; enable **Include transliterations** to also
search the saved context in Latin or Hebrew transliteration.

Click the star beside the current lookup to keep it without opening the
history list. Starred entries have no application-defined retention limit;
the 256-entry limit for unstarred records is enforced on the next lookup.
Individual entries can be deleted after confirmation, and the source-page
arrow returns to the original webpage when available.

The **Notes** toolbar button opens a resizable editor beside the original
text and transliteration. Selecting a history entry with a note opens the
editor automatically; selecting an entry without a note closes it.
**Save** stores the note and automatically stars the entry when the note
is nonempty. **Reset** restores the last saved text.

Under **Options > Other > History**, export the complete history to a
versioned JSON file or import a backup using Merge or Replace. Merge
preserves existing nonempty notes and stars from either copy of a duplicate.
Import is transactional; replacement and clearing require confirmation.
**Clear history** retains the current lookup when one exists and removes
the other records. Backups are local files, not automatic cloud sync.

## Privacy

AynAyn stores its preferences in browser sync storage and the current lookup
in local extension storage. Lookup history is kept locally in IndexedDB, with
up to 256 unstarred records after each lookup and no application-defined limit
on starred records. A record can include entered or selected text, the
originating page’s title and URL, and a stored note; it is used for
extension features and is not sent to the developer. Text used for a lookup is
sent to the enabled third-party reference services needed to show their
results. See the in-extension Privacy page for the detailed permission explanations.

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/` | Canonical extension source and Chrome/Firefox manifest templates. |
| `dist/chrome/` | Built Chrome-family extension directory. |
| `dist/firefox/` | Built Firefox extension directory. |
| `build.ps1` | Installs dependencies, prepares browser modules and creates release packages. |
| `package.json`, `package-lock.json` | npm dependencies pinned to GitHub revisions and integrity hashes. |
| `prepare-libraries.cjs` | Builds and stages browser-ready library files. |
| `LICENSE` | Common Public Attribution License 1.0 (CPAL-1.0). |

`dist/` is generated from `src/`. When changing extension code, keep the
matching source and browser-package copies in sync, then verify the build and
relevant tests.

## Build release packages

Install Node.js with npm, Git and PowerShell. Run the PowerShell script from this directory:

```powershell
.\build.ps1
```

Alternatively, run:

```sh
npm run build
```

The release step requires Google Chrome to create the CRX package. If it is in
a nonstandard location, supply it explicitly:

```powershell
.\build.ps1 -ChromeExecutable 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

The script rebuilds `dist/chrome/` and `dist/firefox/`, then writes all release
artifacts to `dist/`. Each artifact also has a copy with the version in its
filename, such as `aynayn_2.2.0.xpi`.

| Artifact | Intended use |
| --- | --- |
| `dist/aynayn.xpi` | Firefox package. |
| `dist/aynayn.crx` and `dist/aynayn.zip` | Chrome package and its ZIP copy. |
| `dist/aynayn-edge.zip` | Microsoft Edge package. |
| `dist/aynayn-opera.zip` | Opera package with its browser-specific name. |

### npm-managed libraries

The build runs `npm ci --ignore-scripts --no-audit --no-fund` using the
lockfile, then `npm run prepare-libraries`. The latter explicitly builds
the Sanskrit ports and stages browser-ready files, uncompressed data,
licenses and notices at the following paths:

| npm package | Browser module directory (relative to `src/`) |
| --- | --- |
| [vidyut-sandhi-js](https://github.com/zeevVladimirBelkin/vidyut-sandhi-js) | `lex/devanagari/vendor/vidyut-sandhi/` |
| [sanskrit-parser-js](https://github.com/zeevVladimirBelkin/sanskrit-parser-js) | `lex/devanagari/vendor/sanskrit-parser/` |
| [web-resource-manager](https://github.com/zeevVladimirBelkin/web-resource-manager) | `vendor/web-resource-manager/` |

Dependencies are pinned to immutable GitHub commit archives with integrity
hashes in `package-lock.json`. No sibling repositories are required.
To prepare only the libraries, without packaging the extension:

```sh
npm ci --ignore-scripts
npm run prepare-libraries
```

To update a library, change its pinned commit archive URL in `package.json`,
run `npm install --ignore-scripts` to regenerate the lockfile, then rebuild
and test. Do not manually edit the generated library copies. The existing
relative browser imports remain valid; neither Node.js nor `node_modules`
is included in extension packages. A separate local-library override is not
currently implemented. The resource manager downloads the Sanskrit Sandhi Index on demand.
The index is not bundled; it can also be managed manually in Downloads.

On its first CRX build, the script also creates `dist/aynayn.pem`. Keep that
signing key private and reuse it for later Chrome releases so the extension
keeps its identity. To use a separately stored key, pass its path:

```powershell
.\build.ps1 -ChromeKeyPath 'D:\release-keys\aynayn.pem'
```

## Load an unpacked development build

Build first, then load the matching directory.

### Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select `dist/chrome`.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**.
3. Select `dist/firefox/manifest.json`.

## Third-party libraries and data

The following bundled libraries and data retain their upstream licenses.

The optional **Extended Chinese Pinyin and Names Dictionary** is available under Options / Downloads. It is downloaded on demand when Chinese transliteration is enabled and the current result uses Chinese readings (detected or selected manually). Automatic downloads follow the Downloads policy, including data-saving mode. When automatic transfer is deferred, the result offers a manual download above the transliteration; the dictionary can also be managed in Downloads. It is verified by the same resource manager as the Sanskrit index; once installed, it is used for contextual Pinyin readings and for fallback segmentation on platforms without Intl.Segmenter. In current browsers, Chinese clickable words use Intl.Segmenter to avoid grouping multiword pronunciation phrases. The CJK options provide character-by-character, phonetic, and combined Pinyin output, optional hyphen-separated character readings, an optional Bopomofo annotation, with tone sandhi applied automatically in phonetic readings (including yi/bu and supported third-tone pairs). The open Chinese result is refreshed when the installed dictionary changes. Without the extra dictionary, the built-in Pinyin dictionary remains available. See the [dictionary provenance and MIT notices](https://github.com/zeevVladimirBelkin/aynayn-helper-site/tree/main/docs/data/pinyin-pro).

| Component | Use and imported sources | License and notices |
| --- | --- | --- |
| kuromoji-es | Japanese tokenizer in `src/lex/ja/vendor/kuromoji/`. | [Apache License 2.0](src/lex/ja/vendor/kuromoji/LICENSE-2.0.txt). |
| pinyin-pro 3.29.5 | Offline Mandarin readings and phrase segmentation; npm ESM sources and built-in lexical data in src/lex/zh/vendor/pinyin-pro/, with local adaptations for explicit name-reading priority and name metadata in Pinyin results. [Upstream](https://github.com/zh-lx/pinyin-pro). | [MIT](src/lex/zh/vendor/pinyin-pro/LICENSE). |
| WanaKana 5.3.1 | Kana-to-romaji conversion in `src/lex/ja/vendor/wanakana/`. | [MIT](src/lex/ja/vendor/wanakana/LICENSE-MIT.txt). |
| doublearray-es | Double-array trie used by Kuromoji in `src/lex/ja/vendor/doublearray/`. | [MIT](src/lex/ja/vendor/doublearray/LICENSE-MIT.txt). |
| IPADIC 2.7.0-20070801 | Japanese dictionary data in `src/lex/ja/vendor/kuromoji/dict/`, stored as eleven uncompressed `.dat` files. | [NAIST/ICOT dictionary license and redistribution notices](src/lex/ja/vendor/kuromoji/NOTICE.md). |
| Thai G2P Wiktionary Corpus | Adapted pronunciation data in `src/lex/lat/thai-pronunciations.js`, from Wiktionary contributors, PyThaiNLP, and WikiPron. | [CC BY-SA 3.0 Unported](src/lex/lat/THAI-DATA-CC-BY-SA-3.0.txt) and [attribution and source details](src/lex/lat/THAI-DATA-LICENSE.txt). |
| Gomanize 1.2.1 | Static JavaScript adaptation of the original Hindi Go implementation in `src/lex/hi/vendor/gomanize/`. | [MIT](src/lex/hi/vendor/gomanize/LICENSE-MIT.txt); [pinned source and local adaptation notes](src/lex/hi/vendor/gomanize/NOTICE.md). |
| vidyut-sandhi-js | JavaScript port of Vidyut's inverse sandhi splitter for Sanskrit. | [MIT](src/lex/devanagari/vendor/vidyut-sandhi/LICENSE) and [source and adaptation notes](src/lex/devanagari/vendor/vidyut-sandhi/NOTICE.md). |
| sanskrit-parser-js | JavaScript port of lexical segmentation and path selection from Sanskrit Parser. | [MIT](src/lex/devanagari/vendor/sanskrit-parser/LICENSE) and [source and adaptation notes](src/lex/devanagari/vendor/sanskrit-parser/NOTICE.md). |
| web-resource-manager | Browser-native on-demand resource manager. | [MPL-2.0](src/vendor/web-resource-manager/LICENSE). |
| Vidyut Sandhi rules | Ambuda's uncompressed rule table generated for Vidyut 0.4.0. | [MIT](src/lex/devanagari/vendor/vidyut-sandhi/LICENSE) and [rule table provenance](src/lex/devanagari/vendor/vidyut-sandhi/NOTICE.md). |
| Google Dakshina-derived Hindi data | Unmodified Gomanize Hindi lexicon, schwa tree and character n-gram counts in `src/lex/hi/vendor/gomanize/data/`. | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); [full license](src/lex/hi/vendor/gomanize/LICENSE-CC-BY-SA-4.0.txt) and [authorship, source and transformation notices](src/lex/hi/vendor/gomanize/NOTICE.md). |
| English Wiktionary Hindi inflections | Single-word forms and lemmas extracted from the Kaikki Hindi export. | [CC BY-SA 4.0](src/lex/devanagari/lemma-data/LICENSE-CC-BY-SA-4.0.txt) and [attribution](src/lex/devanagari/lemma-data/NOTICE.md). |
| Digital Corpus of Sanskrit | Single-word forms and lemmas from the DCS annotations exported by Nabu. | [CC BY 4.0](src/lex/devanagari/lemma-data/LICENSE-CC-BY-4.0.txt) and [attribution](src/lex/devanagari/lemma-data/NOTICE.md). |
| Sanskrit Sandhi corpus data | Annotated splits and separate Vedic and classical ranking data from Universal Dependencies and DCS. | [CC BY-SA 4.0](src/lex/devanagari/lemma-data/LICENSE-CC-BY-SA-4.0.txt) and [attribution and build inputs](src/lex/devanagari/lemma-data/NOTICE.md). |
| Simplemma 2.0.0 Hebrew dictionary | Uncompressed form-to-lemma table for Hebrew lookups. | [MIT for the upstream code](src/lex/semitic/lemma-data/LICENSE-SIMPLEMMA-MIT.txt) and [dictionary sources and terms](src/lex/semitic/lemma-data/NOTICE.md). |
| diverse-lemmas-data 1.0.0 Hebrew | Additional form-to-lemma pairs and alternate analyses for Hebrew. | [MIT in the upstream package metadata](src/lex/semitic/lemma-data/diverse-lemmas-data-package.json) and [attribution](src/lex/semitic/lemma-data/NOTICE.md). |
| Open Scriptures Hebrew Bible and Hebrew Lexicon | Attested biblical Hebrew word forms and pointed lemmas. | [CC BY 4.0](src/lex/semitic/lemma-data/LICENSE-CC-BY-4.0.txt) and [upstream attribution](src/lex/semitic/lemma-data/LICENSE-OSHB.md). |
| UniMorph vocalized Hebrew | Pointed Hebrew inflection-to-lemma pairs. | [CC BY-SA 3.0](src/lex/semitic/lemma-data/LICENSE-CC-BY-SA-3.0.txt) and [attribution](src/lex/semitic/lemma-data/NOTICE.md). |
| UniMorph Modern Standard Arabic | Vocalized inflections and dictionary forms for Arabic verbs, nouns and adjectives. | [CC BY-SA 3.0](src/lex/semitic/lemma-data/LICENSE-CC-BY-SA-3.0.txt) and [upstream credits](src/lex/semitic/lemma-data/README-UniMorph-Arabic.md). |
| Arabic Tashkeel corpus data | Vocalization and context counts from Tanzil, HadeethEnc, books, textbooks, the Kuwait Scientific Encyclopedia for Children and diacritized transcriptions. | [CC BY 3.0](src/lex/tashkeel/LICENSE-CC-BY-3.0.txt), [CC BY 4.0](src/lex/tashkeel/LICENSE-CC-BY-4.0.txt), [CC BY-SA 4.0](src/lex/tashkeel/LICENSE-CC-BY-SA-4.0.txt) and [source terms and attribution](src/lex/tashkeel/NOTICE.md). |
| UniMorph Arabic supplemental readings | Exact surface readings for two-source Tashkeel agreement, no synthetic frequency counts. | [CC BY-SA 3.0](src/lex/tashkeel/LICENSE-CC-BY-SA-3.0.txt) and [attribution](src/lex/tashkeel/NOTICE.md). |
| Bohor v1.1.0 | Compact Arabic metrical pattern pairs (all 16 families); experimental opt-in filter. | [MIT](src/lex/tashkeel/prosody/LICENSE-BOHOR-MIT.txt); [source and adaptations](src/lex/tashkeel/prosody/NOTICE.md). |
| ONNX Runtime Web | Local inference runtime used by Arabic Tashkeel. | [MIT](src/onnxruntime/LICENSE) and [third-party notices](src/onnxruntime/ThirdPartyNotices.txt). |
| Rawi Ensemble INT8 | Arabic diacritization model and vocabulary by TigreGotico. | [Apache 2.0](src/lex/tashkeel/inference/vendor/rawi/LICENSE-APACHE-2.0.txt) and [attribution](src/lex/tashkeel/inference/vendor/rawi/NOTICE.md). |
| AynAyn Datalog compiler and runtime | Embedded Prolog/weighted-Datalog engine used by the Urban Palestinian pronunciation rules; pinned source snapshot. | [MPL-2.0](src/lex/palestinian/datalog/vendor/LICENSE-MPL-2.0.txt), [upstream repository and pinned revision](tools/aynayn-datalog/UPSTREAM.md). |
| Maknuune Palestinian Arabic lexicon v1.0.1 | Strictly aligned short-/o/ and masculine pronominal-suffix forms for the Urban Palestinian reading profile. | [CC BY-SA 4.0](src/lex/tashkeel/MAKNUUNE-LICENSE-CC-BY-SA-4.0.txt), [source and adaptation notes](src/lex/tashkeel/MAKNUUNE-NOTICE.md). |
| MACULA Hebrew Linguistic Datasets | Attested biblical Aramaic single-word analyses. | [CC BY 4.0](src/lex/semitic/lemma-data/LICENSE-CC-BY-4.0.txt) and [upstream sources](src/lex/semitic/lemma-data/LICENSE-MACULA.md). |
| English Wiktionary Aramaic inflections | Form-to-lemma pairs extracted from the Kaikki Aramaic export. | [CC BY-SA 4.0](src/lex/semitic/lemma-data/LICENSE-CC-BY-SA-4.0.txt) and [attribution](src/lex/semitic/lemma-data/NOTICE.md). |
| Japanese-Chinese Han frequency weights | Frequency-only Han classification data derived from FrequencyWords 2018; calibrated on FLORES-200. | [CC BY-SA 4.0](src/legacy/han-data/LICENSE), [attribution](src/legacy/han-data/NOTICE.md), [public dataset](https://github.com/zeevVladimirBelkin/japanese-exclusive-han). |
| Aramaic Root Atlas | Offline root extraction for corpus forms in square and Syriac scripts. | [Apache License 2.0 for the extractor](src/lex/semitic/lemma-data/LICENSE-ATLAS-APACHE-2.0.txt) and [corpus licenses and attribution](src/lex/semitic/lemma-data/NOTICE.md). |

The [Japanese vendor README](src/lex/ja/vendor/README.md) records the pinned
upstream revisions, sources, and local adaptations. The Thai dictionary
payload is separately licensed from its AynAyn-authored JavaScript wrapper
and converter.

## Licensing and funding

AynAyn Lookup's original code, documentation, and artwork are licensed under the
[Common Public Attribution License 1.0 (CPAL-1.0)](LICENSE). Exhibit B specifies
the attribution for AynAyn, including when it is incorporated into a Larger Work.
Third-party components and data retain the licenses listed above.

The project welcomes institutional funding, sponsorship, and research partnerships.
Zeev Belkin is willing to consider relicensing AynAyn under the Mozilla Public
License 2.0 (MPL-2.0) as part of a mutually agreed funding or sponsorship arrangement.
