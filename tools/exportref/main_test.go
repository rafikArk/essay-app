package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/app"
	"essayapp/internal/export/model"
	printer "essayapp/internal/platform/pdf"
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

func TestDocx(t *testing.T) {
	out := filepath.Join(t.TempDir(), "ref-en.docx")
	if err := run([]string{"-in", input, "-format", "docx", "-out", out}, os.Getenv); err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile(out)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(got), "PK") {
		t.Errorf("no zip file: %.20q", got)
	}
}

func TestHTML(t *testing.T) {
	out := filepath.Join(t.TempDir(), "ref-en.html")
	if err := run([]string{"-in", input, "-format", "html", "-out", out}, os.Getenv); err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile(out)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(got), "<!DOCTYPE html>") {
		t.Errorf("no HTML file: %.20q", got)
	}
}

func TestSections(t *testing.T) {
	for _, format := range []string{"md", "txt"} {
		out := filepath.Join(t.TempDir(), "out."+format)
		args := []string{"-in", "../../testdata/export/input/notes-outline-en.json", "-format", format,
			"-outline", "-notes", "-out", out}
		if err := run(args, os.Getenv); err != nil {
			t.Fatal(err)
		}
		got, err := os.ReadFile(out)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(string(got), "Topic and outline") || !strings.Contains(string(got), "Say what focus means") {
			t.Errorf("%s: %s", format, got)
		}
	}
}

// -load also stores the notes.
func TestLoadNotes(t *testing.T) {
	dir := t.TempDir()
	in := "../../testdata/export/input/notes-outline-en.json"
	if err := run([]string{"-in", in, "-load"}, func(string) string { return dir }); err != nil {
		t.Fatal(err)
	}
	lib, err := app.OpenLibrary(filepath.Join(dir, "essayapp"))
	if err != nil {
		t.Fatal(err)
	}
	defer lib.Close()
	want, err := model.ReadNotes(in)
	if err != nil {
		t.Fatal(err)
	}
	var got int
	if err := lib.Store.DB.QueryRow(`SELECT count(*) FROM notes`).Scan(&got); err != nil {
		t.Fatal(err)
	}
	if got != len(want) || got == 0 {
		t.Errorf("%d notes, want %d", got, len(want))
	}
}

// With no WebKit, the tool gives an error. A build with WebKit needs a display, and the
// pdfit test of internal/export/pdf covers its output.
func TestPDF(t *testing.T) {
	out := filepath.Join(t.TempDir(), "ref-en.pdf")
	args := []string{"-in", input, "-format", "pdf", "-fonts", "../../frontend/src/assets/fonts", "-out", out}
	if printer.Available {
		t.Skip("see print_pdfit_test.go")
	}
	if err := run(args, os.Getenv); err == nil || !strings.Contains(err.Error(), "PDF") {
		t.Errorf("err = %v", err)
	}
	if err := run(args[:len(args)-2], os.Getenv); err == nil {
		t.Error("no error with no -out")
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
