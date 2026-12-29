// essayApp is an offline writing app for Arabic and English essays.
package main

import (
	"context"
	"embed"
	"errors"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sync/atomic"
	"time"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/linux"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/app"
	exporter "essayapp/internal/export"
	"essayapp/internal/guide"
	"essayapp/internal/history"
	"essayapp/internal/importer"
	"essayapp/internal/libraries"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/platform/locale"
	"essayapp/internal/platform/lock"
	"essayapp/internal/platform/spell"
	"essayapp/internal/platform/theme"
	"essayapp/internal/search"
	"essayapp/internal/settings"
)

//go:embed all:frontend/dist
var assets embed.FS

// icon is the window icon. tools/icons/make_icons.py makes it.
//
// GTK 3 drops a window icon over 256 px, so the window gets the 256 px icon.
//
//go:embed docs/assets/icon/essayapp-256.png
var icon []byte

// fonts are the faces of the PDF export (004 research R3).
//
//go:embed frontend/src/assets/fonts/*.ttf frontend/src/assets/fonts/OFL.txt
var fonts embed.FS

func main() {
	// dataDir is the folder of the default library.
	dataDir, err := app.DataDir(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	dataDir = canonical(dataDir)
	appDir, err := app.AppDir(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	// The default folder without the override is only for the instance id: a second data
	// folder, as in the demo, gets its own running copy (007 research R12).
	// With no default folder, the id has the suffix of dataDir.
	plainDir, _ := app.DataDir(func(key string) string {
		if key == "XDG_DATA_HOME" {
			return ""
		}
		return os.Getenv(key)
	})
	if plainDir != "" {
		plainDir = canonical(plainDir)
	}
	args, err := libraries.ParseArgs(os.Args[1:])
	if err != nil {
		log.Print(err)
		os.Exit(2)
	}
	chosen := opening{start: libraries.Start{Folder: dataDir}}
	var webview string
	if !generatingBindings {
		chosen = openStart(args, dataDir, appDir)
		var release func()
		webview, release = webviewPath(appDir)
		defer release()
		// Another window can have the default library open. The single-instance check then
		// passes these arguments to it (009 research R19).
		if notice := chosen.start.Notice; notice.Kind != "" {
			log.Printf("last library %s: %s %s", notice.Folder, notice.Kind, notice.Reason)
			os.Args = append(os.Args, libraries.NoticeArgs(notice)...)
		}
	}
	rec, folder := chosen.record, chosen.start.Folder

	application := app.New(folder)
	prefs := settings.NewService(locale.Getenv)
	sheets := library.NewSheets()
	groups := library.NewGroups()
	speller := spell.NewService(os.Getenv)
	notebook := notes.New()
	versions := history.New()
	finder := search.New()
	library.OnDuplicate(sheets, notes.CopyNotes)
	guides := guide.New()
	library.OnDuplicate(sheets, guide.CopyGuide)
	exportService := exporter.NewService(sheets, func(id int64) ([]notes.Note, error) {
		return notes.Read(notebook, id)
	})
	importService := importer.NewService()
	faces, err := fs.Sub(fonts, "frontend/src/assets/fonts")
	if err != nil {
		log.Fatal(err)
	}
	exporter.SetFonts(exportService, faces)
	var opened atomic.Pointer[app.Library]
	current := libraries.LibraryRef{Folder: folder, Name: filepath.Base(folder), IsDefault: folder == dataDir}
	switcher := libraries.New(rec, current, dataDir, app.Launch, chosen.start.Notice)
	libraries.SetOpener(switcher, app.OpenPath)

	// The portal starts before the window, because the window color needs the scheme.
	var appContext atomic.Pointer[context.Context]
	var portal *theme.Portal
	appTheme, scheme := "system", "unknown"
	if rec != nil {
		_, appTheme = rec.Shared()
	}
	if !generatingBindings {
		portal = theme.Watch(func(scheme string) {
			// Before OnStartup there is no window. The settings then read the new scheme.
			if ctx := appContext.Load(); ctx != nil {
				runtime.EventsEmit(*ctx, "system:color-scheme", map[string]string{"scheme": scheme})
			}
		})
		scheme = portal.Scheme()
	}

	err = wails.Run(&options.App{
		Title:  "essayApp",
		Width:  1100,
		Height: 720,
		// The smallest size that the layout supports (005 research R8).
		MinWidth:  800,
		MinHeight: 600,
		// A dark window must not be white before the page loads.
		BackgroundColour: app.WindowColor(appTheme, scheme),
		// Frameless is false, so GTK draws the native title bar.
		Frameless:                false,
		AssetServer:              &assetserver.Options{Assets: assets},
		EnableDefaultContextMenu: true,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: app.InstanceID(folder, plainDir),
			OnSecondInstanceLaunch: func(data options.SecondInstanceData) {
				app.Focus(application)
				libraries.ShowNotice(switcher, libraries.ParseNotice(data.Args))
			},
		},
		// Wails runs OnStartup at the same time as the single-instance check.
		// A second copy exits in that check, before GTK can show a dialog.
		// The library lock keeps the database closed in each other case.
		OnStartup: func(ctx context.Context) {
			app.Startup(application, ctx)
			lib := chosen.open(ctx)
			opened.Store(lib)
			// A new library gets the welcome essay. The app can run without it.
			if err := app.SeedWelcome(lib); err != nil {
				log.Printf("welcome essay: %v", err)
			}
			// A fallback keeps the last library of the record (009 spec FR-016).
			if rec != nil && chosen.start.Notice.Kind == "" {
				// The record logs its errors, and the library works without it.
				_ = rec.Touch(folder, time.Now())
			}
			emit := func(event string, payload any) { runtime.EventsEmit(ctx, event, payload) }
			appContext.Store(&ctx)
			// Attach lets Get run, so the readers come first.
			settings.SetSystemScheme(prefs, portal.Scheme)
			if rec != nil {
				settings.SetShared(prefs, rec)
			}
			settings.Attach(prefs, lib.Store)
			library.EmitSheets(sheets, emit)
			library.EmitGroups(groups, emit)
			// Attach adds a save listener, so it comes before the sheets can save.
			search.Attach(finder, lib.Store, sheets)
			library.AttachSheets(sheets, lib.Store)
			library.AttachGroups(groups, lib.Store)
			notes.Attach(notebook, lib.Store)
			exporter.Attach(exportService, saveDialog(ctx))
			importer.Attach(importService, lib.Store, sheets, openDialog(ctx))
			history.Attach(versions, lib.Store, sheets)
			guide.Attach(guides, lib.Store)
			// It comes last, so that the list has the Touch of this library.
			libraries.Attach(switcher, ctx)
		},
		// The frontend saves before the window closes.
		OnBeforeClose: func(context.Context) bool {
			return app.BeforeClose(application, opened.Load() != nil)
		},
		OnShutdown: func(context.Context) {
			if lib := opened.Load(); lib != nil {
				if err := lib.Close(); err != nil {
					log.Print(err)
				}
			}
		},
		Linux:   &linux.Options{Icon: icon},
		Windows: &windows.Options{WebviewUserDataPath: webview},
		Bind: []interface{}{application, prefs, sheets, groups, speller, notebook, guides, versions, finder,
			exportService, importService, switcher},
	})
	if err != nil {
		log.Fatal(err)
	}
}

// saveDialog asks for an export file with the GTK or Windows dialog.
func saveDialog(ctx context.Context) exporter.SaveDialog {
	return func(o exporter.SaveOptions) (string, error) {
		return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
			DefaultDirectory: o.Folder,
			DefaultFilename:  o.Name,
			Filters:          []runtime.FileFilter{{DisplayName: "*." + o.Format, Pattern: "*." + o.Format}},
		})
	}
}

