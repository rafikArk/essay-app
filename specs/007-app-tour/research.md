# Research: App Tour and Demo (007)

Each entry gives the decision, the reason, and the rejected options with the reason.
"default (D113)" marks a choice that the agent made while the user was away.

## R1 Tour engine

- **Decision**: own Svelte code in `frontend/src/lib/tour/`. No new package. default (D113)
- **Reason**: the tour needs the 005 tokens, the 005 dialog pattern, a mirrored Arabic layout, and app actions that open screens. The code is small: a step list, a state machine, one layer component, and one placement function.
- **Rejected**:
  - driver.js, shepherd.js: a new runtime dependency (Principle V). Their placement does not know the inline-start and inline-end sides. Their styles fight the 005 tokens.
  - intro.js: AGPL license. Same dependency reason.
  - A tour in a separate window or a web page: not on the real screens (D114, FR-001).

## R2 Block input to the app

- **Decision**: the tour layer is a modal `<dialog>` that opens with `showModal()`. The browser makes the rest of the page inert. default (D113)
- **Reason**: one mechanism blocks the mouse, the keyboard, and the focus (FR-004). The App key handler already stops when `dialogOpen()` finds `dialog[open]`. The native focus trap and `Escape` (the `cancel` event) come free (FR-007, FR-011).
- **Rejected**:
  - A full-window `div` that takes pointer events: keys still reach the app and its shortcuts.
  - The `inert` attribute on the app root only: app dialogs (Settings, Shortcut list, Export) live in the top layer and stay active.

## R3 Tour over app dialogs

- **Decision**: when a step opens an app dialog (steps 9, 10, 19), the tour closes its own dialog and calls `showModal()` again after the app dialog opens. The last modal dialog is on top, so the app dialog becomes inert under the tour. default (D113)
- **Reason**: the top layer keeps the order of `showModal()` calls in WebKitGTK and in WebView2. No change to the 005 `Dialog` component.
- **Rejected**:
  - A non-modal mode for app dialogs during the tour: it changes the 005 `Dialog` and each dialog of 004.
  - A high `z-index` on the tour: the top layer ignores `z-index`.
- **Check**: phase 3 task "top-layer spike" confirms the order in WebKitGTK 4.1 and in the Windows build.

## R4 Find the target of a step

- **Decision**: a `data-tour="<target id>"` attribute on each target element. One step can name more than one id. The tour marks the box that holds all of them. default (D113)
- **Reason**: a stable name that no style or text change breaks. A frontend test renders the app and checks that each id in the step list exists.
- **Rejected**:
  - CSS classes: style changes break the tour without a test failure.
  - Accessible names: they change with the interface language.
  - The 001 `data-pane` attribute only: it covers 3 of 22 targets. The tour keeps `data-pane` where it fits and adds `data-tour` next to it.

## R5 Mark the target

- **Decision**: one ring element inside the tour dialog at the target box. A `box-shadow` of `200vmax` (T051: `100vmax` left a window corner with no dim) around the ring dims the rest of the window. With reduced motion, the ring moves with no transition. default (D113)
- **Reason**: one element, no SVG, and it works in both themes with 005 tokens.
- **Rejected**:
  - An SVG mask: more code, and the cut-out needs a new path at each resize.
  - The `::backdrop` of the dialog: it cannot have a hole.

## R6 Place the step card

- **Decision**: a new pure function `placeCard()` in `lib/tour/placeCard.ts`. It tries below, above, inline-end, then inline-start of the target. If no side fits, the card goes inside the target, at its block-end and inline-end corner. At least half of the target stays visible (FR-012). With no target, the card goes to the middle of the window. default (D113)
- **Reason**: FR-012 forbids a card over its target. The 005 `place()` allows overlap after a clamp and has two sides only.
- **Rejected**:
  - A change to the 005 `place()`: it changes every menu and popover.
  - floating-ui: a new dependency (Principle V).

## R7 No change to writer data during the tour

- **Decision**: a "hold" while the tour runs. default (D113)
  - The settings store applies view patches (panes, last sheet, scope, sort, find options, guide intro) on the screen only. It does not call `settings.Update` for them.
  - The saver takes no content change. A change during the hold is a fault: the test fails and the dev build logs an error.
  - At start, the tour takes a snapshot of the view: open essay, panes, `ui` store (method pane, tab, editor mode), scope, sort, filter text, find bar, library search. At exit, it puts the snapshot back.
- **Reason**: FR-005 and SC-004. A crash in the middle of the tour leaves the stored settings as before the tour.
- **Rejected**:
  - Let the writes happen, then write the old values back: a crash leaves tour values. A write can change a last edit date.
  - Run the tour on a read-only copy of the library: large work, and the tour then does not show the real library.
