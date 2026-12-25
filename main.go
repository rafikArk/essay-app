// essayApp is an offline writing app for Arabic and English essays.
package main

import (
	"context"
	"embed"
	"log"
	"os"
	"sync/atomic"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/app"
	"essayapp/internal/settings"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	dataDir, err := app.DataDir(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	application := app.New(dataDir)
	prefs := settings.NewService(os.Getenv)
	var library atomic.Pointer[app.Library]

	err = wails.Run(&options.App{
		Title:  "essayApp",
		Width:  1100,
		Height: 720,
		// Frameless is false, so GTK draws the native title bar.
		Frameless:                false,
		AssetServer:              &assetserver.Options{Assets: assets},
		EnableDefaultContextMenu: true,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "essayapp",
			OnSecondInstanceLaunch: func(options.SecondInstanceData) {
				app.Focus(application)
			},
		},
		// Wails runs OnStartup at the same time as the single-instance check.
		// A second copy exits in that check, before GTK can show a dialog.
		// The flock keeps the database closed in each other case.
		OnStartup: func(ctx context.Context) {
			app.Startup(application, ctx)
			lib, err := app.OpenLibrary(dataDir)
			if err != nil {
				stopWithError(ctx, err)
			}
			library.Store(lib)
			settings.Attach(prefs, lib.Store)
		},
		OnShutdown: func(context.Context) {
			if lib := library.Load(); lib != nil {
				if err := lib.Close(); err != nil {
					log.Print(err)
				}
			}
		},
		Bind: []interface{}{application, prefs},
	})
	if err != nil {
		log.Fatal(err)
	}
}

// stopWithError shows the reason and ends the process.
func stopWithError(ctx context.Context, cause error) {
	log.Print(cause)
	title, message := app.StartErrorText(cause, settings.ResolveLocale(os.Getenv))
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
