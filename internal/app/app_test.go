package app

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"essayapp/internal/platform/lock"
)

func TestDataDir(t *testing.T) {
	cases := []struct{ xdg, want string }{
		{"/data", "/data/essayapp"},
		{"", "/home/w/.local/share/essayapp"},
		// The XDG specification says to ignore a relative path.
		{"rel", "/home/w/.local/share/essayapp"},
	}
	for _, c := range cases {
		vars := map[string]string{"XDG_DATA_HOME": c.xdg, "HOME": "/home/w"}
		got, err := DataDir(func(key string) string { return vars[key] })
		if err != nil || got != c.want {
			t.Errorf("XDG_DATA_HOME=%q: got %q, %v", c.xdg, got, err)
		}
	}
	if _, err := DataDir(func(string) string { return "" }); err == nil {
		t.Error("no HOME: want an error")
	}
}

func TestInfo(t *testing.T) {
	got := New("/data/essayapp").Info()
	if got.Version != Version || got.LibraryPath != "/data/essayapp/library.db" {
		t.Fatalf("got %+v", got)
	}
}

func TestSetWindowTitle(t *testing.T) {
	a := New("/data/essayapp")
	var titles []string
	a.setTitle = func(_ context.Context, title string) { titles = append(titles, title) }

	a.SetWindowTitle("early") // no window yet
	Startup(a, context.Background())
	a.SetWindowTitle("مقال")

	if len(titles) != 1 || titles[0] != "مقال" {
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
