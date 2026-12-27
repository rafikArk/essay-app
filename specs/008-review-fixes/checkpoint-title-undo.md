# Checkpoint: G11 title field undo (T048)

- Cause: WebKitGTK 4.1 (2.52.6) binds no undo or redo key in a plain field. The app did not block the keys.
- Proof: a bare WebKitGTK view with no app code also ignores Ctrl+Z, Ctrl+Shift+Z, and Ctrl+Y.
- `execCommand('undo')` works there, but its one stack covers the whole page. It can change the essay from the title.
- Fix: `frontend/src/lib/text/fieldUndo.ts` (installed in `App.svelte`) keeps a history for each input and textarea.
- It covers the title, the topic, and the other plain fields. The outline keeps its own Ctrl+Z.
- The G6 handler did not change. Each deleted Arabic mark is one undo step.
- App check: undo and redo work in the title. Undo in the essay body works as before.
- `make check` passes.
- Evidence: `/tmp/claude-1000/s/399824286348/scratchpad/checks/title-undo/` (`before.png`, `after.png`, `arabic.png`, `body.png`, `plain.log`).
