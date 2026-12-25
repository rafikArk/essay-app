// essayApp is an offline writing app for Arabic and English essays.
package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	err := wails.Run(&options.App{
		Title:  "essayApp",
		Width:  1100,
		Height: 720,
		// Frameless is false, so GTK draws the native title bar.
		Frameless:                false,
		AssetServer:              &assetserver.Options{Assets: assets},
		EnableDefaultContextMenu: true,
	})
	if err != nil {
		log.Fatal(err)
	}
}
