package main

import (
	"log"
	"path/filepath"

	"essayapp/internal/app"
)

// webviewPath gives the WebView2 user data folder of this window. It is in the app folder,
// not in a library (009 research R11). The process must keep release until it ends.
func webviewPath(appDir string) (path string, release func()) {
	path, release, err := app.WebviewSlot(appDir)
	if err != nil {
		// With no path, WebView2 makes a profile folder in %APPDATA%.
		log.Printf("webview2 folder: %v", err)
		return filepath.Join(appDir, "webview2", "0"), func() {}
	}
	return path, release
}
