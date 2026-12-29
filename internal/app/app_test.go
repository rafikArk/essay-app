package app

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"essayapp/internal/platform/lock"
)

func TestInfo(t *testing.T) {
	got := New("/data/essayapp").Info()
	want := Info{
		Version:       Version,
		LibraryPath:   filepath.Join("/data/essayapp", "library.db"),
		LibraryName:   "essayapp",
		LibraryFolder: "/data/essayapp",
	}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func TestSetWindowTitle(t *testing.T) {
	a := New("/data/رواية")
	var titles []string
	a.setTitle = func(_ context.Context, title string) { titles = append(titles, title) }

	a.SetWindowTitle("early") // no window yet
	Startup(a, context.Background())
	a.SetWindowTitle("مقال")

	// Each part is isolated, so that the order holds in both directions (009 research R18).
	want := "\u2068مقال\u2069 — \u2068رواية\u2069"
	if len(titles) != 1 || titles[0] != want {
		t.Fatalf("titles = %q", titles)
	}
}

func TestOpenLibrary(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "essayapp")
	lib, err := OpenLibrary(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer lib.Close()
	if _, err := os.Stat(filepath.Join(dir, "library.db")); err != nil {
		t.Fatal(err)
	}
}

func TestOpenLibraryStopsAtTheLock(t *testing.T) {
	dir := t.TempDir()
	held, err := lock.Acquire(filepath.Join(dir, "library.db.lock"))
	if err != nil {
		t.Fatal(err)
	}
	defer held.Release()

	if _, err := OpenLibrary(dir); !errors.Is(err, lock.ErrLocked) {
		t.Fatalf("got %v, want ErrLocked", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "library.db")); !os.IsNotExist(err) {
		t.Fatalf("the database was opened: %v", err)
	}
}

func TestStartErrorText(t *testing.T) {
	_, en := StartErrorText(lock.ErrLocked, "en")
	_, ar := StartErrorText(lock.ErrLocked, "ar")
	_, other := StartErrorText(errors.New("disk fault"), "en")
	if en == ar || en == other {
		t.Fatalf("texts are not distinct: %q, %q, %q", en, ar, other)
	}
}

// The version of essayapp.exe comes from wails.json.
func TestWailsVersion(t *testing.T) {
	data, err := os.ReadFile("../../wails.json")
	if err != nil {
		t.Fatal(err)
	}
	var config struct {
		Info struct {
			ProductVersion string `json:"productVersion"`
		} `json:"info"`
	}
	if err := json.Unmarshal(data, &config); err != nil {
		t.Fatal(err)
	}
	if config.Info.ProductVersion != Version {
		t.Errorf("wails.json productVersion = %q, want %q", config.Info.ProductVersion, Version)
	}
}
