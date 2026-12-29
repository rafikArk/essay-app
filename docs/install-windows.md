# Install essayApp on Windows

essayApp is one file, `essayapp-<version>-windows-amd64.exe` (for example `essayapp-0.1.0-windows-amd64.exe`). It has no installer. You can rename it to `essayapp.exe`.
No person has tested the Windows version on a real Windows system yet.

## Requirements

- Windows 10 or Windows 11, x64.
- The Microsoft Edge WebView2 runtime. Windows 11 and most Windows 10 systems have it.

## Start the app

1. Download `essayapp-<version>-windows-amd64.exe` from the GitHub Release.
2. Put the file in a folder of your choice.
3. Open the file.

### SmartScreen

The file is not signed. For this reason, Windows SmartScreen can show "Windows protected your PC".

1. If you got the file from a source that you trust, click "More info".
2. Click "Run anyway".

### WebView2

If WebView2 is missing, the app shows a message.

1. Press OK. The browser opens the download page of WebView2.
2. Install the runtime from that page.
3. Start the app again.

The app does not download the runtime.

## Your libraries

A library is a folder. It keeps its essays in one SQLite file, `library.db`.
The default library is `%LOCALAPPDATA%\essayapp\`.
If you delete `essayapp.exe`, your libraries stay.

To make or open another library, use the library switcher at the bottom of the library pane.
To open it, press `Ctrl+Alt+O`. You can also start the app with a library folder:

```bat
essayapp.exe --library "D:\Writing\Novel"
```

### The app folder

The app folder is `%LOCALAPPDATA%\essayapp-app\`. It is outside all libraries.
The file `app.json` there keeps the recent list, the last library, the language, and the theme.

WebView2 keeps its profiles in `%LOCALAPPDATA%\essayapp-app\webview2\`.
Each open window uses its own numbered folder there (`0`, `1`, and more). A later window uses a free folder again.
These folders hold no essays.

An earlier version kept the WebView2 profile in `%LOCALAPPDATA%\essayapp\webview2`.
The app does not use that folder now, and it does not delete it. You can delete it.

### Copy or move a library

Close a library before you copy it. A copy of an open library can be incomplete.
Then copy the full folder, and open the copy with **Open library**.

CAUTION: Do not keep a library in a cloud-synced folder or a shared folder.
Do not open a library from two computers. Sync and shared use can damage a library.

## Differences from Linux

- The Windows version has no PDF export.
- The Windows version checks spelling with the WebView2 spell checker.

## Spell check

The WebView2 spell checker uses the languages of Windows and Edge.
If a language is missing, the app shows no message and marks no words in that language.

Arabic spell check needs the Windows Arabic language pack. This is not tested.

1. Open the Windows Settings.
2. Open "Time & language", then "Language & region".
3. Add Arabic.
4. Start the app again.
