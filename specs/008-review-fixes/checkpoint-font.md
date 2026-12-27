# Checkpoint: G4 font

## Result

**Do not merge yet. The chosen fix (item 4f, A) does not stop the raised "سجلّ".**

- Better: the shadda no longer hides in the lam.
- Same: "سجلّ", "كلّ", and "قرأ" still sit high, in the app window and in the PDF.
- New fault: "يَوْمٍ" now sits low in the vowelled test text.

## Cause

WebKitGTK 2.52 raises or lowers a word if a mark in it has a vertical offset.
Without a `GPOS` table, HarfBuzz computes its own vertical offsets. Thus the fault stays.
The two variants below have no vertical offsets, and each word sits on the line.
The earlier test page used a short line that did not show the fault for the GPOS-free font.

## What changed

- `tools/fonts/strip_gpos.py`: new tool step. A second run changes nothing.
- The two `NotoNaskhArabic-*.ttf` files: no `GPOS` table.
- Font notes: `frontend/src/assets/fonts/README.md` (new), `README.md`, `build/linux/copyright`.
- The PDF export reads the same two files (`main.go` embeds them).
- The fonts are not split for the PDF. The PDF result is mixed, and the app has the same result.
- `python3 tools/pdfdigits/gen.py` gives no change in the generated files.

## Checks

- `make check`: passes.
- `tools/package/pdf-check.sh`: passes.
- `ref-ar` PDF, page 1: I see no difference between before and after.

Images are in `/tmp/claude-1000/s/399824286348/scratchpad/checks/font/`.

| Check | Before | After |
|---|---|---|
| App, `method` essay | `method-before.png` | `vowels-after.png` |
| App, vowelled lines | `vowels-before.png` | `vowels-after.png` |
| PDF, vowelled text | `pdf-vowels-before-1.png` | `pdf-vowels-after-1.png` |
| PDF, `ref-ar` | `pdf-ref-ar-before-1.png` | `pdf-ref-ar-after-1.png` (both: `pdf-ref-ar-compare-1.png`) |

`method-after.png` and `start-before.png` show the tour card. Do not use them.

## Left: one decision for the user

| Option | Result | Cost |
|---|---|---|
| 1. Keep an empty `GPOS` table | Each word sits on the line. The shadda shows. | Marks lose their horizontal anchors, so some sit to the side. |
| 2. Keep `GPOS`, set all vertical anchor values to 0 | Each word sits on the line. Horizontal positions stay. | The shadda hides in the lam again. |
| 3. Keep the branch as it is | The shadda shows. | Words still move up or down. |
| 4. Drop the branch | Original fonts. | The fault stays as before. |

I suggest option 1. It is the only tested option that corrects both the shift and the hidden shadda.

- Option 1 proof: `vowels-variant-empty.png` (app, `method` line only), `pdf-variant-empty-1.png`.
- The paste step failed in that app run. The vowelled lines of option 1 have PDF proof only.
- Option 2 proof: `pdf-variant-yzero-1.png` (PDF only).
- The variant script is `/tmp/claude-1000/s/399824286348/scratchpad/fontwork/variants.py`.
