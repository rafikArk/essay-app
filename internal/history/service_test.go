package history_test

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/store"
)

// services holds the services of one library.
type services struct {
	sheets   *library.Sheets
	notebook *notes.Service
	history  *history.Service
}

// open attaches the services to the store, as main.go does.
func open(st *store.Store) services {
	s := services{library.NewSheets(), notes.New(), history.New()}
	library.OnDuplicate(s.sheets, notes.CopyNotes)
	library.AttachSheets(s.sheets, st)
	notes.Attach(s.notebook, st)
	history.Attach(s.history, st, s.sheets)
	return s
}

type fixture struct {
	services
	t  testing.TB
	st *store.Store
	id int64 // the sheet of the test
}

func newFixture(t testing.TB, lang string) *fixture {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := &fixture{services: open(st), t: t, st: st}
	sheet, err := f.sheets.Create(nil, lang)
	if err != nil {
		t.Fatal(err)
	}
	f.id = sheet.ID
	return f
}

func (f *fixture) ok(err error) {
	f.t.Helper()
	if err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) sheet() library.Sheet {
	f.t.Helper()
	s, err := f.sheets.Get(f.id)
	f.ok(err)
	return s
}

func (f *fixture) write(docJSON string, words int) {
	f.t.Helper()
	_, err := f.sheets.SaveContent(library.SaveRequest{
		ID: f.id, BaseRevision: f.sheet().Revision, DocJSON: docJSON, WordCount: words, CharCount: words * 5,
	})
	f.ok(err)
}

func (f *fixture) meta(p library.MetaPatch) {
	f.t.Helper()
	_, err := f.sheets.UpdateMeta(f.id, p)
	f.ok(err)
}

func (f *fixture) note(kind string, ref *string, docJSON string) notes.Note {
	f.t.Helper()
	n, err := f.notebook.Create(f.id, notes.Target{Kind: kind, Ref: ref})
	f.ok(err)
	res, err := f.notebook.Save(notes.NoteSave{ID: n.ID, DocJSON: docJSON})
	f.ok(err)
	n.DocJSON, n.Revision, n.UpdatedAt = docJSON, res.Revision, res.UpdatedAt
	return n
}

func (f *fixture) noteList() []notes.Note {
	f.t.Helper()
	list, err := f.notebook.List(f.id)
	f.ok(err)
	return list
}

func (f *fixture) save(name string) history.VersionSummary {
	f.t.Helper()
	v, err := f.history.Save(history.SaveVersionRequest{
		SheetID: f.id, BaseRevision: f.sheet().Revision, Name: name, Origin: "writer",
	})
	f.ok(err)
	return v
}

func (f *fixture) list() []history.VersionSummary {
	f.t.Helper()
	list, err := f.history.List(f.id)
	f.ok(err)
	return list
}

func (f *fixture) get(id int64) history.EssayVersion {
	f.t.Helper()
	v, err := f.history.Get(id)
	f.ok(err)
	return v
}

func (f *fixture) exec(query string, args ...any) {
	f.t.Helper()
	_, err := f.st.DB.Exec(query, args...)
	f.ok(err)
}

func (f *fixture) trash() {
	f.t.Helper()
	_, err := f.sheets.Trash(f.id)
	f.ok(err)
}

func wantCode(t testing.TB, err error, code apperr.Code) {
	t.Helper()
	var e *apperr.Error
	if !errors.As(err, &e) || e.Code != code {
		t.Fatalf("error = %v, want code %s", err, code)
	}
}

func ptr[T any](v T) *T { return &v }

func paragraph(text string) string {
	quoted, _ := json.Marshal(text)
	return `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":` + string(quoted) + `}]}]}`
}

