# Coordination: 008 review fixes

Integration branch: `008-review-fixes` (from main 4da1686). Tasks: `tasks.md`. Decisions: the ledger section "User review, decision list (2026-12-27, resumed)".

## Log

- 2026-12-27: the user approved the commit and the run order. The coordinator started G1 (`008-text`) and G3 (`008-docx`) in parallel worktrees.
- 2026-12-27: G3 done (d9230c2), merged (c9070fd). Rule: the first run of an RTL isolate decides; if it has `w:rtl`, the pair is left out. LibreOffice render: `ref-ar` overlap gone, order the same. `ref-en` also improved: the period and footnote mark after the second link no longer carry the link underline. Word is not checked. Images: /tmp/claude-1000/s/399824286348/scratchpad/checks/docx/.
- 2026-12-27: coordinator fault: a `node_modules` symlink into the worktrees let `npm ci` empty the main checkout. The coordinator ran `npm ci` in main again. Do not link `node_modules` into worktrees.
- 2026-12-27: G4 started (`008-font`). G1 still runs.
- 2026-12-27: G1 done (head d2e4971, `make check` pass, 2220 tests), merged (dc194bd). Checkpoint: `specs/008-review-fixes/checkpoint-text.md`. Agent choices for the user to see at the end: step 6 `missing` keeps the Foreign term sentence first (row 9 replaced only the "no such text" sentence); row 37 not changed (006 FR-009 means sentence versions); `tour.offer.start` is now "بدء الجولة"; "Comfort" became "Panes and settings" / "اللوحات والإعدادات"; row 40 left "سوقا" in the `guide` essay topic in `manifest.json` without tanween (coordinator: fix it to "سوقًا" in G5, because item 3 B asks for tanween in the demo).

## Next session (saved 2026-12-27, coordinator context at 121K)

Branch `008-review-fixes` (main checkout). Done and merged: G1 text, G3 DOCX. Running at save: G4 font agent in worktree `../essay-008-font` (branch `008-font`). If it is gone, read `checkpoint-font.md` in that worktree and the images in /tmp/claude-1000/s/399824286348/scratchpad/checks/font/.
1. When G4 ends: look at its images, merge `008-font`, remove its worktree (`git worktree remove --force`, because `node_modules` is a real folder).
2. Start G5 (T024, T025) in a new worktree `008-small`. Add to G5: "سوقا" → "سوقًا" in the `guide` topic of `tools/demo/content/ar/manifest.json`. Do not link `node_modules`.
3. After G5 merges: G2 (T010-T013) in worktree `008-ui`. Then T030 capture run (176 captures).
4. Then tell the user: the G1 choices above, the G3 and G4 results, the person-only checks (ledger "Next session" block item 4, plus live press for item 6), and the Arabic sign-off. Offer to merge `008-review-fixes` into main. Nothing is pushed.
- 2026-12-27: G4 ended (1e76d80 on `008-font`, not merged). Removing GPOS shows the shadda, but "سجلّ", "كلّ", "قرأ" still sit high, and "يَوْمٍ" sits low. WebKitGTK shifts a word for any vertical mark offset. New user decision 4g: empty GPOS table (agent choice), zero vertical anchors, keep the branch, or drop it. G5 started (`008-small`).
- 2026-12-27: G4 rework (4g) done (56146d9), merged. Tool `tools/fonts/empty_gpos.py`. App window and PDF: all words on the line, the shadda shows. Known cost: marks sit left of the letter middle, and a tanween can sit after its word. Image: /tmp/claude-1000/s/399824286348/scratchpad/checks/font/g4b-app-vowels-zoom.png.
- 2026-12-27: G5 done (640d6b3, 2221 tests), merged. A log-line test already existed in `saver.test.ts`; the agent added an essay-change test in `sheet.test.ts`. G2 started (`008-ui`).
- 2026-12-27: G2 done (87972f1, 2223 tests), merged. Short block label from a toolbar container query (< 248 px): with both panes open it shows below about 1000 px. Arabic labels ف, ع1, ع2, ع3. A selected or focused row keeps its fill when pressed; a checked box does not change. Agent note: the step 9 card covers part of the About section at 800x600. T030 capture run started.
- 2026-12-27: user request (3 items, verbatim gist): (1) Arabic Backspace deletes all marks and the letter; expected: only the last mark. Confirm, then fix, via parallel subagents. (2) "A fresh installation should have an English article of the guide." (3) Confirm the package and desktop entry have the correct logo and visuals. Added as G6-G8 in tasks.md. Started in parallel: G6 (`../essay-008-marks`), G7 (`../essay-008-welcome`), G8 check (`../essay-008-pkg`, no code change). T030 capture agent runs on the main checkout.
- G7 coordinator defaults (tell the user): only a new library gets the essay; one English essay in every interface language; original text; no author or brand name.
- 2026-12-27: G7 done (84b7e3c on `008-welcome`, 2223 tests). Not merged yet: wait until the T030 capture agent ends, because it uses the main checkout. Defaults: guide mode off; the app opens the essay at first start; a seed failure writes a log line. Not checked in the app window.
- 2026-12-27: user request: the G7 essay must be only the text of https://essay.app/guide/ from "Why bother writing an essay?" to the end, with an outline, title "Essay writing guide". Page check (web agent): about 3,200 words, author named on the page, footer "@2026 Essay App LP". The site terms (sections 5 and 6) reserve copyright and bar republication and distribution. No reuse license for the guide text. The coordinator did not copy the text and asked the user for a decision (4 options).
