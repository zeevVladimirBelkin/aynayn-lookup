# Devanagari lookup data

These two uncompressed UTF-8 tables provide single-word dictionary lookup
candidates. They retain their respective data licenses.

## Hindi

`hindi.tsv` uses single-word forms and lemmas from English Wiktionary
contributors, distributed here under [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt).
The data comes from the Kaikki Hindi extraction by Tatu Ylonen and Wiktextract,
dated October 30, 2026, from the October 1, 2026 English Wiktionary dump. Each
lemma names the source entry in English Wiktionary, where the page history
lists its contributors. [Kaikki Hindi data](https://kaikki.org/dictionary/Hindi/) · [Wiktionary license](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)

Input `kaikki.org-dictionary-Hindi.jsonl` SHA-256
`f4a417e93e7d494712a974e0ce167d071d01a75898917e194f4ca58ec7817e6c`.
The export takes explicit form-to-lemma links and declension and conjugation
table entries. It normalizes Devanagari spelling to NFC and puts explicit
links ahead of table entries.

## Sanskrit

`sanskrit.tsv` is derived from Oliver Hellwig's *Digital Corpus of Sanskrit
(DCS)*, 2010–2024, via the Nabu form-to-lemma export, under
[CC BY 4.0](LICENSE-CC-BY-4.0.txt). The export converts IAST to Devanagari,
indexes single-word analyses and attested word-final sandhi variants, and
orders alternative lemmas by attestation count.
[DCS attribution and license](https://github.com/OliverHellwig/sanskrit/blob/master/dcs/data/readme.md) · [Pinned Nabu dataset and provenance](https://github.com/arvicco/nabu-data/tree/d72747424d17ed3ded80b55c8d0b92a5851cfcc4/san/form-lemma)

## Regenerating the tables

Pass the two input files and the output directory to the repository's
export script. Each row contains one form followed by its distinct lemmas,
separated by tabs and sorted by form for lookup.

```powershell
python tools/build-devanagari-lemma-data.py hindi.jsonl form-lemma.csv src/lex/devanagari/lemma-data
```