- **Writes that the tour can do**: the `tour.*` settings keys, and `ui.language` when the user changes the language from the card (FR-016). Settings are not writer data.

## R8 Store the tour position

- **Decision**: keys in the 001 `settings` table: `tour.position`, `tour.offered`, `tour.demo`. default (D113)
- **Reason**: the library is the one store of the app (constitution, Constraints). The demo gets its own position with its own library (FR-018).
- **Rejected**:
  - `localStorage`: WebKit keeps it in a cache folder outside the library. The demo and the own library can share it.
  - A separate file: a second store for one small value.

## R9 Position by step id

- **Decision**: `tour.position` keeps the step id (for example `method.rewrite`), not the number. default (D113)
- **Reason**: a later change to the step list does not move a saved position to a wrong step. An unknown id gives step 1.
- **Rejected**: the step number. An added step moves each saved position.

## R10 Place of the tour control

- **Decision**: an icon button `tour` in the editor top bar, between the shortcut list button and the settings button. Tooltip "App tour". default (D113)
- **Reason**: FR-008 asks for one visible control with the app settings. The top bar settings button is the place of the app settings. No editor menu exists (D112).
- **Rejected**:
  - A row in the Settings dialog: it is not visible until the dialog opens.
  - The status bar: it shows essay data, and 006 already puts the step button there.
  - A global key: each free key collides with a future feature. The control is enough.

## R11 Resume and the first-start offer

- **Decision**:
  - Resume: if a saved position exists and the tour is not finished, the tour control opens a 005 popover with "Resume (step 12 of 22)" and "Start again". default (D113)
  - Offer: a 005 info banner in the editor pane at the first start of a library: "Take a short tour of the app." with "Start tour" (secondary) and close. The app sets `tour.offered` when the banner shows. default (D113)
- **Reason**: the 005 patterns exist. The banner does not cover the work. It shows one time even if the user closes the app before an answer (FR-010).
- **Rejected**:
  - Open the tour by itself in a normal library: the spec says "offers" (clarification 3).
  - A toast: it closes by itself, and the user can miss the one offer.
  - A dialog: it blocks the first start.
- **Existing libraries**: the key is missing in a library from before 007. The banner shows one time after the update. default (D113)

## R12 Demo location and one running copy

- **Decision**: `make demo` runs the app with `XDG_DATA_HOME`, `XDG_CONFIG_HOME`, and `XDG_CACHE_HOME` set to folders in `build/demo/`. default (D113)
- **Reason**: the library, the settings, the personal dictionary (`spell.go` reads `XDG_CONFIG_HOME`), and the WebKit cache all move. The shipped app gets no new flag.
- **Fault found**: `main.go` sets `SingleInstanceLock.UniqueId` to `essayapp`. If the own app is open, a second start only shows the first window. The demo then does not open (FR-018).
- **Fix**: the id stays `essayapp` for the default data folder. The default folder is `app.DataDir` with `XDG_DATA_HOME` blank. For any other data folder, it is `essayapp-` plus the first 8 hex digits of the SHA-256 of the folder path. The rule works on Linux (D-Bus name) and Windows (mutex name). default (D113)
- **Rejected**:
  - A `--data-dir` flag on the app: a new surface in the shipped binary, and a second path rule on Windows.
  - A temporary folder: the import step cannot name a stable folder, and the user cannot open the demo again.
  - No single instance lock for other folders: two windows on one demo library then race on the lock file.

## R13 Make the demo library

- **Decision**: a Go command `tools/demo` writes the library through the app packages: `library`, `importer` (004), `notes` (002), the history service (003), the guide service (006), and `settings`. default (D113)
- **Reason**: the same code that the app runs checks every value. A schema change cannot break the demo without a failed test.
- **Rejected**:
  - A committed SQLite file or SQL dump: each migration breaks it.
  - Drive the window with the capture tool to type the content: slow and fragile, and it needs a display.

## R14 Format of the demo content

- **Decision**: essay text in Markdown files, one per essay and language, in `tools/demo/content/<lang>/`. One `manifest.json` per language gives the groups, the essay places, the method data, the versions, the guide state, and the search word. default (D113)
- **Reason**: a person can read and review the Markdown in both languages. The 004 MD importer turns it into 001 content, with footnotes, links, and isolates.
- **Method data**: the manifest names paragraphs by their index and sentences by their exact text. The seeder finds the text and adds the 002 `sentenceRef` mark. It needs no sentence splitter in Go.
- **Rejected**:
  - ProseMirror JSON files: a person cannot review long Arabic JSON.
  - Go string literals: a reviewer must read Go, and the Arabic is hard to edit in code.
  - The `tools/audit/seed` markup: it lives in a `main` package and has no outline or version syntax.

