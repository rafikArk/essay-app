package notes_test

import (
	"encoding/json"
	"errors"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/store"
)

const (
	itemID     = "item00000001"
	sentenceID = "sent00000001"
	aliasID    = "alias0000001"
	asideID    = "aside0000001"
	missingID  = "gone00000001"

	emptyNote = `{"type":"doc","content":[{"type":"paragraph"}]}`
)

type fixture struct {
	t      *testing.T
	st     *store.Store
	sheets *library.Sheets
	notes  *notes.Service
	sheet  int64
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := &fixture{t: t, st: st, sheets: library.NewSheets(), notes: notes.New()}
	library.AttachSheets(f.sheets, st)
	notes.Attach(f.notes, st)
	sheet, err := f.sheets.Create(nil, "en")
	if err != nil {
		t.Fatal(err)
	}
	f.sheet = sheet.ID
	return f
}

func target(kind, ref string) notes.Target {
	if ref == "" {
		return notes.Target{Kind: kind}
	}
	return notes.Target{Kind: kind, Ref: &ref}
}

var essay = target("essay", "")

func (f *fixture) create(t notes.Target) notes.Note {
	f.t.Helper()
	n, err := f.notes.Create(f.sheet, t)
	if err != nil {
		f.t.Fatal(err)
	}
	return n
}

func (f *fixture) list(sheet int64) []notes.Note {
	f.t.Helper()
	list, err := f.notes.List(sheet)
	if err != nil {
		f.t.Fatal(err)
	}
	return list
}

func (f *fixture) save(n notes.Note, doc string) notes.NoteSaveResult {
	f.t.Helper()
	r, err := f.notes.Save(notes.NoteSave{ID: n.ID, BaseRevision: n.Revision, DocJSON: doc})
	if err != nil {
		f.t.Fatal(err)
	}
	return r
}

// saveSheet stores a document in the sheet of the fixture.
func (f *fixture) saveSheet(doc string) {
	f.t.Helper()
	sheet, err := f.sheets.Get(f.sheet)
	if err != nil {
		f.t.Fatal(err)
	}
	_, err = f.sheets.SaveContent(library.SaveRequest{ID: f.sheet, BaseRevision: sheet.Revision, DocJSON: doc})
	if err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) trash() {
	f.t.Helper()
	if _, err := f.sheets.Trash(f.sheet); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) count() (n int) {
	f.t.Helper()
	if err := f.st.DB.QueryRow(`SELECT count(*) FROM notes`).Scan(&n); err != nil {
		f.t.Fatal(err)
	}
	return
}

func wantCode(t *testing.T, err error, code apperr.Code) {
	t.Helper()
	var e *apperr.Error
	if !errors.As(err, &e) || e.Code != code {
		t.Fatalf("error = %v, want code %s", err, code)
	}
}

func paragraph(text string) string {
	b, _ := json.Marshal(text)
	return `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":` + string(b) + `}]}]}`
}

// essayDoc holds one id of each place that a note can point to.
func essayDoc() string {
	marked := func(id string) string {
		return `{"type":"text","text":"S.","marks":[{"type":"sentenceRef","attrs":{"id":"` + id + `"}}]}`
	}
	return `{"type":"doc","attrs":{
		"outline":[{"id":"` + itemID + `","text":"One","level":1}],
		"versions":{"` + sentenceID + `":{"list":[null],"aliases":["` + aliasID + `"]}},
		"setAside":[{"id":"entry0000001","savedAt":1,"slice":{"content":[` + marked(asideID) + `],"openStart":0,"openEnd":0},"origin":{}}]},
		"content":[{"type":"paragraph","content":[` + marked(sentenceID) + `]}]}`
}

// presentTargets has one target for each place in essayDoc.
func presentTargets() []notes.Target {
	return []notes.Target{essay, target("item", itemID), target("sentence", sentenceID),
		target("sentence", aliasID), target("sentence", asideID)}
}

func targets(list []notes.Note) []string {
	var out []string
	for _, n := range list {
		s := n.Target.Kind
		if n.Target.Ref != nil {
			s += ":" + *n.Target.Ref
		}
		out = append(out, s)
	}
	return out
}

func wantTargets(t *testing.T, list []notes.Note, want ...string) {
	t.Helper()
	if got := targets(list); !slices.Equal(got, want) {
		t.Fatalf("targets = %v, want %v", got, want)
	}
}

