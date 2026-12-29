# Person checks: libraries (009)

These checks need a person. The scenarios are in [quickstart.md](quickstart.md).
Record each result (pass or fail) in [coordination.md](coordination.md). Then tick the task in [tasks.md](tasks.md).

## Build for Windows

1. On Linux, run `make windows` on branch `009-libraries`.
2. Copy `build/bin/essayapp.exe` to the Windows 10 or 11 x64 machine.
3. On Windows, check that WebView2 is installed.
4. Open PowerShell. Set a scratch base folder, so your own library stays safe:

```powershell
$env:LOCALAPPDATA = "C:\p10\appdata"
New-Item -ItemType Directory -Force $env:LOCALAPPDATA, C:\p10\libs
```

5. Always start the app from this PowerShell window: `.\essayapp.exe`.

## T054: Windows rows

| Row | Do | Pass if |
|---|---|---|
| 1 | Start the app. Look in `C:\p10\appdata`. | `essayapp\` and `essayapp-app\app.json` exist. The title ends with "— essayapp". |
| 3 | New library, name `Novel`, location `C:\p10\libs`. | A second window opens with "Novel". The first window does not change. |
| 6 | In the first window, select "Novel" in the switcher. | The "Novel" window comes to the front. No third window opens. |
| 7 | Close all windows. Start the app. | "Novel" opens. |
| 9 | Close "Novel". Copy its folder. Open library, select the copy. | All essays, groups, notes, versions, and settings are there. |
| 11 | Run `.\essayapp.exe --library C:\p10\libs\Novel`. | "Novel" opens and is first in the recent list. |
| 14 | Remove from list, then remove "Novel". | The entry goes. The folder keeps all files. |
| 15 | Show in file manager. | Explorer shows the open library folder. |
| 17 | Set Arabic and dark. Make a new library. | The new window is Arabic and dark. |
| 21 | Open two windows. Type in one, then close it immediately. | The other window works. |

Then do the rows again with the interface in Arabic.

## T055: focus on Windows

1. W1: With the first window in focus, open a second library.
2. Pass if the new window gets the focus.
3. W2: In one window, select a library that is open in another window.
4. Pass if that window comes to the front and gets the focus.
5. If W2 fails, record it. An agent must then apply the fallback of research R10 in `internal/app/app.go`.

## T056: WebView2 slots and network share

1. W3: Open two windows. Look in `C:\p10\appdata\essayapp-app\webview2\`.
2. Pass if there are folders `0` and `1`, and no `webview2` folder in `Novel`.
3. Close all windows. Open two windows again.
4. Pass if there is no folder `2`.
5. W5: Make a library on an SMB network share.
6. Pass if it opens, or if a clear "cannot lock files" message shows.

## T057: USB drive

Use a USB drive with exFAT or ext4.

Linux, row 8 (do it in English, then in Arabic):

1. Run `export XDG_DATA_HOME="$(mktemp -d)"`, then `./build/bin/essayapp`.
2. Make a library on the USB drive. Close all windows.
3. Remove the drive. Start the app.
4. Pass if the default library opens, a banner gives the name and location, and nothing is made at that path.
5. Close the app. Connect the drive. Start the app.
6. Pass if the USB library opens.

Linux, row 22:

1. Open the library on the USB drive.
2. Pull the drive. Then type in the essay.
3. Pass if the save error shows, the text stays on screen, and no "saved" state shows.

Windows, row W4 (exFAT):

1. Open a library on the USB drive.
2. Pass if it opens, `library.db.lock` is in the folder, and no `library.db-shm` file is there.

## Windows checks from Phase 11 (T062, T063)

Dark window:

1. Set the theme to dark. Close all windows. Start the app.
2. Open a second library.
3. Pass if no new window shows a white moment before the page loads.
4. With the theme "system" and a dark Windows, a light first color is the planned limit.

Arabic start error dialog:

1. Set the language to Arabic. Close all windows.
2. Make the folder `C:\p10\bad`. Put a text file with the name `library.db` in it.
3. Run `.\essayapp.exe --library C:\p10\bad`.
4. Pass if the Arabic text comes first, then the reason, each in the correct reading order.
5. Pass if the dialog shows no `ESSAY:storage:` text.

## Known limit: raise on Wayland (research R10)

This is not a pass or fail check. Record what you see.

1. In a GNOME Wayland session, open two libraries.
2. In one window, select the other library in the switcher.
3. GNOME can show "essayApp is ready" and not raise the window. This is the known limit.
