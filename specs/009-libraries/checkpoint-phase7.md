# Checkpoint: Phase 7 (User documents)

**State**: T043, T044, T059, and T045 are done. Phase 8 is not started.

**Results**: `make check` passed. Vitest: 2337 tests in 155 files passed. Go packages: all `ok`. svelte-check: 0 errors, 0 warnings.

## Changes

- `README.md` and `docs/install-windows.md` describe libraries, the app folder, and `--library`.
- The gallery has sections for the switcher menu and the library dialogs (task T059, added by the coordinator).
- `LibrarySwitcher.svelte` and `RemoveLibrariesDialog.svelte` have a `sample` prop for the gallery.
- `tools/audit/capture.py --only gallery` showed the new sections in Xephyr, in English and Arabic, light and dark.

## Open

- In the switcher menu, the name line takes its own direction from the name. In an English menu, an Arabic name goes to the right. In an Arabic menu, a Latin name goes to the left. The path line has `text-align: match-parent`, and the name line does not (`Menu.svelte`). Phase 8 and Phase 9 must decide this.
- No person or agent saw the dialogs open. The gallery capture shows only their buttons.
