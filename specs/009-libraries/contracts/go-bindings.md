# Contract: Go bindings for 009

009 adds one bound service, `libraries.Service` (generated module `wailsjs/go/libraries/Service`, named `Libraries` in these documents). It changes `app.App`, `settings.Service`, `lock`, `store`, and `main.go`.
Errors use the present `apperr` codes. The frontend maps them with `lib/api/errors.ts`.

## `libraries.Service` (bound, new)

| Method | Returns | Rule |
|---|---|---|
| `List()` | `LibraryList` | The default library, the recent entries (newest first), and the folder of this window. States per [data-model.md](../data-model.md). Never fails on a missing folder. |
| `Current()` | `LibraryRef` | The library of this window. |
| `ChooseFolder(start, title string)` | `string` | Native folder dialog with `title`. `""` when the writer cancels. An empty `start` opens the user home folder. |
| `Inspect(folder string)` | `FolderCheck` | `kind`: `library`, `noLibrary`, or `notFound`. Also `folder` (canonical), `name`, `isCurrent`. Changes nothing. |
| `Create(parent, name string)` | `LibraryRef` | Checks the name ([R17](../research.md)) and the target (FR-005). Makes the folder, then starts the new process with `--create`. On a start failure, it removes the folder that it made. |
| `Open(folder string, create bool)` | none | `folder` is the current library: no action. `create` false and no library in the folder: `not_found`. Else it starts the new process (`--library folder`, plus `--create` when `create` is true). The default library always gets `--create`, because it belongs to the app. |
| `Remove(folder string)` | `LibraryList` | Removes the entry from `recent`. If the entry is `last`, it also clears `last` (FR-016). Changes no file in the folder (FR-011). The default library and the current library cannot go: `invalid_input`. |
| `ShowInFileManager()` | none | Opens the folder of the current library ([R21](../research.md)). |
| `StartNotice()` | `StartNotice` | The notice of this run, or the last one that `ShowNotice` stored. `kind` is `""` when there is none ([R19](../research.md)). |

Types (JSON names):

```text
LibraryRef  { folder: string, name: string, isDefault: boolean }
LibraryItem { folder, name, isDefault, state: "open" | "available" | "notFound", openedAt: string | null }
LibraryList { current: LibraryRef, default: LibraryItem, recent: LibraryItem[] }
FolderCheck { kind: "library" | "noLibrary" | "notFound", folder, name, isCurrent: boolean }
StartNotice { kind: "" | "lastMissing" | "lastFailed", name, folder, reason: string }
```

`recent` does not repeat the default library. When the default library is in the record, `default.openedAt` has its time.

Error codes:

| Code | When |
|---|---|
| `invalid_input` | bad name, empty folder argument, remove of the default or current library |
| `conflict` | New library target exists and has files |
| `not_found` | parent folder or library folder not there |
| `storage` | the folder cannot be made, the process cannot start, or the record cannot be written |

A record write that fails in `List` or `Remove` gives `storage`. The open in the new process does not depend on the record write: a record error there goes to the log only.

## Package functions (not bound)

| Function | Use |
|---|---|
| `libraries.Load(appDir string) (*Record, error)` | Reads `app.json`. Missing or damaged gives an empty record and `Fresh() == true`. |
| `libraries.CarryOver(rec *Record, defaultDB string) error` | Reads `ui.language` and `ui.theme` read-only and writes them ([R5](../research.md)). |
| `(*Record).Touch(folder string, at time.Time) error` | Moves the folder to the top of `recent`, sets `last`, keeps 20. Under the lock. |
| `(*Record).Remove(folder string) error` | Removes the entry. Clears `last` when it is that folder. Under the lock. |
| `(*Record).Shared() (language, theme string)` and `SetShared(language, theme *string) error` | For `settings.SetShared`. `Shared` reads `app.json` again at each call, so a reload of a window takes a change from another window. |
| `libraries.ResolveStart(args Args, rec *Record, defaultDir string, has func(string) bool) Start` | Pure start choice: folder, create flag, ask flag, fallback notice. |
| `libraries.ParseArgs(argv []string) (Args, error)` | `--library <folder>` and `--create`. Other arguments are ignored. |
| `libraries.Canonical(path string) (string, error)` | [R9](../research.md). |
| `libraries.NoticeArgs(n StartNotice) []string` and `ParseNotice(argv []string) StartNotice` | The hand-off of the start notice ([cli.md](cli.md) "Notice hand-off"). |
| `libraries.ShowNotice(s *Service, n StartNotice)` | Stores the notice. With a Wails context, it emits the event `libraries:notice`. A function, not a method. An empty `kind` does nothing. |
| `libraries.CheckName(name string) error` | [R17](../research.md). |
| `libraries.New(rec *Record, current LibraryRef, defaultDir string, launch Launcher, notice StartNotice) *Service` | `main.go` makes the service. |
| `libraries.Attach(s *Service, ctx context.Context)` | Gives the Wails context for the folder dialog. A function, not a method. |
| `app.AppDir(getenv) (string, error)` | `<base>/essayapp-app` ([R2](../research.md)). |
| `app.InstanceID(libraryDir, defaultDir string) string` | Unchanged signature. Input is the canonical library folder. |
| `app.Launch(args []string) error` | Starts the binary detached ([R8](../research.md)). Unix and Windows files. |
| `app.WebviewSlot(appDir string) (path string, release func(), err error)` | Windows only ([R11](../research.md)). |
| `lock.AcquireWait(path string, wait time.Duration) (*Lock, error)` | Loop on `Acquire` with a 20 ms pause. |
| `lock.ErrUnsupported` | New error ([R12](../research.md)). |
| `settings.SetShared(s *Service, rec Shared)` | Call before `Attach`. `Shared` has `Shared()` and `SetShared(...)`. |

