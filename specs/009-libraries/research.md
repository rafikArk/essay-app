# Research: Libraries (009)

Each entry gives the decision, the reason, and the rejected options with the reason.
The eight user decisions in the spec "Clarifications" are fixed. No entry reopens them.
"spec default" marks one of the specifier defaults in the spec "Assumptions". The plan keeps all of them.

## R1 Library folder and how the app finds a library

- **Decision**: a library is a folder that holds `library.db`. The app adds only these files: `library.db`, `library.db-wal`, and `library.db.lock`. A folder "holds a library" when `library.db` is a regular file in it. The library name is the base name of the folder.
- **Reason**: the present default library already has this layout (`internal/app/app.go`, `databaseName`). Each library is a copy of that layout, so FR-002 and FR-003 need no data change. One marker file gives one rule for Open library, the start, and the recent list.
- **Rejected**:
  - A marker file such as `.essaylibrary`: one more file to keep in step with the database. A copy without it breaks.
  - A manifest with a library name: the name is the folder name (user decision 1).
  - Any folder with a `.db` file: a folder of other SQLite files would look like a library.

## R2 Place of the app folder and the record

- **Decision**: a new app folder next to the default library. Linux: `$XDG_DATA_HOME/essayapp-app/` (default `~/.local/share/essayapp-app/`). Windows: `%LOCALAPPDATA%\essayapp-app\`. The record is `app.json` in that folder. `app.DataDir` keeps its rule, and it gives the default library folder as before.
- **Reason**: FR-018 puts the record inside the `XDG_DATA_HOME` override. The record must be outside all libraries (user decision 2), so it cannot be in the default library folder. A sibling folder uses the same base as the default library on both platforms. The demo and the audit tools set `XDG_DATA_HOME` (and `LOCALAPPDATA` on Windows), so their runs get their own record.
- **Rejected**:
  - `app.json` in the default library folder: the folder is a library. A copy of the default library then carries the record.
  - `$XDG_CONFIG_HOME/essayapp/` or `$XDG_STATE_HOME/essayapp/`: a run with only `XDG_DATA_HOME` set then reads the record of the writer (FR-018).
  - A new root that holds the default library and the record: it moves the default library (FR-003).
  - A file directly in the base folder (`~/.local/share/essayapp.json`): the Windows WebView2 data (R11) needs a folder anyway.
  - The name `essayApp`: Windows file names ignore case, so it is the same folder as `essayapp`.

## R3 Record format, atomic write, and two writers

- **Decision**: JSON with a `version` field (see [contracts/app-record.md](contracts/app-record.md)). A write is a read-change-write under the lock file `app.json.lock`. The write goes through `exporter.WriteFile` (temporary file, `fsync`, rename). The lock wait is at most 2 seconds through a new `lock.AcquireWait`. A reader does not take the lock, because the rename makes each state complete.
- **Reason**: two windows can change the record at the same time (spec edge case). The lock makes the read and the write one step, so no entry gets lost. `exporter.WriteFile` already has tests for a crash during the write. `os.Rename` replaces the old file on Linux and on Windows.
- **Rejected**:
  - A SQLite file for the record: a second database with its own lock and migrations for about 2 KB of data.
  - TOML or INI: a new dependency (Principle V). JSON is in the standard library.
  - No lock, last writer wins: a second window loses the entry of the first.
  - A blocking `flock`/`LockFileEx` call: it needs new platform code. A loop on the present non-blocking `Acquire` with a 20 ms pause is a few lines on both platforms.
  - A copy of `WriteFile` in the new package: two copies of the same crash-safe code.

## R4 Damaged, missing, or newer record

- **Decision**: a missing or damaged `app.json` gives an empty record, and the carry-over (R5) runs again. The app writes a new record at the next change. A record with a `version` higher than 1 is read-only: the app reads the fields that it knows and does not write.
- **Reason**: spec edge case "Shared record missing or damaged": the app opens the default library and continues. No library changes. A newer app must not lose its fields because an older app wrote the file.
- **Rejected**:
  - Stop with an error: the writer then cannot open any library.
  - Keep a copy `app.json.damaged`: the record holds no writing. The recent list comes back when the writer opens the libraries again.

## R5 One-time carry-over of language and theme

- **Decision**: when the record is missing or damaged, the app reads `ui.language` and `ui.theme` from the default library and writes them to the record. The read uses a read-only SQLite connection (`mode=ro`) with a 2-second busy timeout. It runs in `main` before the window opens. An invalid or missing value gives `system`. The app does not delete the old rows.
- **Reason**: FR-021 and story 5. The read-only connection changes no library file and works while an older version has the default library open. The old rows let an older version still read its language after a downgrade.
- **Rejected**:
  - Read from the library that this run opens: FR-021 names the default library. A first run with `--library` would take the values of a new library.
  - Write the language and the theme to each library as a mirror: two places for one value, and a write to a library that the writer did not change.
  - Open the default library with `store.Open`: it can run migrations, which is a write.

## R6 Settings: shared values and library values

- **Decision**: `settings.SetShared(prefs, rec)` gives the record to the settings service before `Attach`. With a record, `Get` reads `language` and `theme` from it, and `Update` writes them to it. All other keys stay in the library table (FR-020). Without a record (the audit and demo tools), the service keeps the old behavior and uses the library table.
- **Reason**: the bound `Settings` API keeps its shape, so the frontend and the tour (007 `updateSettings({ language })`) need no change. `SetShared` follows the `SetSystemScheme` pattern: a function, not a method, because Wails binds each exported method.
- **Rejected**:
  - A new bound API for language and theme: each caller in the frontend changes.
  - A second `Settings` service for shared values: two services that both answer `Get`.

## R7 Start order: decide the library in `main`

- **Decision**: `main` parses the arguments, reads the record, and picks the library folder before `wails.Run`. It then tries `app.OpenLibrary` in `main`:
  - Success: the process holds the library.
  - `lock.ErrLocked`: the process goes on to `wails.Run` with the instance id of that library. The single-instance check sends the start to the window that has it, and this process ends. If no window answers, `OnStartup` shows the "in use" error and ends.
  - Any other error, at a start without `--library`, for the last library: the app opens the default library and keeps a start notice with the reason (FR-016).
  - Any other error, with `--library`: `OnStartup` shows the error and ends.
  - No library in the folder and no `--create`: `OnStartup` asks (R13). Yes opens and creates it. No ends the process.
- **Reason**: the instance id goes into `options.SingleInstanceLock` before the window exists. A fallback after `wails.Run` gives a process whose id does not match its library. Then a later open of the default library cannot find its window. A failure other than the lock never needs the single-instance check, so the fallback in `main` is safe.
- **Rejected**:
  - Open in `OnStartup` as today, then start a new process for the default library on failure: two processes, and the notice gets lost if the default library is open in another window.
  - Check the schema and damage with a read-only open before the real open: two opens, and the check can pass while the real open fails.

## R8 Process model: re-run the binary

- **Decision**: a window opens another library with `os.Executable()` and the arguments `--library <folder>` (plus `--create` after a confirmation, R13). The new process starts detached and runs by itself:
  - Linux: `SysProcAttr{Setsid: true}`. A goroutine calls `Wait`, so no zombie stays.
  - Windows: `CREATE_NEW_PROCESS_GROUP`. Before `Start`, the window calls `AllowSetForegroundWindow(ASFW_ANY)` (R10).
  - The new process gets the same environment. With an `XDG_DATA_HOME` override it uses the same record.
  - If `os.Executable()` ends in ` (deleted)` (a package update while the app runs), the suffix is cut.
- **Reason**: user decision 5: a new window that runs by itself, and one process opens one library. All services attach to `lib.Store` one time in `OnStartup`, and that model stays (FR-014). Wails v2 has one window for each process.
- **Rejected**:
  - Many windows in one process: Wails v2 has no second window. Each service holds one store.
  - Close and reopen the services in the same window: the user chose a new window (decision 5).
  - A helper binary: a second program to ship (Principle V).
  - A shell or `xdg-open` to start the copy: a shell reads the path. `exec.Command` gives the path as one argument.

## R9 Instance id for each library folder

- **Decision**: `app.InstanceID(libraryDir, defaultDir)` keeps its form and its rule. It hashes the canonical folder path. The default library keeps the id `essayapp`. The canonical path is `filepath.Abs`, then `filepath.EvalSymlinks`, then `filepath.Clean`. On Windows the hash input is lower case. The record uses the same canonical path, so a link and its target are one library (spec edge case).
- **Reason**: 007 research R12 already gives each data folder its own id, so the demo runs next to the app. A library folder is the same idea. The id `essayapp` stays, so an older version and the new version do not both open the default library.
- **Check**: Linux. Wails turns the id into the D-Bus name `org.wails_app_essayapp_<hex>.SingleInstance`. The 8 hex digits keep the name valid. Windows. Wails makes the mutex `wails-app-essayapp-<hex>sim` and a message window. Phase 3 has a test for each platform rule and a manual check in [quickstart.md](quickstart.md).
- **Rejected**:
  - One id for the whole app, with a message that names the library: Wails ends the second process at once. The first process then has to start the right library itself. That puts process control in each window.
  - The library path as the id: a D-Bus name allows only `[A-Za-z0-9_]`, and a Windows mutex name has a length limit.

## R10 Bring an open library to the front

- **Decision**: the single-instance callback calls the present `app.Focus`. On Windows, the window that starts the new process first calls `AllowSetForegroundWindow(ASFW_ANY)` from `user32.dll`. Then the receiving window can take the focus.
- **Reason**: Windows lets a process take the foreground only with a right from the foreground process. The writer used the first window last, so that window can give the right. On Linux, `gtk_window_present` alone does not raise the window under mutter (X11). It uses the time of the last input in the window, so the window only gets `DEMANDS_ATTENTION`. `internal/app/raise_linux.go` calls `gtk_window_present_with_time` with `gdk_x11_get_server_time`. The 009 walk (row 6) shows that mutter then raises the window.
- **Limit**: on GNOME with Wayland, the compositor can show "essayApp is ready" in place of a raise. The 007 single-instance path has the same limit today.
- **Fallback** (only if the Windows check fails): `runtime.WindowSetAlwaysOnTop(ctx, true)` and then `false` in `app.Focus` on Windows.
- **Rejected**:
  - The first window finds the other window and sends the message itself: it copies the private naming of Wails.

## R11 Windows WebView2 user data folder

- **Decision**: `WebviewUserDataPath` becomes `<app folder>\webview2\<n>`. `n` is the first free slot from 0. A process holds the slot with `lock.Acquire(<app folder>\webview2\<n>.lock)` for its life. Linux has no change: WebKitGTK keeps its cache in `~/.cache/essayapp/` and writes nothing in the data folder.
- **Reason**: today the path is `<data folder>\webview2`, inside the default library. A portable library on a drive must not carry browser data. Two processes that share one user data folder share one browser process, so a browser crash closes both windows (FR-014). The app keeps no web storage (no `localStorage` or IndexedDB), so a slot holds only cache. The number of folders stays at the highest number of windows open at the same time.
- **Old folder**: the folder `webview2` in the default library stays. The app does not delete files in a library. The user documents say that the writer can delete it.
- **Rejected**:
  - One shared folder for all processes: one browser process for all windows (FR-014).
  - One folder for each library: the number of folders grows with each library that the writer ever opened.
  - A temporary folder for each run: a crash leaves folders that nothing removes.
  - Keep `<library folder>\webview2`: browser data in a portable library.

## R12 Lock on removable and network drives

- **Decision**:
  - `lock.Acquire` gets a new error `lock.ErrUnsupported`. Linux maps `ENOLCK`, `EOPNOTSUPP`, `ENOSYS`, and `EINVAL` from `flock` to it. Windows maps `ERROR_NOT_SUPPORTED` and `ERROR_INVALID_FUNCTION` from `LockFileEx` to it. The app then does not open the library and says that the drive cannot lock files.
  - `store.fileURI` adds the pragma `locking_mode(EXCLUSIVE)` before `journal_mode(WAL)`. SQLite then keeps the WAL index in process memory and makes no `-shm` file. SQLite also holds its own lock for the life of the connection.
- **Reason**: spec edge cases "Removable or network drive" and "Library in use". Local file systems on a USB drive (ext4, vfat, exfat, ntfs3) support `flock`. Windows supports `LockFileEx` on FAT, NTFS, and SMB. Some FUSE mounts (for example a GVfs share) refuse the call, and the app must say so. SQLite says that WAL does not work on a network file system, because of the shared-memory index. Exclusive mode removes that index. The lock file already allows one process for each library, so exclusive mode takes nothing away.
- **Limit**: an NFS mount with `nolock`, or a CIFS mount with `nobrl`, accepts `flock` but locks only on this machine. The app cannot see this. The warning text of FR-028 covers it.
- **Check**: a test opens two stores on one file and expects the second to fail. Phase 1 runs all `go test` suites to find a test that opens one file two times.
- **Rejected**:
  - Find the drive type (`statfs` magic, `GetDriveType`) and refuse network drives: platform code, and it refuses drives that work.
  - `journal_mode=DELETE` on network drives only: two journal modes to test, and a different save path.
  - A lock that waits: a second window would hang in place of a clear message.

## R13 Confirmation before the app makes a library

- **Decision**: the window that asks makes the decision. Open library and a not-found check run in the first window with the in-app `ConfirmDialog`. After a yes, the first window starts the new process with `--library <folder> --create`. New library counts as the confirmation, so it also passes `--create`. A start with `--library` and no `--create` on a folder with no library asks in the new process with the native Wails question dialog. The dialog uses the language of the record.
- **Reason**: SC-006 allows no library without a confirmation. In-app dialogs mirror the layout in Arabic (FR-025). Only the command line start has no first window, so it uses the native dialog, as `stopWithError` does today.
- **Rejected**:
  - The first window makes the library and the new process opens it: the new process then sees `store.Created` as false. The 001 "new library" behavior (`newLibrary` opens the outline tab) gets lost.
  - The new process always asks: New library then asks two times.
  - An in-app dialog in the new process before the library opens: each service blocks on `ready` until `Attach`, so the frontend cannot start without a library.

## R14 Keyboard shortcut of the switcher

- **Decision**: `Control+Alt+O` (`Ctrl+Alt+O`), registry id `app.librarySwitcher`, area `app`. The handler uses `isModAltKey(event, 'o')`, so an Arabic keyboard layout works through `event.code`. If the library pane is closed, the key opens the pane and then opens the switcher.
- **Reason**: the registry has no `Control+Alt+O` in any area, so the clash test passes for an `app` key. "O" is the first letter of "Open". Seven letters already have a `Mod-Alt` key (G, F, R, N, S, K, J; 003 research R23). GNOME, KDE, Windows, WebKitGTK, and WebView2 have no default for it.
- **Limit**: on Windows, `AltGr` is `Ctrl+Alt`. A Polish layout types "ó" with `AltGr+O`. The present `Ctrl+Alt+S` and `Ctrl+Alt+N` have the same limit.
- **Rejected**:
  - `Control+O`: the 004 import key.
  - `Control+Shift+O`: the outline key (`app.outline`).
  - `Control+Shift+L`: the foreign term key (`editor.foreignTerm`).
  - `Control+Alt+L`: the lock-screen key in KDE, Xfce, and Cinnamon.
  - `Control+Shift+M`, `Control+Shift+K`: free, but no link to the command.
  - `Control+R` (recent): WebView2 reloads the page with it.
  - `Control+6`: the digit keys open tabs and panes, not menus.

## R15 Switcher component

- **Decision**: a new `LibrarySwitcher.svelte` at the bottom of `Sidebar.svelte`. It uses the present `Menu` component. The button shows the name of the open library. The menu has two sets:
  1. Libraries: the default library first, then the recent entries (most recent first). Each item has the name and, in a second line, the location. The open library is a checked `menuitemradio`. A not-found entry shows "Not found".
  2. Commands: New library…, Open library…, Show in file manager, Remove from list….
- `MenuItem` gets one optional field `detail` (the second line). Remove from list… opens a dialog with one Remove button for each entry. A not-found entry opens a dialog with "Remove from list" and "Close".
- **Reason**: `Menu` already has the keyboard model, sections, `menuitemradio`, key display, and the mirrored layout (FR-024, FR-025). A remove button inside a menu item breaks the ARIA menu model, so remove is a separate command (user decision 4 lists it as a command).
- **Rejected**:
  - A listbox with a remove button in each row: an interactive child in an option is not valid ARIA.
  - `Delete` on a menu item as the only way to remove: no way with the mouse.
  - A second anchor for the menu in the top bar when the pane is closed: two places for one menu, and more tour and test work.
  - A native menu: the app has no menu bar (user decision 6).

## R16 State of a recent entry

- **Decision**: "open" means the library of this window. Each other entry is "available" or "not found". `List` checks each entry with `os.Stat` of `library.db` in parallel. An entry with no answer in 1 second is "not found".
- **Reason**: FR-008 asks to mark "the open library", one library. To find other open windows, the app would have to probe their locks. A probe can make a starting window fail its own lock. An entry that another window holds still works: Open brings that window to the front. A network drive can hang on `stat`, so a time limit keeps the menu fast.
- **Rejected**:
  - Probe the lock of each entry: a race with a window that starts at the same moment, and it creates a lock file in folders.
  - A list of running processes in the record: a crash leaves stale entries.

## R17 Name check for New library

- **Decision**: one rule on both platforms. The name is not empty after a trim of spaces. It is not `.` or `..`. It has no `/ \ : * ? " < > |` and no control character. It does not end with a space or a dot. It is not a Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, with or without an extension). It is at most 255 bytes in UTF-8. The app keeps the name as typed (NFC is not forced).
- **Reason**: a library copied from Linux to Windows must keep a valid folder name (FR-002, FR-004). The 004 export already has the same character set and the device names (`internal/export/filename.go`).
- **Rejected**:
  - Each platform with its own rule: a library made on Linux can then fail to copy to Windows.
  - Change the name to a valid one: the folder name is the library name. The writer must see the real name.