// openDialog asks for the files of an import.
func openDialog(ctx context.Context) importer.OpenDialog {
	return func() ([]string, error) {
		return runtime.OpenMultipleFilesDialog(ctx, runtime.OpenDialogOptions{
			Filters: []runtime.FileFilter{{
				DisplayName: "*.md *.markdown *.txt *.docx",
				Pattern:     "*.md;*.markdown;*.txt;*.docx",
			}},
		})
	}
}

// opening is the choice of a start, and the library when main opened it.
type opening struct {
	record *libraries.Record // nil when app.json cannot be read
	start  libraries.Start
	lib    *app.Library
	err    error
}

// openStart picks the library before the window opens, because the instance id comes from
// its folder (009 research R7). It makes no library: open does that in OnStartup.
func openStart(args libraries.Args, defaultDir, appDir string) opening {
	rec, err := libraries.Load(appDir)
	if err != nil {
		// The app runs without the record. It then writes nothing to it.
		log.Printf("app record: %v", err)
		rec = nil
	} else if err := libraries.CarryOver(rec, filepath.Join(defaultDir, "library.db")); err != nil {
		log.Printf("carry-over of language and theme: %v", err)
	}
	out := opening{record: rec, start: libraries.ResolveStart(args, rec, defaultDir, libraries.HasLibrary)}
	if out.err = out.start.Err; out.err != nil || !libraries.HasLibrary(out.start.Folder) {
		return out
	}
	out.lib, out.err = app.OpenLibrary(out.start.Folder)
	// With a held lock, the single-instance check looks for the window that has the library.
	if out.err == nil || errors.Is(out.err, lock.ErrLocked) {
		return out
	}
	fallback, ok := out.start.Fallback(defaultDir, out.err)
	if !ok {
		return out
	}
	log.Print(out.err)
	out.start, out.err = fallback, nil
	if libraries.HasLibrary(fallback.Folder) {
		out.lib, out.err = app.OpenLibrary(fallback.Folder)
	}
	return out
}

