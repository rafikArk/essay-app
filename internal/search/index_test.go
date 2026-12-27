package search

import (
	"context"
	"database/sql"
	"fmt"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/store"
)

type fixture struct {
	t        testing.TB
	st       *store.Store
	sheets   *library.Sheets
	notebook *notes.Service
	history  *history.Service
}

func newFixture(t testing.TB) *fixture {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := &fixture{t: t, st: st, sheets: library.NewSheets(), notebook: notes.New(), history: history.New()}
	library.OnDuplicate(f.sheets, notes.CopyNotes)
	library.AttachSheets(f.sheets, st)
	notes.Attach(f.notebook, st)
	history.Attach(f.history, st, f.sheets)
	return f
}

func (f *fixture) ok(err error) {
	f.t.Helper()
	if err != nil {
		f.t.Fatal(err)
	}
}

// tick passes one millisecond, so that the next edit is later than the last index.
func tick() { time.Sleep(2 * time.Millisecond) }

// paragraphs makes a document with one paragraph for each text.
func paragraphs(texts ...string) string {
	blocks := make([]string, len(texts))
	for i, text := range texts {
		blocks[i] = fmt.Sprintf(`{"type":"paragraph","attrs":{"id":"%012d"},"content":[{"type":"text","text":%q}]}`, i+1, text)
	}
	return `{"type":"doc","content":[` + strings.Join(blocks, ",") + `]}`
}

func (f *fixture) create(title string, texts ...string) int64 {
	f.t.Helper()
	s, err := f.sheets.Create(nil, "en")
	f.ok(err)
	if title != "" {
		f.meta(s.ID, library.MetaPatch{Title: &title})
	}
	if len(texts) > 0 {
		f.write(s.ID, texts...)
	}
	return s.ID
}

func (f *fixture) write(id int64, texts ...string) {
	f.t.Helper()
	tick()
	s, err := f.sheets.Get(id)
	f.ok(err)
	_, err = f.sheets.SaveContent(library.SaveRequest{ID: id, BaseRevision: s.Revision, DocJSON: paragraphs(texts...)})
	f.ok(err)
}

func (f *fixture) meta(id int64, p library.MetaPatch) {
	f.t.Helper()
	tick()
	_, err := f.sheets.UpdateMeta(id, p)
	f.ok(err)
}

func (f *fixture) note(sheetID int64, text string) notes.Note {
	f.t.Helper()
	tick()
	n, err := f.notebook.Create(sheetID, notes.Target{Kind: "essay"})
	f.ok(err)
	f.editNote(&n, text)
	return n
}

func (f *fixture) editNote(n *notes.Note, text string) {
	f.t.Helper()
	tick()
	res, err := f.notebook.Save(notes.NoteSave{ID: n.ID, BaseRevision: n.Revision, DocJSON: paragraphs(text)})
	f.ok(err)
	n.Revision = res.Revision
}

// stale lists the sheets that need a new index.
func (f *fixture) stale() []int64 {
	f.t.Helper()
	var out []int64
	f.ok(f.st.Tx(context.Background(), func(tx *sql.Tx) (err error) {
		out, err = staleSheets(tx)
		return err
	}))
	slices.Sort(out)
	return out
}

func (f *fixture) refresh() {
	f.t.Helper()
	f.ok(reindexStale(f.st))
	if left := f.stale(); len(left) != 0 {
		f.t.Fatalf("stale after the index: %v", left)
	}
}

// rows gives the index of a sheet as "kind:text".
func (f *fixture) rows(sheetID int64) []string {
	f.t.Helper()
	rows, err := f.st.DB.Query(`SELECT kind, text, fold FROM search_rows WHERE sheet_id = ? ORDER BY pos`, sheetID)
	f.ok(err)
	defer rows.Close()
	out := []string{}
	for rows.Next() {
		var kind, text, fold string
		f.ok(rows.Scan(&kind, &text, &fold))
		out = append(out, kind+":"+text)
		if fold != strings.ToLower(fold) {
			f.t.Errorf("fold is not folded: %q", fold)
		}
	}
	f.ok(rows.Err())
	return out
}

// hits counts the rows that FTS5 finds.
func (f *fixture) hits(term string) (n int) {
	f.t.Helper()
	f.ok(f.st.DB.QueryRow(`SELECT count(*) FROM search_fts WHERE search_fts MATCH ?`, `"`+term+`"`).Scan(&n))
	return n
}