## R18 Window title and About

- **Decision**: `App.SetWindowTitle(title)` sets `<title> — <library name>`. Each part sits between U+2068 and U+2069 (first-strong isolate). `App.Info` gets `libraryName` and `libraryFolder`. `libraryPath` stays the database path. The About part of Settings shows the name and the folder.
- **Reason**: FR-026 and FR-027. The frontend already calls `SetWindowTitle` with the essay title or `essayApp`, so it needs no change. The isolates keep an Arabic essay title and a Latin library name in correct order in the GTK and Windows title bars.
- **Rejected**:
  - The frontend builds the title: two callers (`EssayHeader.svelte`, `stores/sheet.ts`) must then know the library name.

## R19 Start notice

- **Decision**: a bound `Libraries.StartNotice()` returns the notice of this run: kind `lastMissing` or `lastFailed`, the name, the location, and a reason. The frontend shows it in the present `Banner` after the first render. The notice has a Close button.
- **Hand-off**: if another window has the default library, the notice goes to that window in `SecondInstanceData.Args` ([contracts/cli.md](contracts/cli.md) "Notice hand-off"). The window emits `libraries:notice`.
- **Reason**: FR-016 asks for a notice with the name and the location. A banner does not block the writer. The default library is already open and works.
- **Rejected**:
  - A native dialog before the window: it shows before the window, with no mirrored layout.
  - A toast: it goes away before the writer reads a path.

