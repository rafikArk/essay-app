package main

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"essayapp/internal/store"
)

func TestRunSamples(t *testing.T) {
	lib, res := demo(t)
	// The sample essay is not in the library.
	if n := count(t, lib, `SELECT count(*) FROM sheets WHERE title = 'Test sample'`); n != 0 {
		t.Errorf("the sample essay is in the library %d times", n)
	}
	for _, lang := range langs {
		folder := filepath.Join(res.SamplesDir, lang)
		entries, err := os.ReadDir(folder)
		if err != nil {
			t.Fatal(err)
		}
		var names, paths []string
		for _, e := range entries {
			names = append(names, e.Name())
			paths = append(paths, filepath.Join(folder, e.Name()))
		}
		if want := []string{"sample.docx", "sample.md", "sample.txt"}; !slices.Equal(names, want) {
			t.Fatalf("%s: files %q, want %q", lang, names, want)
		}

		st, err := store.Open(filepath.Join(t.TempDir(), "scratch.db"))
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { st.Close() })
		report, err := newSeeder(st).importer.ImportPaths(paths, nil, lang)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range report.Files {
			if !f.OK {
				t.Errorf("%s: %s does not import: %s", lang, f.Name, f.Error)
			}
		}
	}
}