func TestCreate(t *testing.T) {
	f := newFixture(t)
	n := f.create(target("sentence", sentenceID))
	if n.ID == 0 || n.SheetID != f.sheet || n.DocJSON != emptyNote || n.Excerpt != "" ||
		n.Revision != 0 || n.CreatedAt == 0 || n.UpdatedAt != n.CreatedAt {
		t.Fatalf("note = %+v", n)
	}
	// Go does not check that the ref exists.
	wantTargets(t, []notes.Note{n}, "sentence:"+sentenceID)

	_, err := f.notes.Create(999, essay)
	wantCode(t, err, apperr.NotFound)
}

func TestList(t *testing.T) {
	f := newFixture(t)
	if list := f.list(f.sheet); list == nil || len(list) != 0 {
		t.Fatalf("list = %#v, want an empty list", list)
	}
	first, second, third := f.create(essay), f.create(essay), f.create(essay)
	// The order is by created_at, not by id.
	for id, at := range map[int64]int{first.ID: 30, second.ID: 10, third.ID: 20} {
		if _, err := f.st.DB.Exec(`UPDATE notes SET created_at = ? WHERE id = ?`, at, id); err != nil {
			t.Fatal(err)
		}
	}
	var got []int64
	for _, n := range f.list(f.sheet) {
		got = append(got, n.ID)
	}
	if want := []int64{second.ID, third.ID, first.ID}; !slices.Equal(got, want) {
		t.Fatalf("ids = %v, want %v", got, want)
	}

	_, err := f.notes.List(999)
	wantCode(t, err, apperr.NotFound)
}

func TestSave(t *testing.T) {
	f := newFixture(t)
	n := f.create(essay)
	long := strings.Repeat("ب", 130)
	r := f.save(n, paragraph("\u202e"+long))
	if r.Revision != 1 || r.UpdatedAt < n.UpdatedAt {
		t.Fatalf("result = %+v", r)
	}
	got := f.list(f.sheet)[0]
	if got.Revision != 1 || got.DocJSON != paragraph(long) || got.UpdatedAt != r.UpdatedAt {
		t.Fatalf("note = %+v", got)
	}
	if got.Excerpt != strings.Repeat("ب", 120) {
		t.Fatalf("excerpt = %q", got.Excerpt)
	}
	var plain string
	if err := f.st.DB.QueryRow(`SELECT plain_text FROM notes WHERE id = ?`, n.ID).Scan(&plain); err != nil {
		t.Fatal(err)
	}
	if plain != long {
		t.Fatalf("plain_text = %q", plain)
	}

	// The revision of n is now stale.
	_, err := f.notes.Save(notes.NoteSave{ID: n.ID, BaseRevision: 0, DocJSON: paragraph("late")})
	wantCode(t, err, apperr.Conflict)
	_, err = f.notes.Save(notes.NoteSave{ID: n.ID, BaseRevision: 1, DocJSON: "{"})
	wantCode(t, err, apperr.InvalidInput)
	_, err = f.notes.Save(notes.NoteSave{ID: 999, DocJSON: emptyNote})
	wantCode(t, err, apperr.NotFound)
	if got := f.list(f.sheet)[0]; got.DocJSON != paragraph(long) || got.Revision != 1 {
		t.Fatalf("note after errors = %+v", got)
	}
}

func TestBadTarget(t *testing.T) {
	f := newFixture(t)
	n := f.create(essay)
	for name, bad := range map[string]notes.Target{
		"empty":             {},
		"unknown kind":      target("paragraph", itemID),
		"essay with a ref":  target("essay", itemID),
		"item with no ref":  target("item", ""),
		"short ref":         target("sentence", "abc"),
		"ref with capitals": target("item", "ITEM00000001"),
	} {
		t.Run(name, func(t *testing.T) {
			_, err := f.notes.Create(f.sheet, bad)
			wantCode(t, err, apperr.InvalidInput)
			_, err = f.notes.Retarget(n.ID, bad)
			wantCode(t, err, apperr.InvalidInput)
		})
	}
	if f.count() != 1 {
		t.Fatalf("notes = %d, want 1", f.count())
	}
}

