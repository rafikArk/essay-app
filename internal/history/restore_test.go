package history_test

import (
	"fmt"
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

const (
	itemID     = "item00000001"
	sentenceID = "sent00000001"
)

// fullDoc holds each kind of data that the document of a version keeps (FR-013, FR-014):
// formatting, a link, a footnote, a foreign term, a paragraph link, the outline with
// a section color, sentence versions, and set-aside material.
func fullDoc(text string) string {
	return `{"type":"doc","attrs":{` +
		`"outline":[{"id":"` + itemID + `","text":"` + text + ` item","level":1,"color":"teal"}],` +
		`"versions":{"` + sentenceID + `":{"list":[null,[{"type":"text","text":"` + text + ` version"}]],"aliases":[]}},` +
		`"setAside":[{"id":"aside0000001","savedAt":1,"slice":{"content":[{"type":"text","text":"` + text + ` aside"}],"openStart":0,"openEnd":0},"origin":{}}]},` +
		`"content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"` + text + ` head"}]},` +
		`{"type":"paragraph","attrs":{"outlineItem":"` + itemID + `"},"content":[` +
		`{"type":"text","text":"` + text + ` bold","marks":[{"type":"bold"},{"type":"sentenceRef","attrs":{"id":"` + sentenceID + `"}}]},` +
		`{"type":"text","text":"link","marks":[{"type":"link","attrs":{"href":"https://example.com/"}}]},` +
		`{"type":"text","text":"term","marks":[{"type":"foreignTerm"}]},` +
		`{"type":"footnote","attrs":{"id":"foot00000001","text":"` + text + ` footnote"}}]}]}`
}

var texts = map[string]string{"en": "First", "ar": "أَوَّلُ"}

// fill gives the essay all data of FR-013 and FR-014.
func (f *fixture) fill(text, lang string) {
	f.t.Helper()
	f.write(fullDoc(text), 7)
	f.meta(library.MetaPatch{Title: ptr(text + " title"), Topic: ptr(text + " topic"), Lang: &lang, WordTarget: ptr(700)})
	f.note("essay", nil, paragraph(text+" essay note"))
	f.note("item", ptr(itemID), paragraph(text+" item note"))
	f.note("sentence", ptr(sentenceID), paragraph(text+" sentence note"))
}

// clearAll changes and removes all data of the essay.
func (f *fixture) clearAll(lang string) {
	f.t.Helper()
	for _, n := range f.noteList() {
		f.ok(f.notebook.Delete(n.ID))
	}
	f.write(paragraph("other words here"), 3)
	f.meta(library.MetaPatch{Title: ptr("other"), Topic: ptr(""), Lang: &lang, ClearWordTarget: true})
	f.note("essay", nil, paragraph("other note"))
}

// content is the data of an essay that a version holds. Note ids and revisions are not in it.
type content struct {
	title, topic, lang, docJSON string
	target                      int // 0 means no target
	words, chars                int
	plain, excerpt, fold, notes string
}

func (f *fixture) content() content {
	f.t.Helper()
	s := f.sheet()
	c := content{title: s.Title, topic: s.Topic, lang: s.Lang, docJSON: s.DocJSON, words: s.WordCount, chars: s.CharCount}
	if s.WordTarget != nil {
		c.target = *s.WordTarget
	}
	f.ok(f.st.DB.QueryRow(`SELECT plain_text, excerpt, name_fold FROM sheets WHERE id = ?`, f.id).
		Scan(&c.plain, &c.excerpt, &c.fold))
	var list strings.Builder
	for _, n := range f.noteList() {
		ref := ""
		if n.Target.Ref != nil {
			ref = *n.Target.Ref
		}
		fmt.Fprintln(&list, n.Target.Kind, ref, n.DocJSON, n.Excerpt, n.CreatedAt, n.UpdatedAt)
	}
	c.notes = list.String()
	return c
}

// dump gives all rows of a query as text.
func (f *fixture) dump(query string, args ...any) string {
	f.t.Helper()
	rows, err := f.st.DB.Query(query, args...)
	f.ok(err)
	defer rows.Close()
	columns, err := rows.Columns()
	f.ok(err)
	var out strings.Builder
	for rows.Next() {
		values := make([]any, len(columns))
		targets := make([]any, len(columns))
		for i := range values {
			targets[i] = &values[i]
		}
		f.ok(rows.Scan(targets...))
		fmt.Fprintln(&out, values...)
	}
	f.ok(rows.Err())
	return out.String()
}

// otherTables dumps each table that a restore must not write (FR-021, FR-024).
// With 006 merged, it includes guides and rebuilds.
func (f *fixture) otherTables() string {
	f.t.Helper()
	rows, err := f.st.DB.Query(`SELECT name FROM sqlite_master WHERE type = 'table'
		AND name NOT IN ('sheets', 'notes', 'essay_versions') AND name NOT LIKE 'search%'
		AND name NOT LIKE 'sqlite%' ORDER BY name`)
	f.ok(err)
	var names []string
	for rows.Next() {
		var name string
		f.ok(rows.Scan(&name))
		names = append(names, name)
	}
	f.ok(rows.Err())
	f.ok(rows.Close())
	var out strings.Builder
	for _, name := range names {
		out.WriteString(name + ": " + f.dump(`SELECT * FROM "`+name+`"`))
	}
	return out.String()
}

func (f *fixture) restore(id int64) history.RestoreResult {
	f.t.Helper()
	res, err := f.history.Restore(history.RestoreRequest{VersionID: id, BaseRevision: f.sheet().Revision})
	f.ok(err)
	return res
}

func TestRestore(t *testing.T) {
	for lang, other := range map[string]string{"en": "ar", "ar": "en"} {
		t.Run(lang, func(t *testing.T) {
			f := newFixture(t, lang)
			f.fill(texts[lang], lang)
			saved := f.content()
			v := f.save("a")
			f.clearAll(other)
			changed := f.content()

			group := library.NewGroups()
			library.AttachGroups(group, f.st)
			g, err := group.Create(nil, "group")
			f.ok(err)
			_, err = f.sheets.Move(f.id, &g.ID)
			f.ok(err)
			_, err = f.sheets.SetStarred(f.id, true)
			f.ok(err)
			before := f.sheet()
			keptColumns := `SELECT group_id, starred, trashed_at, created_at FROM sheets`
			kept := f.dump(keptColumns)
			oldVersion := f.dump(`SELECT * FROM essay_versions WHERE id = ?`, v.ID)
			others := f.otherTables()
			var maxNote int64
			f.ok(f.st.DB.QueryRow(`SELECT max(id) FROM notes`).Scan(&maxNote))

			var listened []int64
			library.OnSave(f.sheets, func(id int64) { listened = append(listened, id) })
			var events []any
			library.EmitSheets(f.sheets, func(event string, payload any) { events = append(events, event, payload) })

			res := f.restore(v.ID)

			if got := f.content(); got != saved {
				t.Errorf("after restore:\n%+v\nwant:\n%+v", got, saved)
			}
			if !reflect.DeepEqual(res.Sheet, f.sheet()) || res.Sheet.Revision != before.Revision+1 ||
				res.Sheet.UpdatedAt < before.UpdatedAt {
				t.Errorf("result sheet = %+v", res.Sheet)
			}
			if f.dump(keptColumns) != kept || f.otherTables() != others ||
				f.dump(`SELECT * FROM essay_versions WHERE id = ?`, v.ID) != oldVersion {
				t.Error("a restore changed data that it must keep")
			}
			for _, n := range f.noteList() {
				if n.ID <= maxNote || n.Revision != 0 {
					t.Errorf("note %d has revision %d", n.ID, n.Revision)
				}
			}
			if !reflect.DeepEqual(listened, []int64{f.id}) {
				t.Errorf("listeners = %v", listened)
			}
			wantEvents := []any{"library:changed", library.Change{Kind: "sheet", IDs: []int64{f.id}}}
			if !reflect.DeepEqual(events, wantEvents) {
				t.Errorf("events = %v", events)
			}

			list := f.list()
			if len(list) != 2 || !reflect.DeepEqual(list[0], res.Before) || res.Before.Origin != "before_restore" ||
				res.Before.Name != nil || res.Before.Lang != other || res.Before.WordCount != 3 {
				t.Fatalf("list = %+v, before = %+v", list, res.Before)
			}
			// A restore of the automatic version goes back (FR-019).
			f.restore(res.Before.ID)
			got := f.content()
			if got != changed {
				t.Errorf("after the second restore:\n%+v\nwant:\n%+v", got, changed)
			}
		})
	}
}

// A version of an earlier format has no data of the later features. The restore
// leaves that data empty, and the automatic version keeps it.
func TestRestoreLowerFormat(t *testing.T) {
	f := newFixture(t, "en")
	f.write(paragraph("old"), 1)
	v := f.save("old")
	f.exec(`UPDATE essay_versions SET format = 0 WHERE id = ?`, v.ID)
	f.fill("New", "en")
	now := f.content()

	res := f.restore(v.ID)

	got := f.content()
	if got.target != 0 || got.notes != "" || strings.Contains(got.docJSON, "outline") {
		t.Errorf("content = %+v", got)
	}
	before := f.get(res.Before.ID)
	if before.Format != 1 || before.DocJSON != now.docJSON || len(before.Notes) != 3 || *before.WordTarget != 700 {
		t.Errorf("before = %+v", before)
	}
}

func TestRestoreRejects(t *testing.T) {
	f := newFixture(t, "en")
	f.fill("One", "en")
	v := f.save("a")
	f.clearAll("en")
	now, rev := f.content(), f.sheet().Revision
	unchanged := func(t *testing.T) {
		t.Helper()
		if f.content() != now || f.sheet().Revision != rev || len(f.list()) != 1 {
			t.Fatal("a failed restore changed the essay")
		}
	}
	restore := func(id, base int64) error {
		_, err := f.history.Restore(history.RestoreRequest{VersionID: id, BaseRevision: base})
		return err
	}
	wantCode(t, restore(v.ID, rev-1), apperr.Conflict)
	wantCode(t, restore(999, rev), apperr.NotFound)
	unchanged(t)

	// A failed save of the automatic version restores nothing.
	f.exec(`CREATE TRIGGER no_save BEFORE INSERT ON essay_versions BEGIN SELECT RAISE(ABORT, 'no'); END`)
	wantCode(t, restore(v.ID, rev), apperr.Storage)
	unchanged(t)
	f.exec(`DROP TRIGGER no_save`)

	// A failed note insert keeps the old state and no new version.
	f.exec(`CREATE TRIGGER no_note BEFORE INSERT ON notes BEGIN SELECT RAISE(ABORT, 'no'); END`)
	wantCode(t, restore(v.ID, rev), apperr.Storage)
	unchanged(t)
	f.exec(`DROP TRIGGER no_note`)

	f.trash()
	wantCode(t, restore(v.ID, rev), apperr.ReadOnly)
	unchanged(t)
}

// The note service reads the restored notes as usual.
func TestRestoreNotesAreEditable(t *testing.T) {
	f := newFixture(t, "en")
	f.note("essay", nil, paragraph("kept"))
	v := f.save("a")
	f.restore(v.ID)
	n := f.noteList()[0]
	_, err := f.notebook.Save(notes.NoteSave{ID: n.ID, BaseRevision: 0, DocJSON: paragraph("edit")})
	f.ok(err)
}