## Changes to bound services

| Method | Change |
|---|---|
| `App.Info()` | Adds `libraryName` and `libraryFolder`. `libraryPath` stays the database path. |
| `App.SetWindowTitle(title)` | Sets `<FSI>title<PDI> — <FSI>library name<PDI>`. FSI is U+2068 and PDI is U+2069 ([R18](../research.md)). |
| `Settings.Get()` | With a shared record: `language` and `theme` come from the record. Without one: from the library, as today. |
| `Settings.Update(p)` | With a shared record: `language` and `theme` go to the record. All other fields go to the library. One patch with both kinds writes the record first, then the library. A record failure returns `storage` and writes nothing to the library. |

## `main.go` order

1. `app.DataDir` gives the default library folder. `app.AppDir` gives the app folder.
2. `libraries.ParseArgs(os.Args[1:])`. A parse error: log and exit 2.
3. `libraries.Load(appDir)`. If `Fresh()`, run `CarryOver`.
4. `libraries.ResolveStart(...)` gives the folder and the flags.
5. If the folder holds a library, `app.OpenLibrary(folder)` ([R7](../research.md)). A failure other than `ErrLocked` on the last library sets the fallback to the default library and the notice.
6. Windows: `app.WebviewSlot(appDir)`.
7. On a fallback, append `libraries.NoticeArgs(notice)` to `os.Args`. Then call `wails.Run` with `app.InstanceID(folder, defaultDir)`. `OnSecondInstanceLaunch` calls `app.Focus` and `libraries.ShowNotice(service, libraries.ParseNotice(data.Args))`.
8. `OnStartup`: show a pending error and exit, or ask (no `--create`), or open. Then `SeedWelcome`, `rec.Touch` (not on fallback), and the present `Attach` calls on `lib.Store`, in the present order. `settings.SetShared` comes before `settings.Attach`. `libraries.Attach` comes last.

`stopWithError` takes the language from the record (`ResolvedLanguage` rule), not only from the system locale.
`StartErrorText` gets a text for `lock.ErrUnsupported` in both languages.

## Frontend wrappers (`lib/api/libraries.ts`)

`listLibraries`, `currentLibrary`, `chooseFolder`, `inspectFolder`, `createLibrary`, `openLibrary`, `removeLibrary`, `showLibraryFolder`, `getStartNotice`. Each uses `call<T>`.
`lib/tour/mockApp.ts` gets a `Libraries` mock with one default library, so the tour and the gallery run.

## Tests (write first)

- `internal/libraries`: record round trip; damaged JSON; `version` 2 read-only; `Touch` order, cap of 20, and dedupe through a link; `Remove` of the `last` entry clears `last`, and `Remove` of another entry keeps it; `NoticeArgs` and `ParseNotice` round trip; `ShowNotice` changes `StartNotice()`; two goroutines with `Touch` lose no entry; `CarryOver` from a test library with `ar` and `dark`, with bad values, and with no library; `ResolveStart` for each row of [cli.md](cli.md); `CheckName` table with Arabic, device names, and trailing dots; `Canonical` with a link.
- `internal/app`: `AppDir` with and without `XDG_DATA_HOME` and on Windows; `InstanceID` for the default folder, a library folder, a link, and Windows case; `WebviewSlot` takes slot 1 when slot 0 is held; `Launch` argument list (no shell).
- `internal/platform/lock`: `AcquireWait` succeeds after a release and fails after the wait; the error mapping table.
- `internal/store`: a second `Open` on the same file fails while the first is open; no `-shm` file after open.
- `internal/settings`: with a shared record, language and theme go to the record and other keys to the library; without one, the old tests pass unchanged.
