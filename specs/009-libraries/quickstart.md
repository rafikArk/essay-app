# Quickstart: check the libraries feature (009)

This guide proves the feature end to end. Run each scenario in English, then again with the interface in Arabic (SC-007).
Details of each rule are in [data-model.md](data-model.md) and [contracts/](contracts/).

## Prerequisites

- Ubuntu 24.04 with WebKitGTK 4.1, and the build tools of the README.
- For the Windows rows: a Windows 10 or 11 x64 machine with WebView2, and the `make windows` build.
- A USB drive (ext4 or exFAT) for scenario 8.
- Use a scratch base folder, so your own library stays safe:

```sh
export XDG_DATA_HOME="$(mktemp -d)"
make build
```

On Windows, set `LOCALAPPDATA` to a scratch folder in the same way.

## Automated checks

```sh
go test -tags webkit2_41 ./...
cd frontend && npm run check && npm run test
```

Expected: all pass. The shortcut test passes with `app.librarySwitcher` in the registry.

## Scenarios

| # | Steps | Expected result |
|---|---|---|
| 1 | Start the app. Look at `$XDG_DATA_HOME`. | `essayapp/` (default library) and `essayapp-app/app.json`. The switcher shows "essayapp". The title ends with "— essayapp". |
| 2 | Press `Ctrl+Alt+O` with the library pane closed. | The pane opens and the switcher menu opens with the focus on the checked item. |
| 3 | New library… → Name "Novel", Location a scratch folder → Create. | A folder `Novel` with `library.db` and the welcome essay. A second window opens with "Novel" in the switcher and the title. The first window does not change (US1-1, US1-3). |
| 4 | Write an essay in "Novel". Look at the default library window. | The essay is not there (US1-2). |
| 5 | New library… with a name of a folder that has a file in it. | Error under Location. No folder or file changes (US1-4). |
| 6 | In the default window, select "Novel" in the switcher. | The "Novel" window comes to the front. No third window (US3-3). |
| 7 | Close all windows. Start the app. | "Novel" opens (US2-1). |
| 8 | Make a library on the USB drive, close it, remove the drive, start the app. | The default library opens. A banner names the library and its location. Nothing is made at that path (US2-3). Connect the drive and start again: the USB library opens (US2-4). |
| 9 | Copy the closed "Novel" folder to another place. Open library… → the copy. | All essays, groups, notes, versions, and library settings are there (US3-1, SC-004). |
| 10 | Open library… → an empty scratch folder → No. Then again → Yes. | No: the folder stays empty. Yes: a new library opens (US3-2). |
| 11 | Run `./build/bin/essayapp --library /path/to/Novel`. | "Novel" opens and is first in the recent list (US3-5, FR-017). |
| 12 | Run with `--library /no/such/folder`. | Error dialog, exit 1, nothing made. |
| 13 | Run with `--library <empty folder>` → No. | Exit 0, the folder stays empty. |
| 14 | Remove from list… → Remove "Novel". | The entry goes. The "Novel" folder keeps all files (US4-1). |
| 15 | Show in file manager. | The file manager shows the open library folder (US4-2). |
| 16 | Rename a known library folder in the file manager. Open the switcher. | The entry shows "Not found". Selecting it offers Remove from list (US4-3). |
| 17 | Set Arabic and dark. Make a new library. | The new window is Arabic and dark (US5-2). |
| 18 | Set panes, scope, sort, and find options in two libraries to different values. Switch between them. | Each library keeps its own values (US5-3). |
| 19 | Upgrade check: start the v0.1.1 build with a fresh base folder, set Arabic and dark, close. Start the new build. | The app stays Arabic and dark. `app.json` has `"language": "ar"` and `"theme": "dark"` (US5-1, SC-005). |
| 20 | Make a link to "Novel" (`ln -s`). Open library… → the link. | The "Novel" window comes to the front, or "Novel" opens once. The recent list has one entry. |
| 21 | Start two windows. Close one with the window manager while it saves. | The other window works on (FR-014). |
| 22 | Pull the USB drive while a library on it is open, then type. | The save error state shows. The text stays on screen. No "saved" state (R23). |
| 23 | Copy `app.json` over with `{bad`. Start the app. | The default library opens. Language and theme come from the default library again. No library changes. |
| 24 | With the real `XDG_DATA_HOME` unset in another shell, check `~/.local/share/essayapp-app/` after scenarios 1–23. | It does not exist or did not change (FR-018). |

## Windows rows

Repeat scenarios 1, 3, 6, 7, 9, 11, 14, 15, 17, and 21 on Windows. Also check:

| # | Steps | Expected result |
|---|---|---|
| W1 | Open a second library while the first window has the focus. | The new window gets the focus. |
| W2 | Select an open library in another window. | That window comes to the front and gets the focus (R10). |
| W3 | Look at `%LOCALAPPDATA%\essayapp-app\webview2\`. | One numbered folder for each window that was open at the same time. No `webview2` folder in a new library. |
| W4 | Open a library on a USB drive (exFAT). | It opens. `library.db.lock` is in the folder and no `library.db-shm` file. |
| W5 | Open a library on a network share (SMB). | It opens, or a clear "cannot lock" message shows (R12). |

## Arabic rows

With the interface in Arabic: the switcher, its menu, the dialogs, and the banner mirror. Paths read left to right inside the Arabic text. A library with an Arabic name shows correctly in the switcher, the title, and About.
