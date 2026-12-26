# Data model: essayApp Design and UX (005)

## Stored data

No change. Feature 005 adds no migration, no table, no column, and no setting (FR-041). The SQLite schema of 001 (`internal/store/migrations/0001_init.sql`) stays as it is. No Go binding changes. The only Go change is the window minimum size in `main.go`.

Undo of a move to the trash uses the existing `Restore` binding. `Trash` sets only `trashed_at`, and `Restore` clears it, so the group and the dates of the essay do not change (research R15).

## Frontend state (not stored)

These are in-memory types. Each pure function has Vitest tests first (Principle IV).

### SaveLabel

Maps the saver state to the status bar text (research R14).

| `SaveState.status` (001 `saver.ts`) | Label key | Icon |
|---|---|---|
| `idle` | `status.saved` | `check` |
| `pending` | `status.saving` | none |
| `saving` | `status.saving` | none |
| `error` | `status.notSaved` | `error` |

Rule: with no open essay, the status bar shows no save label.

### UndoNotice

One toast at a time (research R15).

| Field | Type | Rule |
|---|---|---|
| `sheetId` | number | The essay that moved to the trash |
| `title` | string | The title at the time of the move, for the message |
| `remainingMs` | number | Starts at 8000 |
| `paused` | boolean | True while the toast has the pointer or focus |

Transitions:

- `none` → `shown`: a move to the trash completes.
- `shown` → `shown` (new `sheetId`): a second move replaces the notice and restarts the timer.
- `shown` → `paused` → `shown`: pointer or focus enters, then leaves. The time left does not drop while paused.
- `shown` → `none`: the timer ends, the writer closes it, or Undo succeeds.
- Undo fails (for example, the essay was deleted forever): the notice closes and the error message of 001 shows.

### ShortcutEntry

See [docs/design/ui-shortcuts.md](../../docs/design/ui-shortcuts.md), "Registry".

### IconEntry

| Field | Type |
|---|---|
| `name` | string, from [docs/design/icons.md](../../docs/design/icons.md) |
| `path` | SVG path data on the 16 by 16 grid |
| `mirror` | boolean |

### Placement

Input and output of the shared `place()` function (research R12).

| Input | Type |
|---|---|
| `anchor` | box of the opener: `left`, `top`, `width`, `height` |
| `panel` | `width`, `height` of the menu or popover |
| `viewport` | `width`, `height` of the window |
| `dir` | `ltr` or `rtl` (interface direction) |
| `side` | `below` (default) or `inline-end` (submenu, group actions) |

| Output | Type |
|---|---|
| `left`, `top` | pixel position of the panel |
| `flipped` | boolean, true when the panel moved to the other side |

Rules: the panel stays at least `--space-2` inside the viewport. In `rtl`, `inline-end` is to the left of the anchor. The footnote popover passes the box of the marker line, so it never covers that line.

### RowDate

Formats the date of a sheet list row (FR-004).

| Input | Output (`en`) |
|---|---|
| Today | Time, for example `14:05` |
| Yesterday | `Yesterday` |
| Earlier this year | Short date, for example `12 Mar` |
| An earlier year | Short date with year, for example `12 Mar 2025` |

Rules: the interface language sets the words and the month names (`Intl.DateTimeFormat`). Digits follow `formatNumber` of 001. "Today" uses the local time zone of the system.

### ContrastPair

The test `contrast.test.ts` reads both theme blocks of `themes.css` and checks each pair of [docs/design/tokens.md](../../docs/design/tokens.md). It blends alpha fills on the named surfaces before it computes the ratio.
