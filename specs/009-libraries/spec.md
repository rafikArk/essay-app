# Feature Specification: Libraries

**Feature Branch**: `009-libraries`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "I want to explore an option for a portable library similar to how Obsidian can have different vault locations, maybe the application start at the default path, and a menu to open a library in different location/name"

## Clarifications

### Session 2026-12-28

The user locked these decisions.

- A library is a folder. The folder name is the library name. The folder holds all files of the library. To move a library, the writer copies the folder.
- A record outside all libraries keeps the known libraries and the last library that was open.
- At start, the app opens the last library. With no last library, it opens the default library. If the last library is missing, it opens the default library and shows a notice.
- The commands are: New library, Open library, a recent list, Show in file manager, and Remove from the list.
- Another library opens in a new window that runs by itself. If that library is already open, its window comes to the front. The current window does not change.
- The commands are in a library switcher at the bottom of the library pane, with a keyboard shortcut. The app has no native menu bar.
- All libraries share the language and the theme. All other settings stay in each library.
- This feature has no portable program mode. A `--library <folder>` command-line option opens a library folder. The `XDG_DATA_HOME` override continues to work.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Make a second library and write in it (Priority: P1)

The writer wants to keep a different body of work apart, at a place that the writer chooses. The writer opens the library switcher and selects New library. The writer chooses a parent folder and a name. The new library opens in its own window, and the first window stays as it is.

**Why this priority**: This is the core of the request. Without it, the writer has only one library.

**Independent Test**: Make a library in a test folder. Write an essay in it. Make sure that the first library does not show the essay.

**Acceptance Scenarios**:

1. **Given** the app with the default library, **When** the writer makes the library "Novel" in a chosen folder, **Then** a folder "Novel" holds the new library and a new window opens it.
2. **Given** two open libraries, **When** the writer edits an essay in one, **Then** the other library does not change.
3. **Given** a new library window, **Then** the switcher shows the name "Novel" and the window title includes it.
4. **Given** a chosen name that matches a folder with files in it, **When** the writer confirms, **Then** the app makes no library, changes no file, and tells the writer the reason.

---

### User Story 2 - Return to the last library (Priority: P1)

The writer closes the app and starts it again. The app opens the library that the writer opened last. If that library is not there, the app opens the default library and tells the writer.

**Why this priority**: The writer must not have to find the library again at each start. The writer must never think that work is lost.

**Independent Test**: Open a second library, close all windows, and start the app. Then move the library folder away and start the app again.

**Acceptance Scenarios**:

1. **Given** the last opened library is "Novel", **When** the writer starts the app, **Then** "Novel" opens.
2. **Given** an installation that never opened another library, **When** the writer starts the app, **Then** the default library opens as in the version before.
3. **Given** the last library is on a removed drive, **When** the writer starts the app, **Then** the default library opens. A notice gives the name and the location of the missing library. The app creates nothing at that location.
4. **Given** the drive of scenario 3 is connected again, **When** the writer starts the app and did not open another library, **Then** the library on the drive opens.

---

### User Story 3 - Open an existing library (Priority: P2)

The writer copied a library folder to a new place, or has one on a drive. The writer selects Open library and chooses the folder. Or the writer selects a library in the recent list.

**Why this priority**: It makes a library portable. It depends on the libraries of story 1.

**Independent Test**: Copy a closed library folder to another place. Open the copy and compare its essays with the original.

**Acceptance Scenarios**:

1. **Given** a copy of a library folder, **When** the writer opens it, **Then** all essays, groups, notes, versions, and library settings are there.
2. **Given** a folder with no library, **When** the writer chooses it with Open library, **Then** the app asks before it creates a library there. If the writer says no, the folder does not change.
3. **Given** "Novel" is open in a window, **When** the writer opens "Novel" from another window, **Then** the window of "Novel" comes to the front and no second window opens.
4. **Given** three known libraries, **When** the writer opens the switcher, **Then** it lists them with name and location, the most recent first.
5. **Given** a `--library <folder>` start with a folder that holds a library, **Then** that library opens.

---

### User Story 4 - Manage the recent list (Priority: P3)

The writer removes an old entry from the recent list, or shows a library folder in the file manager to copy it or back it up.

