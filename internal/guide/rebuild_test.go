package guide_test

import (
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/guide"
	"essayapp/internal/library"
)

const essayDoc = `{"type":"doc","attrs":{"outline":[{"id":"item00000001","text":"One","level":1}]},` +
	`"content":[{"type":"paragraph","attrs":{"id":"block0000001"},"content":[{"type":"text","text":"Two words."}]}]}`

// write fills the sheet of the fixture and gives the stored sheet.
func (f *fixture) write() library.Sheet {
	f.t.Helper()
	old, err := f.sheets.Get(f.sheet)
	if err != nil {
		f.t.Fatal(err)
	}
	if _, err := f.sheets.SaveContent(library.SaveRequest{
		ID: f.sheet, BaseRevision: old.Revision, DocJSON: essayDoc, WordCount: 2, CharCount: 10,
	}); err != nil {
		f.t.Fatal(err)
	}
	if _, err := f.sheets.UpdateMeta(f.sheet, library.MetaPatch{Title: ptr("Title"), Topic: ptr("Topic")}); err != nil {
		f.t.Fatal(err)
	}
	sheet, err := f.sheets.Get(f.sheet)
	if err != nil {
		f.t.Fatal(err)
	}
	return sheet
}

func (f *fixture) start() guide.Rebuild {
	f.t.Helper()
	r, err := f.guides.StartRebuild(f.sheet)
	if err != nil {
		f.t.Fatal(err)
	}
	return r
}

func (f *fixture) list(id int64) []guide.RebuildSummary {
	f.t.Helper()
	list, err := f.guides.ListRebuilds(id)
	if err != nil {
		f.t.Fatal(err)
	}
	return list
}

func (f *fixture) rebuild(id int64) guide.Rebuild {
	f.t.Helper()
	r, err := f.guides.GetRebuild(id)
	if err != nil {
		f.t.Fatal(err)
	}
	return r
}

func TestStartRebuild(t *testing.T) {
	f := newFixture(t)
	sheet := f.write()
	if list := f.list(f.sheet); list == nil || len(list) != 0 {
		t.Errorf("the list with no copy = %#v, want an empty list", list)
	}
	got := f.start()
	want := guide.Rebuild{
		RebuildSummary: guide.RebuildSummary{ID: got.ID, SheetID: f.sheet, CreatedAt: got.CreatedAt, WordCount: 2},
		Title:          "Title", Topic: "Topic", Lang: "en", DocJSON: sheet.DocJSON,
	}
	if got != want || got.ID == 0 || got.CreatedAt == 0 {
		t.Errorf("StartRebuild = %+v, want %+v", got, want)
	}
	state := f.get(f.sheet)
	if state.RebuildPhase == nil || *state.RebuildPhase != "outline" || state.Enabled {
		t.Errorf("state = %+v", state)
	}
	// A later change of the essay does not change the copy.
	if _, err := f.sheets.UpdateMeta(f.sheet, library.MetaPatch{Title: ptr("New")}); err != nil {
		t.Fatal(err)
	}
	if read := f.rebuild(got.ID); read != want {
		t.Errorf("GetRebuild = %+v", read)
	}
}

func TestListRebuildsNewestFirst(t *testing.T) {
	f := newFixture(t)
	f.write()
	first, second := f.start(), f.start()
	want := []guide.RebuildSummary{second.RebuildSummary, first.RebuildSummary}
	if got := f.list(f.sheet); !reflect.DeepEqual(got, want) {
		t.Errorf("list = %+v, want %+v", got, want)
	}
	// The date gives the order, not the id.
	if _, err := f.st.DB.Exec(`UPDATE rebuilds SET created_at = ? WHERE id = ?`, second.CreatedAt+1000, first.ID); err != nil {
		t.Fatal(err)
	}
	if got := f.list(f.sheet); got[0].ID != first.ID {
		t.Errorf("list = %+v", got)
	}
}

func TestRebuildErrors(t *testing.T) {
	f := newFixture(t)
	_, err := f.guides.GetRebuild(999)
	wantCode(t, err, apperr.NotFound)
	_, err = f.guides.StartRebuild(999)
	wantCode(t, err, apperr.NotFound)
	_, err = f.guides.ListRebuilds(999)
	wantCode(t, err, apperr.NotFound)

	f.write()
	r := f.start()
	f.trash()
	_, err = f.guides.StartRebuild(f.sheet)
	wantCode(t, err, apperr.ReadOnly)
	if list := f.list(f.sheet); len(list) != 1 {
		t.Errorf("list in the trash = %+v", list)
	}
	f.rebuild(r.ID)
}