func TestSave(t *testing.T) {
	f := newFixture(t, "ar")
	f.write(paragraph("النص الأول"), 2)
	f.meta(library.MetaPatch{Title: ptr("العنوان"), Topic: ptr("الموضوع"), WordTarget: ptr(500)})
	f.note("essay", nil, paragraph("ملاحظة"))

	got := f.save("First draft")
	sheet := f.sheet()
	want := history.VersionSummary{
		ID: got.ID, SheetID: f.id, CreatedAt: got.CreatedAt, Name: ptr("First draft"),
		Origin: "writer", WordCount: 2, Lang: "ar",
	}
	if !reflect.DeepEqual(got, want) || got.ID == 0 || got.CreatedAt == 0 {
		t.Fatalf("summary = %+v", got)
	}
	v := f.get(got.ID)
	if !reflect.DeepEqual(v.VersionSummary, want) {
		t.Errorf("summary of Get = %+v", v.VersionSummary)
	}
	if v.Format != 1 || v.Title != "العنوان" || v.Topic != "الموضوع" || v.DocJSON != sheet.DocJSON ||
		v.WordTarget == nil || *v.WordTarget != 500 || v.CharCount != 10 {
		t.Errorf("version = %+v", v)
	}
	n := f.noteList()[0]
	wantNotes := []history.VersionNote{{
		TargetKind: "essay", DocJSON: n.DocJSON, CreatedAt: n.CreatedAt, UpdatedAt: n.UpdatedAt,
	}}
	if !reflect.DeepEqual(v.Notes, wantNotes) {
		t.Errorf("notes = %+v, want %+v", v.Notes, wantNotes)
	}
	// A save of a version does not change the essay.
	if after := f.sheet(); !reflect.DeepEqual(after, sheet) {
		t.Errorf("sheet changed: %+v", after)
	}
}

func TestSaveEmptyEssay(t *testing.T) {
	f := newFixture(t, "en")
	v := f.get(f.save("").ID)
	if v.Name != nil || v.WordTarget != nil || v.Notes == nil || len(v.Notes) != 0 {
		t.Fatalf("version = %+v", v)
	}
}

func TestNameCleaning(t *testing.T) {
	long := strings.Repeat("ع", 200)
	cases := []struct {
		in   string
		want *string
	}{
		{"", nil},
		{"   ", nil},
		{"\u200f\u202a", nil},
		{"  Draft \u2066one\u2069  ", ptr("Draft one")},
		{"one\r\ntwo\nthree\u2028four", ptr("one two three four")},
		{long, ptr(long)},
		{" \u200f" + long + " ", ptr(long)},
	}
	f := newFixture(t, "en")
	for _, c := range cases {
		if got := f.save(c.in).Name; !reflect.DeepEqual(got, c.want) {
			t.Errorf("name of %q = %v", c.in, got)
		}
		renamed, err := f.history.Rename(f.save("x").ID, c.in)
		f.ok(err)
		if !reflect.DeepEqual(renamed.Name, c.want) {
			t.Errorf("rename to %q = %v", c.in, renamed.Name)
		}
	}
}

func TestSaveRejects(t *testing.T) {
	f := newFixture(t, "en")
	f.write(paragraph("text"), 1)
	rev := f.sheet().Revision
	req := func(change func(r *history.SaveVersionRequest)) history.SaveVersionRequest {
		r := history.SaveVersionRequest{SheetID: f.id, BaseRevision: rev, Origin: "writer"}
		change(&r)
		return r
	}
	cases := []struct {
		name   string
		change func(r *history.SaveVersionRequest)
		code   apperr.Code
	}{
		{"before_restore", func(r *history.SaveVersionRequest) { r.Origin = "before_restore" }, apperr.InvalidInput},
		{"unknown origin", func(r *history.SaveVersionRequest) { r.Origin = "timer" }, apperr.InvalidInput},
		{"empty origin", func(r *history.SaveVersionRequest) { r.Origin = "" }, apperr.InvalidInput},
		{"long name", func(r *history.SaveVersionRequest) { r.Name = strings.Repeat("a", 201) }, apperr.InvalidInput},
		{"stale revision", func(r *history.SaveVersionRequest) { r.BaseRevision = rev - 1 }, apperr.Conflict},
		{"unknown sheet", func(r *history.SaveVersionRequest) { r.SheetID = 999 }, apperr.NotFound},
	}
	for _, c := range cases {
		_, err := f.history.Save(req(c.change))
		if t.Run(c.name, func(t *testing.T) { wantCode(t, err, c.code) }); len(f.list()) != 0 {
			t.Fatalf("%s: a version was saved", c.name)
		}
	}
	v, err := f.history.Save(req(func(r *history.SaveVersionRequest) { r.Origin = "before_replace_all" }))
	f.ok(err)
	if v.Origin != "before_replace_all" {
		t.Errorf("origin = %q", v.Origin)
	}
}

func TestStorageFull(t *testing.T) {
	f := newFixture(t, "en")
	f.write(paragraph(strings.Repeat("word ", 40000)), 40000)
	var pages int
	f.ok(f.st.DB.QueryRow(`PRAGMA page_count`).Scan(&pages))
	f.exec(fmt.Sprintf(`PRAGMA max_page_count = %d`, pages))
	_, err := f.history.Save(history.SaveVersionRequest{
		SheetID: f.id, BaseRevision: f.sheet().Revision, Origin: "writer",
	})
	wantCode(t, err, apperr.StorageFull)
	if len(f.list()) != 0 {
		t.Fatal("a version was saved")
	}
}

