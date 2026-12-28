# Checkpoint: Phase 9 (Linux walk, Arabic and upgrade)

**State**: T051 is done. T050 and T052 are not done. Phase 10 is not started.
**Next**: run rows 14 to 18, 21, and 23 in Arabic. Check the toast and the notice banner in RTL. Then run `make check` and tick T050 and T052.
**Check**: `make check` did not run after the fix. Only `LibrarySwitcher.test.ts` (27 tests) and `make build` passed.

## Results

- Row 19 (upgrade from 4838f9a): pass. Arabic and dark stay. `app.json` has `"ar"` and `"dark"`. The library data did not change.
- Arabic pass: rows 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 20. The Arabic name is correct in the switcher, title, and About.
- The folder picker title is Arabic. GTK buttons stay in the system language.
- Fault fixed: in the Arabic switcher button, a Latin name sat at the left. See `LibrarySwitcher.svelte`.

## Open

- The toast is not seen yet. The new window covers it.
- In the scratch library `lib9/copy`, one essay with the upgrade-check text appeared at 00:31:52. No script of that time types it. The cause is unknown. Only this scratch library has it.

## How to drive the app

- `scratchpad/009/drive9.py` and `run9.sh` (`cmd9/`). Move `cmd9/` away before a driver restart.
- `helpers.py` has `amenu`, `radio`, `closeall`. Do not call `texts()`: it can hang.
- Close all app windows before `make build`. Screenshots: `scratchpad/009/phase9/`.
