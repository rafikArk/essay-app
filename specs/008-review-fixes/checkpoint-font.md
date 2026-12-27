# Checkpoint: G4 font

## Result (decision 4g, 2026-12-27)

**The branch is ready to merge.** The 2 Noto Naskh Arabic files have an empty `GPOS` table.

- App window: the "سجلّ" line in the ar `method` essay sits on the line, and the shadda shows.
- App window: each vowelled word sits on the line, with shadda, fatha, kasra, damma, sukun, and tanween.
- Arabic PDF export: no word sits high or low. `ref-ar` page 1 looks the same as the original.
- `make check`: passes. `tools/package/pdf-check.sh`: passes.

## Known limit

A mark has no horizontal anchor. Most marks sit left of the middle of their letter.
Some marks sit near the next letter, and a tanween at a word end can sit after the word.
This is visible in the app window and in the PDF. The user accepted this cost with 4g (option 1).

## What changed

- `tools/fonts/empty_gpos.py` (was `strip_gpos.py`): empties the `GPOS` table of the original upstream files.
- A second run changes nothing. If a file has no `GPOS` table, the tool stops with an error.
- The two `NotoNaskhArabic-*.ttf` files: made from the original upstream files with that tool.
- Font notes: `frontend/src/assets/fonts/README.md`, `README.md`, `build/linux/copyright`.
- The PDF export reads the same two files (`main.go` embeds them).

## Why not remove the table

WebKitGTK 2.52 raises or lowers a word if a mark in it has a vertical offset.
Without a `GPOS` table, HarfBuzz computes its own vertical offsets, and words still move (commit 1e76d80).

## Images

All are in `/tmp/claude-1000/s/399824286348/scratchpad/checks/font/`.

| Check | Images |
|---|---|
| App, `method` essay | `g4b-app-method.png`, `g4b-app-method-zoom.png` |
| App, vowelled lines | `g4b-app-vowels.png`, `g4b-app-vowels-zoom.png`, `g4b-app-shadda-zoom.png` |
| PDF, vowelled text | `g4b-pdf-vowels-1.png` |
| PDF, `ref-ar` | `g4b-pdf-ref-ar-1.png`, `g4b-pdf-ref-ar-2.png` |

For the vowelled app check, the script put the test text in essay 7 of a new demo library.
The committed demo essays did not change. The script is `g4b-win.py` in `scratchpad/fontwork/`.