func TestList(t *testing.T) {
	f := newFixture(t, "en")
	if list := f.list(); list == nil || len(list) != 0 {
		t.Fatalf("list = %#v", list)
	}
	a, b, c := f.save("a"), f.save("b"), f.save("c")
	// The time sets the order. Equal times keep the order of the saves.
	f.exec(`UPDATE essay_versions SET created_at = 10 WHERE id IN (?, ?)`, b.ID, c.ID)
	f.exec(`UPDATE essay_versions SET created_at = 20 WHERE id = ?`, a.ID)
	// List reads no document, so a bad one does not stop it.
	f.exec(`UPDATE essay_versions SET doc_json = 'x', notes_json = 'x'`)
	var names []string
	for _, v := range f.list() {
		names = append(names, *v.Name)
	}
	if got := strings.Join(names, ""); got != "acb" {
		t.Errorf("order = %s", got)
	}
	_, err := f.history.List(999)
	wantCode(t, err, apperr.NotFound)
}

func TestRenameAndDelete(t *testing.T) {
	f := newFixture(t, "en")
	f.write(paragraph("one"), 1)
	f.note("essay", nil, paragraph("note"))
	saved := f.save("a")
	other := f.save("other")
	before := f.get(saved.ID)

	// A version never changes, except its name.
	f.write(paragraph("two words"), 2)
	f.meta(library.MetaPatch{Title: ptr("new"), Lang: ptr("ar"), WordTarget: ptr(9)})
	f.ok(f.notebook.Delete(f.noteList()[0].ID))
	if got := f.get(saved.ID); !reflect.DeepEqual(got, before) {
		t.Fatalf("version changed: %+v", got)
	}
	renamed, err := f.history.Rename(saved.ID, "b")
	f.ok(err)
	before.Name = ptr("b")
	if !reflect.DeepEqual(renamed, before.VersionSummary) || !reflect.DeepEqual(f.get(saved.ID), before) {
		t.Errorf("after rename: %+v", f.get(saved.ID))
	}
	_, err = f.history.Rename(saved.ID, strings.Repeat("a", 201))
	wantCode(t, err, apperr.InvalidInput)

	f.ok(f.history.Delete(saved.ID))
	if list := f.list(); len(list) != 1 || list[0].ID != other.ID {
		t.Errorf("list = %+v", list)
	}
	_, err = f.history.Get(saved.ID)
	wantCode(t, err, apperr.NotFound)
	_, err = f.history.Rename(saved.ID, "c")
	wantCode(t, err, apperr.NotFound)
	wantCode(t, f.history.Delete(saved.ID), apperr.NotFound)
}

func TestTrash(t *testing.T) {
	f := newFixture(t, "en")
	f.write(paragraph("one"), 1)
	v := f.save("a")
	f.trash()

	if len(f.list()) != 1 || f.get(v.ID).Title != "" {
		t.Fatal("no view of a trashed essay")
	}
	_, err := f.history.Save(history.SaveVersionRequest{
		SheetID: f.id, BaseRevision: f.sheet().Revision, Origin: "writer",
	})
	wantCode(t, err, apperr.ReadOnly)
	_, err = f.history.Rename(v.ID, "b")
	wantCode(t, err, apperr.ReadOnly)
	wantCode(t, f.history.Delete(v.ID), apperr.ReadOnly)

	_, err = f.sheets.Restore(f.id)
	f.ok(err)
	if list := f.list(); len(list) != 1 || *list[0].Name != "a" {
		t.Errorf("list = %+v", list)
	}
	f.trash()
	_, err = f.sheets.DeleteForever([]int64{f.id})
	f.ok(err)
	var n int
	if err := f.st.DB.QueryRow(`SELECT count(*) FROM essay_versions`).Scan(&n); err != nil && !errors.Is(err, sql.ErrNoRows) {
		t.Fatal(err)
	}
	if n != 0 {
		t.Errorf("%d versions after a permanent delete", n)
	}
}

func TestDuplicateHasNoHistory(t *testing.T) {
	f := newFixture(t, "en")
	f.save("a")
	dup, err := f.sheets.Duplicate(f.id, "copy")
	f.ok(err)
	list, err := f.history.List(dup.ID)
	f.ok(err)
	if len(list) != 0 || len(f.list()) != 1 {
		t.Errorf("copy = %+v", list)
	}
}
