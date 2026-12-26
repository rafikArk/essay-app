package importer_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/importer"
	"essayapp/internal/importer/docx"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

type fixture struct {
	service *importer.Service
	store   *store.Store
	groups  *library.Groups
	events  []library.Change
	paths   []string // what the dialog gives
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := &fixture{service: importer.NewService(), store: st, groups: library.NewGroups()}
	sheets := library.NewSheets()
	library.EmitSheets(sheets, func(_ string, payload any) {
		f.events = append(f.events, payload.(library.Change))
	})
	library.AttachSheets(sheets, st)
	library.AttachGroups(f.groups, st)
	importer.Attach(f.service, st, sheets, func() ([]string, error) { return f.paths, nil })
	return f
}

func (f *fixture) count(t *testing.T) (n int) {
	t.Helper()
	if err := f.store.DB.QueryRow(`SELECT count(*) FROM sheets`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func write(t *testing.T, name, content string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), name)
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}

func code(err error) apperr.Code {
	if e, ok := err.(*apperr.Error); ok {
		return e.Code
	}
	return ""
}

func TestImportPaths(t *testing.T) {
	f := newFixture(t)
	group, err := f.groups.Create(nil, "Imported")
	if err != nil {
		t.Fatal(err)
	}
	const source = "# A title\n\nA *word*.[^1] ![](a.png)\n\n[^1]: A note.\n"
	paths := []string{
		write(t, "a.md", source),
		write(t, "empty.txt", " \n\u200f\n"),
		write(t, "cp1256.txt", "\xe3\xde\xc7\xe1"),
		write(t, "a.pdf", "text"),
		write(t, "big.txt", strings.Repeat("a", importer.MaxFileSize+1)),
		filepath.Join(t.TempDir(), "gone.md"),
		write(t, "digits.txt", "12 34"),
		// The stored document is larger than the limit.
		write(t, "wide.txt", strings.Repeat("a\n", 600_000)),
		write(t, "b.TXT", "مرحبا"),
	}
	report, err := f.service.ImportPaths(paths, &group.ID, "en")
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"", "empty", "unsupported_encoding", "unsupported_type", "too_large", "not_found", "", "too_large", ""}
	if len(report.Files) != len(want) {
		t.Fatalf("%d results", len(report.Files))
	}
	for i, r := range report.Files {
		if r.Error != want[i] || r.OK != (want[i] == "") || r.Path != paths[i] ||
			r.Name != filepath.Base(paths[i]) || r.Dropped == nil || r.OK != (r.SheetID > 0) {
			t.Errorf("%s: %+v", paths[i], r)
		}
	}
	first := report.Files[0]
	if first.Title != "A title" || first.Lang != "en" || !reflect.DeepEqual(first.Dropped, []string{"images"}) {
		t.Errorf("first result %+v", first)
	}
	if got := []string{report.Files[6].Title, report.Files[6].Lang, report.Files[8].Lang}; !reflect.DeepEqual(got, []string{"digits", "en", "ar"}) {
		t.Errorf("titles and languages %v", got)
	}
	ids := []int64{first.SheetID, report.Files[6].SheetID, report.Files[8].SheetID}
	if !reflect.DeepEqual(report.CreatedIDs, ids) || f.count(t) != 3 {
		t.Errorf("created %v, %d sheets", report.CreatedIDs, f.count(t))
	}
	if !reflect.DeepEqual(f.events, []library.Change{{Kind: "sheet", IDs: ids}}) {
		t.Errorf("events %+v", f.events)
	}
	var groupID int64
	var words int
	var docJSON string
	if err := f.store.DB.QueryRow(`SELECT group_id, word_count, doc_json FROM sheets WHERE id = ?`,
		first.SheetID).Scan(&groupID, &words, &docJSON); err != nil {
		t.Fatal(err)
	}
	if groupID != group.ID || words == 0 || !strings.Contains(docJSON, `"A note."`) {
		t.Errorf("group %d, %d words, %s", groupID, words, docJSON)
	}
	// The import does not change the source file.
	if data, err := os.ReadFile(paths[0]); err != nil || string(data) != source {
		t.Errorf("source %q, %v", data, err)
	}
}

func TestImportFailureChangesNothing(t *testing.T) {
	f := newFixture(t)
	// The database refuses the sheet after the insert starts.
	if _, err := f.store.DB.Exec(`CREATE TRIGGER refuse AFTER INSERT ON sheets
		WHEN new.title = 'bad' BEGIN SELECT RAISE(ABORT, 'refused'); END`); err != nil {
		t.Fatal(err)
	}
	report, err := f.service.ImportPaths([]string{write(t, "bad.txt", "text")}, nil, "ar")
	if err != nil {
		t.Fatal(err)
	}
	if r := report.Files[0]; r.OK || r.Error != "storage" || r.SheetID != 0 {
		t.Errorf("result %+v", r)
	}
	if f.count(t) != 0 || len(report.CreatedIDs) != 0 || report.CreatedIDs == nil || len(f.events) != 0 {
		t.Errorf("%d sheets, created %v, events %v", f.count(t), report.CreatedIDs, f.events)
	}
}

