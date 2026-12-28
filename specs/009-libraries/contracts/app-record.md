# Contract: app record `app.json` (009)

Place: `<app folder>/app.json`. The app folder is `$XDG_DATA_HOME/essayapp-app/` (default `~/.local/share/essayapp-app/`) on Linux and `%LOCALAPPDATA%\essayapp-app\` on Windows ([research R2](../research.md)).

## Format

UTF-8 JSON, one object, two-space indent, a final newline. Example:

```json
{
  "version": 1,
  "language": "ar",
  "theme": "dark",
  "last": "/media/writer/USB/Novel",
  "recent": [
    { "folder": "/media/writer/USB/Novel", "openedAt": "2026-12-28T09:14:02Z" },
    { "folder": "/home/writer/.local/share/essayapp", "openedAt": "2026-12-27T18:40:11Z" }
  ]
}
```

| Key | Required | Rule |
|---|---|---|
| `version` | yes | `1` |
| `language` | no | `system`, `en`, `ar`. Missing or other: `system`. |
| `theme` | no | `system`, `light`, `dark`. Missing or other: `system`. |
| `last` | no | absolute canonical folder |
| `recent` | no | at most 20 objects, newest first. An entry with a relative or empty folder is dropped on read. Two entries with one folder: the first stays. |

Unknown keys are kept on read and written back unchanged, so a later version can add keys.
Windows paths use `\` and keep the drive letter. Folder compare is case-insensitive on Windows and case-sensitive on Linux.

## Read

- No lock. The rename of each write makes the file complete at each moment.
- Missing file, or JSON that does not parse, or a top value that is not an object: an empty record, `Fresh() == true`.
- `version` greater than 1: the app reads the known keys and does not write the file (`ReadOnly() == true`). Changes in this run stay in memory.

## Write

1. `lock.AcquireWait("<app folder>/app.json.lock", 2s)`. On a timeout: no write, log the error, return `storage`.
2. Read `app.json` again under the lock.
3. Apply the one change (touch, remove, or shared values).
4. `exporter.WriteFile("<app folder>/app.json", ...)`: temporary file in the same folder, `fsync`, rename.
5. Release the lock.

The app folder is made with mode `0700` on first write, as the library folders are. The file mode is the `exporter.WriteFile` default. The `0700` folder keeps the file private on Linux.

## Carry-over

`Fresh()` is true when the record has no `language` key and no `theme` key. A missing or damaged record is also fresh. When `Fresh()` is true at start, before the window opens:

1. If `<default library>/library.db` is a regular file, open it with `file:...?mode=ro&_pragma=busy_timeout(2000)`. If there is no such file, there are no rows.
2. `SELECT key, value FROM settings WHERE key IN ('ui.language', 'ui.theme')`. Each value is JSON, as in `internal/settings`.
3. Keep a valid value. Use `system` for a missing or invalid value.
4. Write `language` and `theme` to the record. Do not change `recent` or `last`.

If step 1 or step 2 fails (for example, the library is locked), the carry-over writes nothing. The run uses `system`, and the next start tries again. The carry-over never writes to a library. A failure of step 4 goes to the log, and the run uses the read values. (Coordinator decision, 2026-12-28: a read failure must not lose the language and theme of the writer.)

## Privacy

The record holds folder paths, times, the language, and the theme. It stays in the app folder. No code sends it anywhere (FR-029).