// changes checks that an edit makes the sheet stale, and that a new index shows the edit.
func (f *fixture) changes(sheetID int64, edit func(), want ...string) {
	f.t.Helper()
	tick()
	edit()
	if got := f.stale(); !slices.Equal(got, []int64{sheetID}) {
		f.t.Fatalf("stale: %v", got)
	}
	f.refresh()
	if got := f.rows(sheetID); !reflect.DeepEqual(got, want) && len(got)+len(want) > 0 {
		f.t.Fatalf("rows:\n got %q\nwant %q", got, want)
	}
}

func TestReindex(t *testing.T) {
	f := newFixture(t)
	id := f.create("The Title", "Body WORDS", "كَتَبَ")
	f.refresh()
	want := []string{"title:The Title", "block:Body WORDS", "block:كَتَبَ"}
	if got := f.rows(id); !reflect.DeepEqual(got, want) {
		t.Fatalf("rows: %q", got)
	}
	if f.hits("words") != 1 || f.hits("كتب") != 1 {
		t.Fatal("FTS5 does not find the folded text")
	}
	// A second index replaces the rows.
	f.ok(f.st.Tx(context.Background(), func(tx *sql.Tx) error { return Reindex(tx, id) }))
	if got := f.rows(id); !reflect.DeepEqual(got, want) || f.hits("words") != 1 {
		t.Fatalf("rows: %q", got)
	}
}

// A sheet that is gone has nothing to index.
func TestReindexNoSheet(t *testing.T) {
	f := newFixture(t)
	f.ok(f.st.Tx(context.Background(), func(tx *sql.Tx) error { return Reindex(tx, 99) }))
}

// Each edit path makes the sheet stale (research R18).
func TestStaleRules(t *testing.T) {
	f := newFixture(t)
	other := f.create("Other")
	id := f.create("", "one")

	// Rule 1: no index yet.
	if got := f.stale(); !slices.Equal(got, []int64{other, id}) {
		t.Fatalf("stale: %v", got)
	}
	f.refresh()

	f.changes(id, func() { f.write(id, "two") }, "block:two")
	title := "Name"
	f.changes(id, func() { f.meta(id, library.MetaPatch{Title: &title}) }, "title:Name", "block:two")

	var note notes.Note
	f.changes(id, func() { note = f.note(id, "a note") }, "title:Name", "block:two", "note:a note")
	// Rule 3: the note is newer than the sheet. After the index the sheet is not stale.
	f.changes(id, func() { f.editNote(&note, "new note") }, "title:Name", "block:two", "note:new note")
	// Rule 4: the note count.
	f.changes(id, func() { f.ok(f.notebook.Delete(note.ID)) }, "title:Name", "block:two")

	v, err := f.history.Save(history.SaveVersionRequest{SheetID: id, BaseRevision: f.revision(id), Origin: "writer"})
	f.ok(err)
	f.changes(id, func() { f.write(id, "three") }, "title:Name", "block:three")
	f.changes(id, func() {
		_, err := f.history.Restore(history.RestoreRequest{VersionID: v.ID, BaseRevision: f.revision(id)})
		f.ok(err)
	}, "title:Name", "block:two")
	// The saved versions are not in the index.
	if f.hits("three") != 0 {
		t.Fatal("a version is in the index")
	}

	// Rule 5: the index rule.
	_, err = f.st.DB.Exec(`UPDATE search_sheets SET rule = ? WHERE sheet_id = ?`, indexRule-1, id)
	f.ok(err)
	if got := f.stale(); !slices.Equal(got, []int64{id}) {
		t.Fatalf("stale: %v", got)
	}
}

func (f *fixture) revision(id int64) int64 {
	f.t.Helper()
	s, err := f.sheets.Get(id)
	f.ok(err)
	return s.Revision
}

func TestIndexDuplicateTrashAndDelete(t *testing.T) {
	f := newFixture(t)
	id := f.create("", "body")
	f.note(id, "kept note")
	f.refresh()

	tick()
	copied, err := f.sheets.Duplicate(id, "Copy")
	f.ok(err)
	if got := f.stale(); !slices.Equal(got, []int64{copied.ID}) {
		t.Fatalf("stale: %v", got)
	}
	f.refresh()
	want := []string{"title:Copy", "block:body", "note:kept note"}
	if got := f.rows(copied.ID); !reflect.DeepEqual(got, want) {
		t.Fatalf("rows: %q", got)
	}

	// The trash keeps the rows, so a restore needs no new index.
	_, err = f.sheets.Trash(copied.ID)
	f.ok(err)
	if len(f.rows(copied.ID)) != 3 {
		t.Fatal("the trash removed rows")
	}
	_, err = f.sheets.DeleteForever([]int64{copied.ID})
	f.ok(err)
	if len(f.rows(copied.ID)) != 0 || f.hits("body") != 1 {
		t.Fatal("the delete did not remove the rows")
	}
}
