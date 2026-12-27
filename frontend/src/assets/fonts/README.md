# Font notes

The fonts here are Noto fonts. Their license is the SIL Open Font License 1.1 (`OFL.txt`).

## Changes to the original files

| Files | Change | Tool step |
|---|---|---|
| `NotoNaskhArabic-Regular.ttf`, `NotoNaskhArabic-Bold.ttf` | The `GPOS` table is removed. | `python3 tools/fonts/strip_gpos.py` |

Reason: WebKitGTK 2.52 applies the `mark` feature of `GPOS` in the wrong place.
A word with a shadda moves up, and the shadda hides in the letter.
The removed table held only the `mark` and `mkmk` features.
Without it, HarfBuzz computes the positions of the vowel marks.

Known limit: the change makes the shadda visible, but it does not stop the word shift.
HarfBuzz also gives vertical mark offsets, and WebKitGTK applies them in the wrong place.

The OFL permits a changed version. The copyright notice declares no Reserved Font Name.

If you replace these files with a new release, run the tool step again.
