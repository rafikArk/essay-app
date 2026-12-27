package main

import (
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/app"
	"essayapp/internal/library"
)

var langs = []string{"en", "ar"}

// demo runs the command on the fixture, and gives the open library and the loaded content.
func demo(t *testing.T) (*app.Library, Result) {
	t.Helper()
	keepEnv(t)
	out := t.TempDir()
	res, err := run([]string{"-out", out, "-content", "testdata"}, io.Discard, io.Discard)
	if err != nil {
		t.Fatal(err)
	}
	lib, err := app.OpenLibrary(filepath.Join(out, "data", "essayapp"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { lib.Close() })
	return lib, res
}

// keepEnv puts back the variables that the command sets.
func keepEnv(t *testing.T) {
	t.Setenv("XDG_DATA_HOME", os.Getenv("XDG_DATA_HOME"))
	t.Setenv("XDG_CONFIG_HOME", os.Getenv("XDG_CONFIG_HOME"))
}

func sheet(t *testing.T, lib *app.Library, id int64) library.Sheet {
	t.Helper()
	sheets := library.NewSheets()
	library.AttachSheets(sheets, lib.Store)
	s, err := sheets.Get(id)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func count(t *testing.T, lib *app.Library, query string, args ...any) (n int) {
	t.Helper()
	if err := lib.Store.DB.QueryRow(query, args...).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestRunGroupsAndEssays(t *testing.T) {
	lib, res := demo(t)
	groups := library.NewGroups()
	library.AttachGroups(groups, lib.Store)
	list, err := groups.List()
	if err != nil {
		t.Fatal(err)
	}
	byID := map[int64]library.Group{}
	for _, g := range list {
		byID[g.ID] = g
	}
	if len(list) != 4 {
		t.Fatalf("%d groups, want 4", len(list))
	}
	// The sample essay is not in the library.
	if n := count(t, lib, `SELECT count(*) FROM sheets`); n != 10 {
		t.Errorf("%d essays, want 10", n)
	}
	for _, lang := range langs {
		ids := res.IDs[lang]
		writing := sheet(t, lib, ids["writing"])
		if writing.Lang != lang || writing.Topic == "" || writing.Title == "" || !writing.Starred || writing.Trashed {
			t.Errorf("%s writing: %+v", lang, writing.SheetSummary)
		}
		walks := byID[*writing.GroupID]
		if walks.ParentID == nil || walks.Color != "orange" || walks.Icon != "leaf" || byID[*walks.ParentID].Color != "teal" {
			t.Errorf("%s group of writing: %+v", lang, walks)
		}
		if trash := sheet(t, lib, ids["trash"]); !trash.Trashed || trash.GroupID != nil {
			t.Errorf("%s trash: %+v", lang, trash.SheetSummary)
		}
		if !strings.Contains(writing.DocJSON, `{"type":"foreignTerm","attrs":{"lang":`) {
			t.Errorf("%s: no foreign term in %s", lang, writing.DocJSON)
		}
		set := res.Sets[lang]
		if set.Writing != ids["writing"] || set.Method != ids["method"] || set.History != ids["history"] ||
			set.Guide != ids["guide"] || set.SearchWord == "" || len(set.RewriteRef) != 12 {
			t.Errorf("%s set: %+v", lang, set)
		}
	}
}

func TestRunRefusesAnExistingLibrary(t *testing.T) {
	keepEnv(t)
	out := t.TempDir()
	data := filepath.Join(out, "data", "essayapp")
	if err := os.MkdirAll(data, 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := run([]string{"-out", out, "-content", "testdata"}, io.Discard, io.Discard); err == nil {
		t.Fatal("no error")
	}
	files, err := os.ReadDir(data)
	if err != nil || len(files) != 0 {
		t.Errorf("the command changed the folder: %v %v", files, err)
	}
}

func TestRunBadFlags(t *testing.T) {
	keepEnv(t)
	for _, args := range [][]string{
		{},
		{"-out", t.TempDir(), "-ui", "fr"},
		{"-out", t.TempDir(), "-content", "absent"},
	} {
		if _, err := run(args, io.Discard, io.Discard); err == nil {
			t.Errorf("%q: no error", args)
		}
	}
}
