# Checkpoint: G3 DOCX (T020, T021)

Status: done. `make check` passes (2220 frontend tests, all Go packages).

## Changes

- `internal/export/docx/docx.go`: a right-to-left isolate gets no U+2067 and no U+2069 when its first run has `w:rtl`. U+2066 stays.
- The first run decides for the full isolate. A later run without `w:rtl` in the same isolate does not keep the pair.
- A right-to-left isolate whose first run has no `w:rtl` (digits, Latin text, a line break) keeps the pair.
- `docx_test.go` and the DOCX goldens are updated. `go test ./internal/export/docx -update` regenerates the goldens.
- The goldens differ only by the removed characters and the related `xml:space="preserve"` attributes.
- `specs/004-import-export/plan.md` D5 has the amendment note.

## Render result (LibreOffice headless)

Images are in `/tmp/claude-1000/s/399824286348/scratchpad/checks/docx/`: `before/ref-ar-1.png`, `after/ref-ar-1.png`, `before/ref-en-1.png`, `after/ref-en-1.png`.

- `ref-ar`: the two quote marks on top of letters are gone. The text order is the same.
- `ref-en`: the text order is the same. The period after the second link no longer has the link underline.
- Microsoft Word is not checked.

## Open for the coordinator

- `make check` runs `wails build`, and `wails build` runs `npm ci`. `npm ci` followed the `frontend/node_modules` symlink.
- The main checkout's `frontend/node_modules` is now empty. This agent did not repair it.
- To repair it, run `npm ci` in the main checkout's `frontend`.
- The worktrees `essay-008-docx` and `essay-008-text` now have a real `node_modules` directory, not a symlink.
- For new worktrees, do not link `node_modules`. The build installs it.
