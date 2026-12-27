package app

import (
	"encoding/json"
	"strings"
	"testing"

	"essayapp/internal/library"
	"essayapp/internal/settings"
)

// openSeeded opens the library as the app does at a start.
func openSeeded(t *testing.T, dir string) *Library {
	t.Helper()
	lib, err := OpenLibrary(dir)
	if err != nil {
		t.Fatal(err)
	}
	if err := SeedWelcome(lib); err != nil {
		t.Fatal(err)
	}
	return lib
}

func countSheets(t *testing.T, lib *Library) (n int) {
	t.Helper()
	if err := lib.Store.DB.QueryRow(`SELECT count(*) FROM sheets`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestSeedWelcomeInANewLibrary(t *testing.T) {
	lib := openSeeded(t, t.TempDir())
	defer lib.Close()
	if n := countSheets(t, lib); n != 1 {
		t.Fatalf("sheets = %d, want 1", n)
	}
	var id, last int64
	var title, lang, docJSON string
	var guides int
	if err := lib.Store.DB.QueryRow(`SELECT id, title, lang, doc_json FROM sheets`).
		Scan(&id, &title, &lang, &docJSON); err != nil {
		t.Fatal(err)
	}
	if title != "Essay writing guide" || lang != "en" {
		t.Errorf("title = %q, lang = %q", title, lang)
	}
	var stored struct {
		Attrs struct {
			Outline []struct{ Text string }
		}
	}
	if err := json.Unmarshal([]byte(docJSON), &stored); err != nil {
		t.Fatal(err)
	}
	if n := len(stored.Attrs.Outline); n != 14 {
		t.Errorf("outline items = %d, want 14", n)
	}
	if !strings.Contains(docJSON, "https://essay.app/guide/") {
		t.Errorf("the essay has no link to the guide")
	}
	if err := lib.Store.DB.QueryRow(`SELECT value FROM settings WHERE key = 'ui.lastSheetId'`).Scan(&last); err != nil {
		t.Fatal(err)
	}
	if last != id {
		t.Errorf("last sheet = %d, want %d", last, id)
	}
	// The guide stays off.
	if err := lib.Store.DB.QueryRow(`SELECT count(*) FROM guides`).Scan(&guides); err != nil {
		t.Fatal(err)
	}
	if guides != 0 {
		t.Errorf("guides = %d, want 0", guides)
	}
}

func TestSeedWelcomeOneTimeOnly(t *testing.T) {
	dir := t.TempDir()
	openSeeded(t, dir).Close()
	lib := openSeeded(t, dir)
	if n := countSheets(t, lib); n != 1 {
		t.Fatalf("sheets after a second start = %d, want 1", n)
	}
	// A deleted essay does not come back.
	if _, err := lib.Store.DB.Exec(`DELETE FROM sheets`); err != nil {
		t.Fatal(err)
	}
	lib.Close()
	lib = openSeeded(t, dir)
	defer lib.Close()
	if n := countSheets(t, lib); n != 0 {
		t.Errorf("sheets after a delete = %d, want 0", n)
	}
}

func TestSeedWelcomeKeepsAnExistingLibrary(t *testing.T) {
	dir := t.TempDir()
	lib, err := OpenLibrary(dir)
	if err != nil {
		t.Fatal(err)
	}
	lib.Close()
	lib = openSeeded(t, dir)
	defer lib.Close()
	if n := countSheets(t, lib); n != 0 {
		t.Errorf("sheets = %d, want 0", n)
	}
}

// Only the first start of a library tells the window to open the outline.
func TestSettingsTellTheFirstStart(t *testing.T) {
	dir := t.TempDir()
	for _, want := range []bool{true, false} {
		lib := openSeeded(t, dir)
		prefs := settings.NewService(func(string) string { return "" })
		settings.Attach(prefs, lib.Store)
		got, err := prefs.Get()
		lib.Close()
		if err != nil {
			t.Fatal(err)
		}
		if got.NewLibrary != want {
			t.Errorf("NewLibrary = %v, want %v", got.NewLibrary, want)
		}
	}
}

// The settings service must read the key that the seed writes.
func TestSeedWelcomeSetsTheLastSheetOfTheSettings(t *testing.T) {
	lib := openSeeded(t, t.TempDir())
	defer lib.Close()
	prefs := settings.NewService(func(string) string { return "" })
	settings.Attach(prefs, lib.Store)
	got, err := prefs.Get()
	if err != nil {
		t.Fatal(err)
	}
	if got.LastSheetID == nil {
		t.Fatal("no last sheet")
	}
	sheets := library.NewSheets()
	library.AttachSheets(sheets, lib.Store)
	if _, err := sheets.Get(*got.LastSheetID); err != nil {
		t.Errorf("the last sheet does not exist: %v", err)
	}
}