**Why this priority**: It keeps the list useful. The other stories work without it.

**Independent Test**: Remove an entry and make sure that the files stay. Select Show in file manager and make sure that the correct folder opens.

**Acceptance Scenarios**:

1. **Given** an entry in the recent list, **When** the writer removes it, **Then** the entry goes away and all files of that library stay. If the entry is the last library, the next start opens the default library with no notice.
2. **Given** an open library, **When** the writer selects Show in file manager, **Then** the file manager shows the library folder.
3. **Given** an entry whose folder is gone, **When** the writer opens the switcher, **Then** the entry shows as not found. The writer can remove it.

---

### User Story 5 - Keep one language and theme (Priority: P2)

The writer chose Arabic and the dark theme. Each library that the writer opens or makes uses them. A writer who updates the app keeps the language and the theme from before.

**Why this priority**: A new library in the wrong language or theme looks like a fault.

**Independent Test**: With a library of the version before that has Arabic and dark, install the new version. Start it, then make a new library.

**Acceptance Scenarios**:

1. **Given** a default library of the version before with Arabic and dark, **When** the new version runs for the first time, **Then** the app stays Arabic and dark.
2. **Given** Arabic and dark, **When** the writer makes a new library, **Then** its window is Arabic and dark.
3. **Given** two libraries with different panes, scope, sort, find options, and last essay, **When** the writer changes between them, **Then** each library keeps its own values.

### Edge Cases

- **Folder with no library**: Open library asks before it creates one. A folder that already holds other files stays safe. The app adds only library files.
- **Entry folder gone**: If the writer selects it, the app says that the library is not found. The app does not create a library there.
- **Library found but it cannot open** (damaged, no permission, made by a newer version): The app says why and does not change the files. At start, the app then opens the default library.
- **Library in use**: If another window on this machine has the library, that window comes to the front. If the app cannot reach that window, or another machine uses the library, the app does not open it a second time and says why.
- **Lock left after a crash**: A lock that no running app holds must not block the library.
- **Removable or network drive**: Some drives cannot lock files correctly. If the app cannot lock the library, it does not open it and says why.
- **Drive removed while the library is open**: The app says that it cannot save. It keeps the unsaved text on screen. It does not report a save that did not occur.
- **Cloud-synced folder or shared folder**: Sync, or a second machine, can damage a library. The app cannot prevent this. It shows a warning text.
- **Copy of an open library**: A copy that the writer makes while the library is open can be incomplete. The user documents tell the writer to close the library first.
- **Same folder, different paths** (a shortcut or link to the folder): The app treats them as one library.
- **Two libraries with the same name**: The switcher shows the location of each.
- **Two windows change the shared record at the same time**: No entry gets lost.
- **Shared record missing or damaged**: The app opens the default library and continues. It does not change any library.
- **`--library` with a folder that does not exist**: The app shows an error and closes. It creates nothing.
- **`--library` with a folder that has no library**: The app asks before it creates one. If the writer says no, the app closes.
- **Long or Arabic names and paths**: The switcher cuts long text and keeps each path in the correct reading order in both interface languages.

## Requirements *(mandatory)*

### Functional Requirements

**Library folder**

- **FR-001**: A library MUST be one folder that holds all files of the library. The folder name MUST be the library name.
- **FR-002**: A closed library folder that the writer copies to another place or machine MUST open with all its content and library settings.
- **FR-003**: The existing library MUST stay the default library at its present location. The update MUST NOT move or lose data.

**Commands**

- **FR-004**: New library MUST ask for a parent folder and a name. It MUST reject a name that is not a valid folder name.
- **FR-005**: New library MUST NOT use a target folder that exists and has files in it.
- **FR-006**: A library that the app creates MUST get the same first content as a new default library.
- **FR-007**: Open library MUST ask the writer to choose a folder. If the folder has no library, the app MUST ask before it creates one.
- **FR-008**: The switcher MUST list the recent libraries with name and location, the most recent first. It MUST mark the open library and each entry that is not found.
- **FR-009**: The switcher MUST always offer the default library.
- **FR-010**: Show in file manager MUST show the folder of the open library.
- **FR-011**: The writer MUST be able to remove an entry from the recent list. The app MUST NOT delete or change any library file for this.

