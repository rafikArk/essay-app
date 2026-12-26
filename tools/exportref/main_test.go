package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/app"
	"essayapp/internal/export/model"
)

const input = "../../testdata/export/input/ref-en.json"

func TestDump(t *testing.T) {
	out := filepath.Join(t.TempDir(), "ref-en.dump")
	if err := run([]string{"-in", input, "-out", out}, os.Getenv); err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile(out)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(got), "isolate rtl lang=ar") {
		t.Errorf("dump = %s", got)
	}
}

func TestLoad(t *testing.T) {
	dir := t.TempDir()
	getenv := func(string) string { return dir }
	if err := run([]string{"-in", input, "-load"}, getenv); err != nil {
		t.Fatal(err)
	}
	lib, err := app.OpenLibrary(filepath.Join(dir, "essayapp"))
	if err != nil {
		t.Fatal(err)
	}
	defer lib.Close()
	var title, lang, docJSON string
	row := lib.Store.DB.QueryRow(`SELECT title, lang, doc_json FROM sheets`)
	if err := row.Scan(&title, &lang, &docJSON); err != nil {
		t.Fatal(err)
	}
	want, err := model.ReadSheet(input)
	if err != nil {
		t.Fatal(err)
	}
	if title != want.Title || lang != "en" || !strings.Contains(docJSON, "foreignTerm") {
		t.Errorf("sheet %q %q %s", title, lang, docJSON)
	}
}

// The tool must never write to the real library.
func TestLoadNeedsAScratchFolder(t *testing.T) {
	err := run([]string{"-in", input, "-load"}, func(string) string { return "" })
	if err == nil || !strings.Contains(err.Error(), "XDG_DATA_HOME") {
		t.Errorf("error = %v", err)
	}
}
