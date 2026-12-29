package libraries

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"essayapp/internal/store"
)

// library makes a default library with the given rows in its settings table. It gives the
// path of the database, with the library closed.
func library(t *testing.T, rows map[string]string) string {
	t.Helper()
	path := filepath.Join(realDir(t), "library.db")
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	for key, value := range rows {
		if _, err := st.DB.Exec(`INSERT INTO settings (key, value) VALUES (?, ?)`, key, value); err != nil {
			t.Fatal(err)
		}
	}
	if err := st.Close(); err != nil {
		t.Fatal(err)
	}
	return path
}

func files(t *testing.T, dir string) map[string][]byte {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string][]byte{}
	for _, e := range entries {
		data, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			t.Fatal(err)
		}
		out[e.Name()] = data
	}
	return out
}

func carryOver(t *testing.T, r *Record, db string) {
	t.Helper()
	if err := CarryOver(r, db); err != nil {
		t.Fatal(err)
	}
}

func TestCarryOverTakesTheValuesOfTheDefaultLibrary(t *testing.T) {
	db := library(t, map[string]string{"ui.language": `"ar"`, "ui.theme": `"dark"`})
	before := files(t, filepath.Dir(db))
	dir := appDir(t)
	r := load(t, dir)
	carryOver(t, r, db)

	again := load(t, dir)
	if again.Fresh() || len(again.Recent()) != 0 || again.Last() != "" {
		t.Errorf("fresh %v, %v, %q", again.Fresh(), again.Recent(), again.Last())
	}
	wantShared(t, again, "ar", "dark")

	after := files(t, filepath.Dir(db))
	if len(after) != len(before) {
		t.Errorf("the library folder changed: %d files, want %d", len(after), len(before))
	}
	for name, data := range before {
		if !bytes.Equal(after[name], data) {
			t.Errorf("%s changed", name)
		}
	}
}

func TestCarryOverGivesSystem(t *testing.T) {
	cases := map[string]func(t *testing.T) string{
		"bad values": func(t *testing.T) string {
			return library(t, map[string]string{"ui.language": `"fr"`, "ui.theme": `dark`})
		},
		"no rows":    func(t *testing.T) string { return library(t, nil) },
		"no library": func(t *testing.T) string { return filepath.Join(realDir(t), "none", "library.db") },
		"a folder":   func(t *testing.T) string { return realDir(t) },
	}
	for name, db := range cases {
		t.Run(name, func(t *testing.T) {
			dir := appDir(t)
			path := db(t)
			carryOver(t, load(t, dir), path)
			again := load(t, dir)
			if again.Fresh() {
				t.Error("still fresh")
			}
			wantShared(t, again, "system", "system")
			if name == "no library" {
				if _, err := os.Stat(filepath.Dir(path)); !os.IsNotExist(err) {
					t.Errorf("the library folder was made: %v", err)
				}
			}
		})
	}
}

func TestCarryOverWritesOnlyAFreshRecord(t *testing.T) {
	db := library(t, map[string]string{"ui.language": `"ar"`})
	dir := appDir(t)
	first, second := load(t, dir), load(t, dir)
	en := "en"
	if err := second.SetShared(&en, nil); err != nil {
		t.Fatal(err)
	}
	// first still tells fresh, but the file is not fresh now.
	carryOver(t, first, db)
	wantShared(t, first, "en", "system")
}

// A library that cannot be read must not stop the start. The next start tries again.
func TestCarryOverTriesAgainAfterAReadFailure(t *testing.T) {
	db := library(t, map[string]string{"ui.language": `"ar"`, "ui.theme": `"dark"`})
	holder, err := store.Open(db)
	if err != nil {
		t.Fatal(err)
	}
	dir := appDir(t)
	r := load(t, dir)
	if err := CarryOver(r, db); err == nil {
		t.Fatal("no error while another holder has the library")
	}
	wantShared(t, r, "system", "system")
	// This run still writes the record, and the next start still carries the values over.
	touch(t, r, realDir(t), when)
	if err := holder.Close(); err != nil {
		t.Fatal(err)
	}

	next := load(t, dir)
	if !next.Fresh() {
		t.Fatal("not fresh")
	}
	carryOver(t, next, db)
	wantShared(t, next, "ar", "dark")
	if len(next.Recent()) != 1 || next.Last() == "" {
		t.Errorf("the carry-over lost the recent list: %v", next.Recent())
	}
}

// The run uses the read values when the record cannot be written.
func TestCarryOverKeepsTheValuesWhenTheWriteFails(t *testing.T) {
	db := library(t, map[string]string{"ui.language": `"ar"`, "ui.theme": `"dark"`})
	dir := appDir(t)
	r := load(t, dir)
	// A file in place of the app folder stops each write.
	if err := os.WriteFile(dir, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := CarryOver(r, db); err == nil {
		t.Fatal("no error")
	}
	if err := os.Remove(dir); err != nil {
		t.Fatal(err)
	}
	wantShared(t, r, "ar", "dark")
}