## R15 Import sample files

- **Decision**: `tools/demo` writes one MD, one TXT, and one DOCX file for each language into `build/demo/samples/`. It writes them with the 004 export writers from one sample essay. default (D113)
- **Reason**: no binary file in git. The DOCX always matches the current format code.
- **Rejected**: committed sample files. A DOCX in git cannot be reviewed and drifts from the writer.

## R16 Start the tour in the demo

- **Decision**: the seeder writes `tour.demo` into the demo library. The app opens the tour at each start when `tour.demo` exists (clarification 3). default (D113)
- **Reason**: the demo is only a library. The shipped app gets no flag and no environment variable.
- **Rejected**: an `ESSAYAPP_DEMO` variable or a `--tour` flag. Both add a surface to the shipped binary.

## R17 Keys in the step text

- **Decision**: step text has `{key:<registry id>}` slots. The tour fills each slot with the label from the 005 shortcut registry (`labelOf`). default (D113)
- **Reason**: one source for each key. A key change in a feature changes the tour text too.
- **Rejected**: literal keys in `en.json` and `ar.json`. They drift from the registry.

## R18 Functions that a build does not have

- **Decision**: a step text can have a variant for a missing function. The export step uses `export.Defaults().pdfAvailable`. On Windows, the text does not name PDF (FR-014, D86). default (D113)
- **Rejected**: one text for all builds. It names PDF on Windows.

## R19 Build only when necessary

- **Decision**: `tools/demo/run.sh` runs `make build` only when `build/bin/essayapp` is missing or older than a file in `frontend/src`, `internal`, `main.go`, `go.mod`, or `frontend/package.json`. default (D113)
- **Reason**: FR-017 says "if necessary". A second `make demo` starts fast.
- **Rejected**: `demo: build` in the Makefile. Each demo run then waits for a full Wails build.

## R20 Keys of the tour

- **Decision**: `PageDown` is Next, `PageUp` is Back, `Escape` exits. `Tab` moves between the card buttons, and `Enter` presses the focused one. No arrow keys. default (D113)
- **Reason**: page keys have no direction, so the Arabic tour needs no mirror rule. The app is inert, so the keys cannot collide with app keys.
- **Rejected**: `ArrowRight` and `ArrowLeft`. They must swap in Arabic and they move the caret in the language toggle.

## R21 Content in the own library

- **Decision**: in a normal library, each step uses the open essay. With no open essay, it uses the first essay of the sheet list. If that essay lacks the content of a step, the step points at the control that creates it (FR-013). default (D113)
- **Reason**: no new Go query across 002, 003, and 006. The tour does not jump around the library of the user.
- **Rejected**: a search for an essay with an outline, versions, or a guide. It needs three new queries and opens essays that the user did not choose.

## R22 Steps that can write

- **Decision**: each step opens only views that do not write. default (D113)
  - Rewrite (step 13): opens only for a sentence that already has a `sentenceRef` with versions. Else it points at the Rewrite button. Opening Rewrite on a new sentence adds a mark, which is a change.
  - Guide (step 21): opens the Guide tab only when the guide is on for the essay. The tour never shows the 006 intro and never sets `guideIntroSeen`.
  - History (step 17): opens the History tab only. It does not open a preview.
  - Export (step 19): opens the 004 Export dialog under the tour. The dialog is inert, so the tour cannot export.
  - Import (step 20): points at the import button. The native file dialog cannot sit under the tour.
- **Rejected**: open the 003 preview and the native import dialog. The preview needs a version id in a user library. The native dialog takes the input away from the tour.

## R23 Sentence limit in the step text

- **Decision**: a frontend test counts the sentences of each step text with the 002 sentence rules (`lib/text/sentences.ts`), in both languages. The limit is 3 (FR-002).
- **Rejected**: a person check only. It misses a later text change.

## R24 Demo language

- **Decision**: the demo follows the system locale (spec Assumptions). `make demo DEMO_LANG=ar` or `DEMO_LANG=en` makes the seeder write `ui.language`. default (D113)
- **Rejected**: an Arabic-only or English-only demo. Principle II.

## R25 Demo on Windows

- **Decision**: `make demo` supports Linux only. The Windows build gets the tour and keeps working (D86). default (D113)
- **Reason**: the Makefile and the Wails Linux build are the source tools of the project. The spec says the demo is for a person with the source.
- **Rejected**: a PowerShell demo script. No Windows source workflow exists in the project.
