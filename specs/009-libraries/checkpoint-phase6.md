# Checkpoint: Phase 6 (Dialogs, notice, and About)

**State**: T036 to T042 are done. `make check` passed. Phase 7 is not started. svelte-check: 0 errors, 0 warnings.

**Results**: Vitest 2335 tests in 155 files passed. Go packages: all `ok`.

No window was started in this phase. No person or agent saw the dialogs or the banner on screen.

## Agent choices

- New keys: `dialog.close`, `libraries.nameError`, `libraries.nameTaken`, and `libraries.folderMissing`. The `error.conflict` text is about essays, so the field errors have their own texts.
- A New library error with another code shows `error.<code>` under Location.
- The toast also shows after Create and after Open library. The function `showOpening` is in `stores/openingNotice.ts`.
- The not-found dialog uses `libraries.removeTitle` for its Remove button.
- Open library on the default folder asks no question, also when the folder has no library.
- Open library on a folder that is gone reports `not_found`.
- The start notice uses the `info` banner kind.
- `isolateLtr` in `text/isolate.ts` isolates a path in a translated text.

## Open

- The gallery has no section for the switcher or the new dialogs. `docs/design/components.md` "Gallery" asks for one. No task names it.
- jsdom has no layout. Phase 8 and Phase 9 must look at the dialogs, the banner, and RTL.