func TestRetarget(t *testing.T) {
	f := newFixture(t)
	n := f.create(essay)
	f.save(n, paragraph("text"))
	got, err := f.notes.Retarget(n.ID, target("item", itemID))
	if err != nil {
		t.Fatal(err)
	}
	wantTargets(t, []notes.Note{got}, "item:"+itemID)
	if got.ID != n.ID || got.Revision != 1 || got.Excerpt != "text" {
		t.Fatalf("note = %+v", got)
	}
	back, err := f.notes.Retarget(n.ID, essay)
	if err != nil {
		t.Fatal(err)
	}
	wantTargets(t, []notes.Note{back}, "essay")

	_, err = f.notes.Retarget(999, essay)
	wantCode(t, err, apperr.NotFound)
}

func TestDelete(t *testing.T) {
	f := newFixture(t)
	n, keep := f.create(essay), f.create(essay)
	if err := f.notes.Delete(n.ID); err != nil {
		t.Fatal(err)
	}
	if list := f.list(f.sheet); len(list) != 1 || list[0].ID != keep.ID {
		t.Fatalf("list = %+v", list)
	}
	wantCode(t, f.notes.Delete(n.ID), apperr.NotFound)
}

func TestTrashIsReadOnly(t *testing.T) {
	f := newFixture(t)
	n := f.create(target("item", missingID))
	f.save(n, paragraph("text"))
	f.trash()

	_, err := f.notes.Create(f.sheet, essay)
	wantCode(t, err, apperr.ReadOnly)
	_, err = f.notes.Save(notes.NoteSave{ID: n.ID, BaseRevision: 1, DocJSON: emptyNote})
	wantCode(t, err, apperr.ReadOnly)
	_, err = f.notes.Retarget(n.ID, essay)
	wantCode(t, err, apperr.ReadOnly)
	wantCode(t, f.notes.Delete(n.ID), apperr.ReadOnly)

	// List works, and it moves no note.
	list := f.list(f.sheet)
	wantTargets(t, list, "item:"+missingID)
	if list[0].Excerpt != "text" {
		t.Fatalf("note = %+v", list[0])
	}
}

func TestListMovesMissingTargets(t *testing.T) {
	f := newFixture(t)
	f.saveSheet(essayDoc())
	var want []string
	for _, tg := range presentTargets() {
		want = append(want, targets([]notes.Note{f.create(tg)})...)
	}
	item := f.create(target("item", missingID))
	f.save(item, paragraph("kept"))
	f.create(target("sentence", missingID))
	want = append(want, "essay", "essay")

	wantTargets(t, f.list(f.sheet), want...)

	// The move is stored, and the note keeps its text and revision.
	var kind string
	var ref *string
	var revision int
	err := f.st.DB.QueryRow(`SELECT target_kind, target_ref, revision FROM notes WHERE id = ?`, item.ID).
		Scan(&kind, &ref, &revision)
	if err != nil {
		t.Fatal(err)
	}
	if kind != "essay" || ref != nil || revision != 1 {
		t.Fatalf("row = %s %v %d", kind, ref, revision)
	}
}

func TestDuplicate(t *testing.T) {
	t.Skip("TC006 adds the duplicate hook")
	f := newFixture(t)
	library.OnDuplicate(f.sheets, notes.CopyNotes)
	f.saveSheet(essayDoc())
	for _, tg := range presentTargets() {
		f.save(f.create(tg), paragraph("text"))
	}
	original := f.list(f.sheet)

	copied, err := f.sheets.Duplicate(f.sheet, "copy")
	if err != nil {
		t.Fatal(err)
	}
	list := f.list(copied.ID)
	wantTargets(t, list, targets(original)...)
	for i, n := range list {
		o := original[i]
		if n.ID == o.ID || n.SheetID != copied.ID || n.DocJSON != o.DocJSON || n.Excerpt != o.Excerpt ||
			n.CreatedAt != o.CreatedAt {
			t.Fatalf("copy = %+v, original = %+v", n, o)
		}
	}
}

func TestDeleteForeverDeletesNotes(t *testing.T) {
	f := newFixture(t)
	f.create(essay)
	other, err := f.sheets.Create(nil, "ar")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.notes.Create(other.ID, essay); err != nil {
		t.Fatal(err)
	}
	f.trash()
	if _, err := f.sheets.DeleteForever([]int64{f.sheet}); err != nil {
		t.Fatal(err)
	}
	if f.count() != 1 || len(f.list(other.ID)) != 1 {
		t.Fatalf("notes = %d, want 1", f.count())
	}
}
