# Font notes

The fonts here are Noto fonts. Their license is the SIL Open Font License 1.1 (`OFL.txt`).

## Changes to the original files

| Files | Change | Tool step |
|---|---|---|
| `NotoNaskhArabic-Regular.ttf`, `NotoNaskhArabic-Bold.ttf` | The `GPOS` table is empty. | `python3 tools/fonts/empty_gpos.py` |

Reason: WebKitGTK 2.52 raises or lowers a word if one of its marks has a vertical offset.
The `mark` and `mkmk` features of `GPOS` give such offsets, and the shadda hides in the letter.
If the font has no `GPOS` table, HarfBuzz computes its own vertical offsets, and words still move.
An empty `GPOS` table stops both. The table has no features and no lookups.

Known limit: a mark loses its horizontal anchor, so some marks sit to the side of their letter.

The OFL permits a changed version. The copyright notice declares no Reserved Font Name.

If you replace these files with a new release, copy the original upstream files here.
Then run the tool step again.
