# Data Model: Libraries (009)

No schema migration. The library database keeps its tables. Language and theme move to the app record. The old rows `ui.language` and `ui.theme` stay in each library and the app no longer reads them when a record is attached ([research R6](research.md)).

## Folders and files

| Item | Linux | Windows | Owner |
|---|---|---|---|
| Base folder | `$XDG_DATA_HOME`, else `~/.local/share` | `%LOCALAPPDATA%` | the system |
| Default library folder | `<base>/essayapp/` | `<base>\essayapp\` | unchanged (FR-003) |
| App folder | `<base>/essayapp-app/` | `<base>\essayapp-app\` | new |
| App record | `<app folder>/app.json` | same | new |
| Record lock | `<app folder>/app.json.lock` | same | new |
| WebView2 slots | none | `<app folder>\webview2\<n>\` and `<n>.lock` | new ([R11](research.md)) |
| Any library folder | `<parent>/<name>/` | `<parent>\<name>\` | the writer |

A library folder holds `library.db`, `library.db-wal`, and `library.db.lock`. It can also hold other files of the writer. The app adds no other file.

## Library

| Field | Type | Rule |
|---|---|---|
| `folder` | canonical absolute path | `Abs`, then `EvalSymlinks`, then `Clean` ([R9](research.md)). For a path that does not exist, resolve the nearest parent that exists and join the rest. |
| `name` | string | `filepath.Base(folder)` |
| `isDefault` | bool | `folder` equals the default library folder (case-insensitive on Windows) |

A folder holds a library when `<folder>/library.db` is a regular file ([R1](research.md)).

## App record (`app.json`)

| Field | Type | Rule |
|---|---|---|
| `version` | int | `1`. A higher value makes the record read-only for this app ([R4](research.md)). |
| `language` | string | `system` \| `en` \| `ar`. Other values read as `system`. |
| `theme` | string | `system` \| `light` \| `dark`. Other values read as `system`. |
| `last` | string or absent | canonical folder of the last opened library |
| `recent` | list of Recent entry | at most 20, newest first, no two entries with one folder |

The full format and the write rules are in [contracts/app-record.md](contracts/app-record.md).

## Recent entry

| Field | Type | Rule |
|---|---|---|
| `folder` | string | canonical absolute path |
| `openedAt` | RFC 3339 UTC time | time of the last successful open |

State (not stored, computed by `Libraries.List`):

```text
open        the library of this window
available   <folder>/library.db is a regular file
notFound    no library.db, the folder is gone, or no answer from stat in 1 s
```

The default library is never `notFound`. It is `open` or `available`, and an open makes it if it is not there.

## Start notice (not stored)

| Field | Type | Rule |
|---|---|---|
| `kind` | string | `""` \| `lastMissing` \| `lastFailed` |
| `name` | string | name of the last library |
| `folder` | string | folder of the last library |
| `reason` | string | error text for `lastFailed`, empty for `lastMissing` |

## State changes of the record

| Event | `recent` | `last` | Language and theme |
|---|---|---|---|
| A library opens with success (any way except the fallback) | the entry moves to the top with a new `openedAt`. The 21st entry goes. | the folder | no change |
| Start fallback to the default library (FR-016) | no change | no change | no change |
| Remove from list | the entry goes | absent when it was `last`, else no change | no change |
| Language or theme change in Settings | no change | no change | the new value |
| Record missing or damaged at start | empty | absent | carry-over from the default library ([R5](research.md)) |

Remove from list clears `last` when the entry is `last` (FR-016). Then the next start opens the default library with no notice. This changes only the record, not a library (FR-011).
The default library is in `recent` only after it opens. `Libraries.List` always returns it separately (FR-009).

## Validation rules

- Library name (New library): see [research R17](research.md). Failure gives `invalid_input` with the field `name`.
- New library target: `<parent>/<name>` must not exist, or must be an empty folder (FR-005). Failure gives `conflict`.
- Parent folder: must exist and be a folder. Failure gives `not_found`.
- Open on a folder with no library and no confirmation: no folder change (FR-007).
- `--library` folder that does not exist: error and exit. The app creates nothing.

## Settings split (FR-019, FR-020)

| Setting | Place |
|---|---|
| `language`, `theme` | app record |
| `panes`, `lastSheetId`, `scope`, `sort`, `find.*`, `guide_intro_seen`, `tour.*` | library `settings` table (unchanged) |
| `newLibrary` (computed) | `store.Created` of this run (unchanged) |
| `systemScheme` (computed) | desktop portal (unchanged) |