## R20 Folder dialog and default parent

- **Decision**: a bound `Libraries.ChooseFolder(start)` calls `runtime.OpenDirectoryDialog`. New library starts in the parent of the open library. Open library starts in the user home folder.
- **Reason**: a writer who makes a second library usually keeps it next to the first. A native folder dialog is the only folder picker in Wails v2.
- **Limit**: the native dialog follows the system language and direction, not the app setting.
- **Rejected**:
  - A typed path field only: hard to use, and no check of the folder before the confirm.
  - `~/Documents`: on Linux its name depends on the system language (`xdg-user-dir`). That is a new lookup.

## R21 Show in file manager

- **Decision**: the present `openInBrowser` helper gets the name `openPath` and opens the folder. Linux: `xdg-open <folder>`. Windows: `ShellExecute` with the verb `open`. The argument is the canonical absolute path, so it never starts with `-`.
- **Reason**: the helper already starts the program with one argument and no shell, on both platforms.
- **Rejected**:
  - `runtime.BrowserOpenURL` with a `file://` URL: Wails v2 accepts only web schemes.
  - `explorer.exe /select,<file>`: a different program for one platform.

## R22 Package layout

- **Decision**: a new package `internal/libraries` holds the record, the recent list, the name check, the start choice, and the bound `Libraries` service. `internal/app` keeps the folders, the instance id, `OpenLibrary`, the process start (`launch_unix.go`, `launch_windows.go`), and the WebView2 slot.
- **Reason**: the record and the start choice are pure logic with file input. They get unit tests with a temporary folder. `internal/app` already holds the platform code.
- **Rejected**:
  - All in `internal/app`: one package with many concerns, and the bound `App` grows.
  - The name `internal/vault`: the spec says "library". The name `libraries` says that the package manages the set of libraries. The `library` package keeps the sheets and groups of one library.

## R23 Drive removed while a library is open

- **Decision**: no new save code. The 001 saver already shows the save error state and keeps the text on screen when a write fails. Phase 6 checks it with a USB drive.
- **Reason**: the spec edge case asks for the present guarantee (FR-030). A removed drive gives an I/O error from SQLite, which `apperr.From` maps to `storage`.
- **Rejected**:
  - A watch on the drive: platform code for a case that the save error already covers.

## R24 Constitution text "one SQLite library file"

- **Decision**: no plan change. The plan proposes an amendment for the user (see [plan.md](plan.md) "Constitution Check"). This run does not edit the constitution. The user approved the amendment on 2026-12-28 (version 1.2.0).
- **Reason**: each library still has one SQLite file, so the intent holds. But the text reads as "the app has one file". Principle I says that all user data stays "in the local library", and the record is outside all libraries. A clear text stops the next reviewer from reading a violation.
- **Rejected**:
  - Store the record in SQLite to fit the text: it does not fit either, because it is a second file (R3).
  - Store the language and theme in each library only: user decision 7 makes them shared.
