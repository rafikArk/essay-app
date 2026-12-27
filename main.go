// essayApp is an offline writing app for Arabic and English essays.
package main

import (
	"context"
	"embed"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sync/atomic"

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
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/platform/locale"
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
//go:embed docs/assets/icon/essayapp-256.png
var icon []byte

// fonts are the faces of the PDF export (004 research R3).
//
//go:embed frontend/src/assets/fonts/*.ttf frontend/src/assets/fonts/OFL.txt
var fonts embed.FS

func main() {
	dataDir, err := app.DataDir(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	// A second data folder, as in the demo, gets its own running copy (007 research R12).
	// With no default folder, the id has the suffix of dataDir.
	defaultDir, _ := app.DataDir(func(key string) string {
		if key == "XDG_DATA_HOME" {
			return ""
		}
		return os.Getenv(key)
	})
	application := app.New(dataDir)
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

	err = wails.Run(&options.App{
		Title:  "essayApp",
		Width:  1100,
		Height: 720,
		// The smallest size that the layout supports (005 research R8).
		MinWidth:  800,
		MinHeight: 600,
		// Frameless is false, so GTK draws the native title bar.
		Frameless:                false,
		AssetServer:              &assetserver.Options{Assets: assets},
		EnableDefaultContextMenu: true,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: app.InstanceID(dataDir, defaultDir),
			OnSecondInstanceLaunch: func(options.SecondInstanceData) {
				app.Focus(application)
			},
		},
		// Wails runs OnStartup at the same time as the single-instance check.
		// A second copy exits in that check, before GTK can show a dialog.
		// The library lock keeps the database closed in each other case.
		OnStartup: func(ctx context.Context) {
			app.Startup(application, ctx)
			lib, err := app.OpenLibrary(dataDir)
			if err != nil {
				stopWithError(ctx, err)
			}
			opened.Store(lib)
			// A new library gets the welcome essay. The app can run without it.
			if err := app.SeedWelcome(lib); err != nil {
				log.Printf("welcome essay: %v", err)
			}
			emit := func(event string, payload any) { runtime.EventsEmit(ctx, event, payload) }
			portal := theme.Watch(func(scheme string) {
				emit("system:color-scheme", map[string]string{"scheme": scheme})
			})
			// Attach lets Get run, so the reader comes first.
			settings.SetSystemScheme(prefs, portal.Scheme)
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
		Linux: &linux.Options{Icon: icon},
		// With no path, WebView2 makes a profile folder in %APPDATA%.
		Windows: &windows.Options{WebviewUserDataPath: filepath.Join(dataDir, "webview2")},
		Bind: []interface{}{application, prefs, sheets, groups, speller, notebook, guides, versions, finder,
			exportService, importService},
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

// stopWithError shows the reason and ends the process.
func stopWithError(ctx context.Context, cause error) {
	log.Print(cause)
	title, message := app.StartErrorText(cause, settings.ResolveLocale(locale.Getenv))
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