**Windows**

- **FR-012**: Another library MUST open in a new window that runs by itself. The current window MUST NOT change.
- **FR-013**: One library MUST NOT be open in two windows. If the writer opens an open library, its window MUST come to the front.
- **FR-014**: A fault or a close of one library window MUST NOT affect other library windows.

**Start**

- **FR-015**: At start without `--library`, the app MUST open the last opened library. With no last library, it MUST open the default library.
- **FR-016**: If the last library is missing or cannot open, the app MUST open the default library and show a notice with its name and location. The app MUST NOT create a library at the missing location. It MUST keep the missing library as the last library until the writer opens another or removes it from the recent list. If another window has the default library open, that window MUST come to the front and show the notice.
- **FR-017**: `--library <folder>` MUST open that folder as the library, and the app MUST add it to the recent list as the last library.
- **FR-018**: With the `XDG_DATA_HOME` override, the default library and the record of known libraries MUST both be inside the override location. A run with the override MUST NOT read or change the record of the writer.

**Settings**

- **FR-019**: The language and the theme MUST apply to all libraries.
- **FR-020**: Panes, scope, sort, find options, tour state, and last essay MUST stay in each library. Each other setting that exists today MUST also stay in its library.
- **FR-021**: On the first run of the new version, the app MUST take the language and the theme from the default library.

**Interface**

- **FR-022**: The library switcher MUST be at the bottom of the library pane and MUST show the name of the open library.
- **FR-023**: A keyboard shortcut MUST open the switcher, also when the library pane is closed. It MUST NOT replace an existing shortcut.
- **FR-024**: The writer MUST be able to use the switcher and its commands with only the keyboard.
- **FR-025**: All new text MUST exist in English and Arabic. In Arabic, the switcher and its dialogs MUST mirror the layout.
- **FR-026**: The window title MUST include the library name.
- **FR-027**: The About dialog MUST show the location of the open library.
- **FR-028**: The New library dialog and the user documents MUST warn that cloud-synced folders, shared folders, and use from two machines can damage a library.

**Safety**

- **FR-029**: All library features MUST work with no network connection. The app MUST NOT send the list or the locations anywhere.
- **FR-030**: Each library MUST keep the present save guarantee: each edit is in the library within 2 seconds.

### Key Entities

- **Library**: A folder that holds essays, groups, notes, versions, trash, and library settings. It has a name (the folder name) and a location.
- **Default library**: The library at the standard location of the app. It exists for each installation.
- **Record of known libraries**: Data of the app outside all libraries. It holds the recent libraries, the last opened library, the language, and the theme.
- **Recent entry**: The location of a known library and the time of its last opening. Its state is open, available, or not found.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A writer makes a new library and types in it in less than 1 minute.
- **SC-002**: A writer changes to a known library in 3 actions or fewer.
- **SC-003**: Another library shows its window in less than 3 seconds on a local disk.
- **SC-004**: A copied closed library opens with 100% of its essays, groups, notes, and versions.
- **SC-005**: An update from the version before loses 0 essays and 0 settings.
- **SC-006**: In all missing-library and no-library tests, the app creates 0 libraries without a confirmation from the writer. New library counts as a confirmation.
- **SC-007**: All acceptance scenarios pass in English and in Arabic.

## Assumptions

- The app keeps one installation and one user account in scope. Sync between machines and a portable program mode are out of scope.
- The app has no command to rename, move, or delete a library. The writer does these in the file manager, with the library closed. The writer then opens the folder again.
- The app has no command to move or merge essays between libraries. Export and import do this.
- The name of the default library is the name of its folder.
- A change of the language or theme applies to the window where the writer makes it. Other open windows use it at their next start.
- A new library behaves as a new installation for guide notes and the tour offer, because these settings stay in each library.
- The recent list keeps at most 20 entries. The oldest entry goes first.
- The last opened library is the one that the writer opened most recently. To close a window does not change it.
- The plan chooses the keyboard shortcut and checks it against the existing shortcuts.
- Each platform that the app supports (Linux and Windows) gets the same behavior.
- Each library has one SQLite library file (constitution 1.2.0).