// open gives the library of the window. It asks or stops with a dialog when it must.
func (o opening) open(ctx context.Context) *app.Library {
	if o.err != nil {
		stopWithError(ctx, o.err, language(o.record))
	}
	if o.lib != nil {
		return o.lib
	}
	if o.start.Ask && !confirmCreate(ctx, o.start.Folder, language(o.record)) {
		os.Exit(0)
	}
	lib, err := app.OpenLibrary(o.start.Folder)
	if err != nil {
		stopWithError(ctx, err, language(o.record))
	}
	return lib
}

// canonical gives the one path of a folder. A path that cannot be resolved stays clean.
func canonical(folder string) string {
	if path, err := libraries.Canonical(folder); err == nil {
		return path
	}
	return filepath.Clean(folder)
}

// language gives the language of the dialogs: from the app record, else from the system.
func language(rec *libraries.Record) string {
	if rec != nil {
		if shared, _ := rec.Shared(); shared != "system" {
			return shared
		}
	}
	return settings.ResolveLocale(locale.Getenv)
}

// confirmCreate asks before the app makes a library in folder (009 research R13).
func confirmCreate(ctx context.Context, folder, lang string) bool {
	title, message := app.CreateQuestionText(folder, lang)
	answer, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
		Type:    runtime.QuestionDialog,
		Title:   title,
		Message: message,
	})
	if err != nil {
		log.Print(err)
	}
	return answer == "Yes"
}

// stopWithError shows the reason and ends the process.
func stopWithError(ctx context.Context, cause error, lang string) {
	log.Print(cause)
	title, message := app.StartErrorText(cause, lang)
	_, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
		Type:    runtime.ErrorDialog,
		Title:   title,
		Message: message,
	})
	if err != nil {
		log.Print(err)
	}
	os.Exit(1)
}
