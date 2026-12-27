# Coordination: 008 review fixes

Integration branch: `008-review-fixes` (from main 4da1686). Tasks: `tasks.md`. Decisions: the ledger section "User review, decision list (2026-12-27, resumed)".

## Log

- 2026-12-27: the user approved the commit and the run order. The coordinator started G1 (`008-text`) and G3 (`008-docx`) in parallel worktrees.
- 2026-12-27: G3 done (d9230c2), merged (c9070fd). Rule: the first run of an RTL isolate decides; if it has `w:rtl`, the pair is left out. LibreOffice render: `ref-ar` overlap gone, order the same. `ref-en` also improved: the period and footnote mark after the second link no longer carry the link underline. Word is not checked. Images: /tmp/claude-1000/s/399824286348/scratchpad/checks/docx/.
- 2026-12-27: coordinator fault: a `node_modules` symlink into the worktrees let `npm ci` empty the main checkout. The coordinator ran `npm ci` in main again. Do not link `node_modules` into worktrees.
- 2026-12-27: G4 started (`008-font`). G1 still runs.
