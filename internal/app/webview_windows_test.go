package app

import (
	"path/filepath"
	"testing"

	"essayapp/internal/platform/lock"
)

func TestWebviewSlot(t *testing.T) {
	appDir := t.TempDir()
	held, err := lock.Acquire(filepath.Join(appDir, "webview2", "0.lock"))
	if err != nil {
		t.Fatal(err)
	}
	defer held.Release()

	path, release, err := WebviewSlot(appDir)
	if err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(appDir, "webview2", "1"); path != want {
		t.Errorf("path = %q, want %q", path, want)
	}
	// A released slot is free again.
	release()
	again, release, err := WebviewSlot(appDir)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	if again != path {
		t.Errorf("after a release: %q, want %q", again, path)
	}
}
