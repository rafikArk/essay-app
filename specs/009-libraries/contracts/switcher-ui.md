# Contract: library switcher UI (009)

## Place and parts

- `LibrarySwitcher.svelte` is the last child of `Sidebar.svelte`, at the bottom of the library pane (FR-022).
- The button is a `Menu` button. It shows a library icon and the name of the open library in a `<bdi>`. A long name is cut with an ellipsis at the inline end. The tooltip shows the full name and `Ctrl+Alt+O`.
- `aria-keyshortcuts="Control+Alt+O"` on the button. The registry test reads it.

## Shortcut

| Id | Keys | Area | Label key |
|---|---|---|---|
| `app.librarySwitcher` | `Control+Alt+O` | `app` | `libraries.switcher` |

`App.svelte` `keydown`: `isModAltKey(event, 'o')` and no open dialog. If the library pane is closed, open it, wait one tick, then open the menu. The focus goes to the checked item ([research R14](../research.md)). The pane stays open after the menu closes.

## Menu items

Set 1, section label `libraries.section` ("Libraries"):

| Item | Role | Label | `detail` |
|---|---|---|---|
| default library | `menuitemradio` | name, plus " (default)" text `libraries.defaultMark` | folder |
| each recent entry | `menuitemradio` | name | folder, or `libraries.notFound` ("Not found") |

The open library has `checked: true`. Items keep the `List()` order.

Set 2, section label `libraries.commands` (visually a separator):

| Item | Label key | Action |
|---|---|---|
| New library… | `libraries.new` | opens the New library dialog |
| Open library… | `libraries.open` | `chooseFolder("", title)` (starts in the home folder), then `inspectFolder` |
| Show in file manager | `libraries.show` | `showLibraryFolder()` |
| Remove from list… | `libraries.remove` | opens the Remove dialog. Disabled when `recent` has no removable entry. |

`MenuItem` gets `detail?: string`. The detail line uses a smaller text token and `dir="ltr"` inside `<bdi>` for a path. A long path is cut in the middle with an ellipsis, so the end of the path stays readable.

## Flows

| Select | Result |
|---|---|
| the open library | the menu closes. Nothing else. |
| an available entry | `openLibrary(folder, false)`. The menu closes. A short toast `libraries.opening` ("Opening <name>…") shows for 3 s. |
| a not-found entry | dialog `libraries.missingTitle` with name and folder. Buttons: Remove from list, Close. |
| Open library…, folder has a library | as an available entry. |
| Open library…, folder has no library | `ConfirmDialog` `libraries.createConfirm` with the folder. Yes: `openLibrary(folder, true)`. No: nothing changes. |
| Open library…, the current folder | the menu closes. Nothing else. |
| New library… | dialog (below). Create: `createLibrary(parent, name)`. |

## New library dialog

- Title `libraries.newTitle`.
- Field "Name" (`libraries.name`). The field direction follows the first strong character (`dir="auto"`).
- Field "Location" (`libraries.location`): read-only path in `<bdi dir="ltr">` and a button "Choose…" (`libraries.choose`). The start value is the parent of the open library.
- A line with the full target path, `<parent>/<name>`.
- The warning text `libraries.syncWarning` (FR-028): "Do not keep a library in a cloud-synced folder or a shared folder, and do not open it from two computers. Sync and shared use can damage a library."
- Buttons: Create (primary), Cancel.
- Errors show under the field that caused them: `invalid_input` under Name, `conflict` and `not_found` under Location.

## Remove dialog

- Title `libraries.removeTitle`. Text `libraries.removeText`: "The library files stay. Only the entry leaves this list."
- One row for each recent entry that is not the default library and not the open library. Each row: name, folder, and a Remove button with the label `libraries.removeOne` and an `aria-label` with the name.
- The list updates after each removal. The Close button stays.

## Start notice

After the first render, and at each `libraries:notice` event, if `getStartNotice().kind` is not empty, a `Banner` shows at the top of the editor area:

- `lastMissing`: `libraries.noticeMissing` — "The library “<name>” was not found at <folder>. The default library is open."
- `lastFailed`: `libraries.noticeFailed` — "The library “<name>” at <folder> did not open: <reason>. The default library is open."
- One Close button.

## Text and direction

- All keys above exist in `en.json` and `ar.json` (FR-025). The Arabic menu, dialogs, and banner mirror the layout through the present logical CSS properties.
- Names and paths sit in `<bdi>`. Paths have `dir="ltr"` in both interface languages.
- The About part of Settings shows "Library" (`settings.libraryName`) with the name, and "Location" (`settings.libraryFolder`) with the folder. The present "Library file" row stays.
- The user documents (README and `docs/install-windows.md`) add: the sync warning, "close a library before you copy it", and the old `webview2` folder note.

## Keyboard (FR-024)

- `Ctrl+Alt+O` or `Enter`/`Space` on the button opens the menu. Arrow keys move. `Enter` selects. `Escape` closes the menu and returns the focus to the button.
- Dialogs use the present `Dialog` focus trap. `Escape` cancels.