func TestDuplicate(t *testing.T) {
	for name, trial := range map[string]*guide.Trial{
		"sentence": sentenceTrial(), "paragraph": paragraphTrial(), "no": nil,
	} {
		t.Run(name+" trial", func(t *testing.T) {
			f := newFixture(t)
			library.OnDuplicate(f.sheets, guide.CopyGuide)
			f.write()
			if _, err := f.guides.SaveReadingList(f.sheet, "One book"); err != nil {
				t.Fatal(err)
			}
			first, second := f.start(), f.start()
			f.save(guide.StatePatch{
				Enabled: ptr(true), CurrentStep: ptr(8), StepStates: ptr("dddddddnn"),
				FinishedAt: ptr(int64(5)), Trial: trial,
			})
			copied, err := f.sheets.Duplicate(f.sheet, "Copy")
			if err != nil {
				t.Fatal(err)
			}

			want := f.get(f.sheet)
			want.SheetID = copied.ID
			if name == "paragraph" {
				want.Trial = nil
			}
			if got := f.get(copied.ID); !reflect.DeepEqual(got, want) {
				t.Errorf("state = %+v, want %+v", got, want)
			}

			list := f.list(copied.ID)
			if len(list) != 2 {
				t.Fatalf("list = %+v", list)
			}
			for i, original := range []guide.Rebuild{second, first} {
				got := f.rebuild(list[i].ID)
				if got.ID == original.ID {
					t.Error("the copy must have its own rows")
				}
				original.ID, original.SheetID = got.ID, copied.ID
				if got != original {
					t.Errorf("copy = %+v, want %+v", got, original)
				}
			}
		})
	}
}

// The sentence trial and the step links of the copy must point into the text of the copy.
func TestDuplicateKeepsMarks(t *testing.T) {
	f := newFixture(t)
	library.OnDuplicate(f.sheets, guide.CopyGuide)
	const marked = `{"type":"doc","attrs":{"outline":[{"id":"item00000001","text":"One","level":1}]},` +
		`"content":[{"type":"paragraph","attrs":{"id":"block0000001","outlineItem":"item00000001"},` +
		`"content":[{"type":"text","marks":[{"type":"sentenceRef","attrs":{"id":"sent00000001"}}],` +
		`"text":"Two words."}]}]}`
	if _, err := f.sheets.SaveContent(library.SaveRequest{
		ID: f.sheet, BaseRevision: 0, DocJSON: marked, WordCount: 2, CharCount: 10,
	}); err != nil {
		t.Fatal(err)
	}
	f.save(guide.StatePatch{CurrentStep: ptr(7), StepStates: ptr("dsddddnnn"), Trial: sentenceTrial()})
	original := f.get(f.sheet)

	copied, err := f.sheets.Duplicate(f.sheet, "Copy")
	if err != nil {
		t.Fatal(err)
	}
	for _, kept := range []string{sentenceTrial().Ref, "item00000001", "Two words."} {
		if !strings.Contains(copied.DocJSON, kept) {
			t.Errorf("the copy lost %q: %s", kept, copied.DocJSON)
		}
	}
	// A later change of the copy does not change the original.
	if _, err := f.guides.Save(copied.ID, guide.StatePatch{CurrentStep: ptr(2), ClearTrial: true}); err != nil {
		t.Fatal(err)
	}
	if got := f.get(f.sheet); !reflect.DeepEqual(got, original) {
		t.Errorf("original = %+v, want %+v", got, original)
	}
}

func TestDuplicateWithoutGuide(t *testing.T) {
	f := newFixture(t)
	library.OnDuplicate(f.sheets, guide.CopyGuide)
	copied, err := f.sheets.Duplicate(f.sheet, "Copy")
	if err != nil {
		t.Fatal(err)
	}
	if got := f.get(copied.ID); got.UpdatedAt != 0 {
		t.Errorf("state = %+v, want the default", got)
	}
}

func TestDeleteForeverRemovesTheGuide(t *testing.T) {
	f := newFixture(t)
	f.write()
	f.start()
	f.trash()
	if _, err := f.sheets.DeleteForever([]int64{f.sheet}); err != nil {
		t.Fatal(err)
	}
	var rows int
	if err := f.st.DB.QueryRow(`SELECT (SELECT count(*) FROM guides) + (SELECT count(*) FROM rebuilds)`).Scan(&rows); err != nil || rows != 0 {
		t.Errorf("rows = %d, %v", rows, err)
	}
}