func TestImportRefusesTheRequest(t *testing.T) {
	f := newFixture(t)
	path := write(t, "a.txt", "text")
	missing := int64(99)
	f.paths = []string{path}
	for _, run := range []func(*int64, string) (importer.Report, error){
		f.service.Import,
		func(g *int64, l string) (importer.Report, error) { return f.service.ImportPaths([]string{path}, g, l) },
	} {
		if _, err := run(nil, "fr"); code(err) != apperr.InvalidInput {
			t.Errorf("language: %v", err)
		}
		if _, err := run(&missing, "en"); code(err) != apperr.NotFound {
			t.Errorf("group: %v", err)
		}
	}
	if f.count(t) != 0 {
		t.Errorf("%d sheets", f.count(t))
	}
}

func TestImportDialog(t *testing.T) {
	f := newFixture(t)
	report, err := f.service.Import(nil, "en")
	if err != nil || report.Files == nil || len(report.Files) != 0 || report.CreatedIDs == nil || len(f.events) != 0 {
		t.Errorf("closed dialog: %+v, %v", report, err)
	}
	f.paths = []string{write(t, "a.txt", "text")}
	report, err = f.service.Import(nil, "en")
	if err != nil || len(report.CreatedIDs) != 1 {
		t.Errorf("one file: %+v, %v", report, err)
	}
}

// DOCX has a larger size limit than the text kinds.
func TestImportSizeLimits(t *testing.T) {
	f := newFixture(t)
	report, err := f.service.ImportPaths([]string{
		// Larger than the text limit, so the DOCX reader gets it and finds no zip.
		write(t, "mid.docx", "PK"+strings.Repeat("a", importer.MaxFileSize)),
		write(t, "big.docx", "PK"+strings.Repeat("a", docx.MaxSize-1)),
	}, nil, "en")
	if err != nil {
		t.Fatal(err)
	}
	if got := []string{report.Files[0].Error, report.Files[1].Error}; !slices.Equal(got, []string{"damaged", "too_large"}) {
		t.Errorf("errors %v", got)
	}
}

// Each test file goes through the whole import (quickstart US3).
func TestImportTestFiles(t *testing.T) {
	f := newFixture(t)
	var paths []string
	for _, pattern := range []string{"*.md", "*.txt", "*.docx"} {
		found, err := filepath.Glob("../../testdata/import/" + pattern)
		if err != nil {
			t.Fatal(err)
		}
		paths = append(paths, found...)
	}
	failures := map[string]string{"empty.txt": "empty", "cp1256.txt": "unsupported_encoding",
		"png-renamed.docx": "not_docx", "protected.docx": "protected_or_old"}
	report, err := f.service.ImportPaths(paths, nil, "ar")
	if err != nil || len(paths) < 20 {
		t.Fatalf("%d files, %v", len(paths), err)
	}
	for _, r := range report.Files {
		if r.Error != failures[r.Name] {
			t.Errorf("%s: error %q", r.Name, r.Error)
		}
		if !r.OK {
			continue
		}
		data, err := os.ReadFile(strings.TrimSuffix(r.Path, filepath.Ext(r.Path)) + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var want struct {
			Title, Lang string
			Dropped     []string
			Doc         any
		}
		if err := json.Unmarshal(data, &want); err != nil {
			t.Fatal(err)
		}
		var title, lang, docJSON string
		if err := f.store.DB.QueryRow(`SELECT title, lang, doc_json FROM sheets WHERE id = ?`,
			r.SheetID).Scan(&title, &lang, &docJSON); err != nil {
			t.Fatal(err)
		}
		if title != want.Title || lang != want.Lang || !slices.Equal(r.Dropped, want.Dropped) {
			t.Errorf("%s: %q %s %v", r.Name, title, lang, r.Dropped)
		}
		if doc.StripBidi(docJSON) != docJSON || doc.StripBidi(title) != title {
			t.Errorf("%s: bidi controls", r.Name)
		}
		// The stored document differs from the expected document only in its ids.
		var stored any
		if err := json.Unmarshal([]byte(docJSON), &stored); err != nil {
			t.Fatal(err)
		}
		removeIDs(stored)
		if !reflect.DeepEqual(stored, want.Doc) {
			t.Errorf("%s: stored %s", r.Name, docJSON)
		}
	}
}

// removeIDs removes the ids, and the attribute maps that then have nothing.
func removeIDs(v any) {
	switch v := v.(type) {
	case []any:
		for _, c := range v {
			removeIDs(c)
		}
	case map[string]any:
		if attrs, ok := v["attrs"].(map[string]any); ok {
			delete(attrs, "id")
			if len(attrs) == 0 {
				delete(v, "attrs")
			}
		}
		for _, c := range v {
			removeIDs(c)
		}
	}
}
