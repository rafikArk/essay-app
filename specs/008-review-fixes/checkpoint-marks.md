# Checkpoint: G6 Arabic mark delete (T040-T042)

- T040: the fault reproduced in the app window. One Backspace after dal + shadda + fatha deleted all three.
- Layer: the webview default. The editor keymap does not handle a Backspace in the middle of a text.
- T042: `smart-typography.ts` deletes one mark in the four editors. `text/arabicMarks.ts` covers the plain fields.
- App check: one mark for each press, then the letter. In the editor, undo restores each step.
- App check: the Delete key and a selection work as before.
- `make check` passes.
- Older fault, not changed: Ctrl+Z does not restore a Backspace in the title field, also for Latin text.
- Evidence: `/tmp/claude-1000/s/399824286348/scratchpad/checks/marks/` (`before.txt`, `after.txt`, screenshots).
