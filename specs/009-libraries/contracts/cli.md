# Contract: command line and process model for 009

## Arguments

| Argument | Meaning |
|---|---|
| (none) | Start with the last library, else the default library (FR-015). |
| `--library <folder>` | Open this folder as the library (FR-017). A relative path uses the working folder. `--library=<folder>` also works. |
| `--create` | Only with `--library`. The writer already confirmed: make a library in the folder if it has none. The app passes it after New library and after the confirm of Open library. |

The notice arguments are internal. See "Notice hand-off".

Other arguments are ignored, so a desktop launcher that adds arguments does not stop the app.
`--create` without `--library` is ignored.

## Start choice (`libraries.ResolveStart`)

| Start | Folder state | Result |
|---|---|---|
| no argument, no `last` | – | default library |
| no argument, `last` set | library there | `last` |
| no argument, `last` set | no `library.db`, or folder gone | default library, notice `lastMissing`. `last` stays (FR-016). |
| no argument, `last` set | library there, open fails (not the lock) | default library, notice `lastFailed` with the reason |
| no argument, `last` set | lock held | single-instance check sends the start to that window. If no window answers: "in use" error, exit 1. |
| `--library` | folder does not exist | error dialog, exit 1. Nothing made. |
| `--library` | library there | open. On a failure (not the lock): error dialog, exit 1. |
| `--library` | lock held | as the row "lock held" above |
| `--library` | no library, no `--create` | question dialog. Yes: make it and open. No: exit 0, the folder does not change. |
| `--library --create` | no library | make it (welcome essay, as a new default library, FR-006) and open |
| `--library --create` | folder has a library | open it. `--create` changes nothing. |
| `XDG_DATA_HOME` set | – | the default library and the record are both under the override (FR-018) |

The default library always starts with the create flag, also as the fallback. It belongs to the app, so no question shows. If `last` is the default library, there is no notice.

A successful open (not the fallback) adds the folder to `recent` and sets `last`.

## Notice hand-off (FR-016)

Another window can have the default library open at a fallback. The single-instance check then ends the starting process. So that process passes the notice to the running window.

| Argument | Meaning |
|---|---|
| `--notice-missing <folder>` | Notice `lastMissing` for this folder. |
| `--notice-failed <folder>` | Notice `lastFailed` for this folder. |
| `--notice-reason <text>` | The reason for `--notice-failed`. |

On each fallback, the starting process appends these arguments to `os.Args` before `wails.Run`. Wails v2 sends `os.Args[1:]` as `SecondInstanceData.Args`.
The running default window reads them with `libraries.ParseNotice`. The name is the last part of the folder. It then shows the banner.
`ParseArgs` ignores these arguments.

## Process start from a window (`app.Launch`)

```text
exe := os.Executable() without a " (deleted)" suffix
argv := [exe, "--library", <canonical folder>] (+ "--create")
Linux:   Setsid, no shell, goroutine Wait
Windows: AllowSetForegroundWindow(ASFW_ANY), then CREATE_NEW_PROCESS_GROUP, no shell
```

The new process gets the environment of the window. The window does not wait for it and does not read its exit code.

## Single instance

| Library | Instance id | Linux D-Bus name | Windows mutex |
|---|---|---|---|
| default | `essayapp` | `org.wails_app_essayapp.SingleInstance` | `wails-app-essayappsim` |
| other | `essayapp-<8 hex>` | `org.wails_app_essayapp_<8 hex>.SingleInstance` | `wails-app-essayapp-<8 hex>sim` |

In this table, "default" is the default folder without the `XDG_DATA_HOME` override. So a run with an override gets its own id, as today.

The hex digits are the first 4 bytes of SHA-256 of the canonical folder (lower case on Windows).
The receiving window calls `app.Focus`. If D-Bus is not there, Wails starts the copy, and the library lock stops it with the "in use" error.

## Exit codes

| Code | When |
|---|---|
| 0 | normal close; the writer said no to the create question; a forwarded start on Windows |
| 1 | an error dialog closed the start; a forwarded start on Linux (Wails exits with 1) |
| 2 | bad arguments (`--library` with no value) |
