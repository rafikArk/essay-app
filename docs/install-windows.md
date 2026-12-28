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

## Your library

The app keeps all essays in one SQLite file, `%LOCALAPPDATA%\essayapp\library.db`.
If you delete `essayapp.exe`, the library stays.

WebView2 keeps its profile in `%LOCALAPPDATA%\essayapp\webview2`.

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
