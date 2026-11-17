# ע\ع (Ayn\Ayn) Lookup

AynAyn is a multilingual text-research companion for Arabic, Syriac/Aramaic,
Hebrew, Ge'ez/Ethiopic, and related material. Enter text in the extension, or
select it on a webpage, to open a dedicated research window with
transliteration and configurable lookup sources.

It is a modern WebExtension port of the original AynAyn Mozilla XUL add-on.
The familiar research workflow is retained while the implementation and
providers are maintained for current browsers.

## What it does

- Transliterates Arabic, Syriac, Phoenician, and Imperial Aramaic into Hebrew
  writing, preserving vocalization where applicable.
- Generates useful word forms and lets you drill into individual words from a
  multiword lookup.
- Opens enabled dictionaries, translation services, encyclopedias,
  etymological references, Wikimedia projects, and web-search sources.
- Uses Wikipedia language links to find an article about the same subject in
  other enabled languages.
- Keeps a local lookup history and lets you choose the sources used in the
  Options page.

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

## Privacy

AynAyn stores its preferences in browser sync storage and the current lookup
plus a limited recent lookup history locally. A record can include entered or
selected text and the originating page's title and URL; it is used for
extension features and is not sent to the developer. Text used for a lookup is
sent to the enabled third-party reference services needed to show their
results. See the in-extension Privacy page and the store-listing documentation
for the detailed permission explanations.

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/` | Canonical extension source and Chrome/Firefox manifest templates. |
| `dist/chrome/` | Built Chrome-family extension directory. |
| `dist/firefox/` | Built Firefox extension directory. |
| `test/` | PowerShell regression tests. |
| `docs/store-listing/` | Store listing copy and submission guidance. |
| `build.ps1` | Rebuilds browser directories and creates release packages. |
| `LICENSE` | AynAyn Source-Available License v3.0. |

`dist/` is generated from `src/`. When changing extension code, keep the
matching source and browser-package copies in sync, then verify the build and
relevant tests.

## Build release packages

Run the PowerShell script from this directory:

```powershell
.\build.ps1
```

The release step requires Google Chrome to create the CRX package. If it is in
a nonstandard location, supply it explicitly:

```powershell
.\build.ps1 -ChromeExecutable 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

The script rebuilds `dist/chrome/` and `dist/firefox/`, then creates the
following unversioned and versioned release artifacts (for example,
`aynayn_2.2.0.xpi`):

| Artifact | Intended use |
| --- | --- |
| `dist/aynayn.xpi` | Firefox package. |
| `dist/aynayn.crx` and `dist/aynayn.zip` | Chrome package and its ZIP copy. |
| `dist/aynayn-edge.zip` | Microsoft Edge package. |
| `dist/aynayn-opera.zip` | Opera package with its browser-specific name. |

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

## Run tests

From the repository root, run the PowerShell test suite:

```powershell
$ErrorActionPreference = 'Stop'
$tests = Get-ChildItem -Path .\test -Filter '*.test.ps1' | Sort-Object Name
foreach ($test in $tests) {
  powershell -NoProfile -ExecutionPolicy Bypass -File $test.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

For a documentation-only change, check whitespace before committing:

```powershell
git diff --check
```

## Third-party libraries and data

The following bundled libraries and data retain their upstream licenses.

| Component | Use and imported sources | License and notices |
| --- | --- | --- |
| kuromoji-es | Japanese tokenizer in `src/lex/ja/vendor/kuromoji/`. | [Apache License 2.0](src/lex/ja/vendor/kuromoji/LICENSE-2.0.txt). |
| WanaKana 5.3.1 | Kana-to-romaji conversion in `src/lex/ja/vendor/wanakana/`. | [MIT](src/lex/ja/vendor/wanakana/LICENSE-MIT.txt). |
| doublearray-es | Double-array trie used by Kuromoji in `src/lex/ja/vendor/doublearray/`. | [MIT](src/lex/ja/vendor/doublearray/LICENSE-MIT.txt). |
| IPADIC 2.7.0-20070801 | Japanese dictionary data in `src/lex/ja/vendor/kuromoji/dict/`, stored as eleven uncompressed `.dat` files. | [NAIST/ICOT dictionary license and redistribution notices](src/lex/ja/vendor/kuromoji/NOTICE.md). |
| Thai G2P Wiktionary Corpus | Adapted pronunciation data in `src/lex/lat/thai-pronunciations.js`, from Wiktionary contributors, PyThaiNLP, and WikiPron. | CC BY-SA 3.0 Unported; [license, attribution, and source details](src/lex/lat/THAI-DATA-LICENSE.txt). |

The [Japanese vendor README](src/lex/ja/vendor/README.md) records the pinned
upstream revisions, sources, and local adaptations. The Thai dictionary
payload is separately licensed from its AynAyn-authored JavaScript wrapper
and converter.

## License and contributions

AynAyn-authored code and other project-owned material are source-available under the
[AynAyn Source-Available License v3.0](LICENSE), not an open-source license.
It permits free use, source inspection, and private modifications, but public
modified releases, competing products or services, and unauthorized browser
store submissions require permission. Read the full license before using,
redistributing, or contributing to the project.
