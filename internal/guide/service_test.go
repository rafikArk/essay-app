package guide_test

import (
	"errors"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/guide"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

type fixture struct {
	t      *testing.T
	st     *store.Store
	sheets *library.Sheets
	guides *guide.Service
	sheet  int64
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := &fixture{t: t, st: st, sheets: library.NewSheets(), guides: guide.New()}
	library.AttachSheets(f.sheets, st)
	guide.Attach(f.guides, st)
	sheet, err := f.sheets.Create(nil, "en")
	if err != nil {
		t.Fatal(err)
	}
	f.sheet = sheet.ID
	return f
}

func (f *fixture) get(id int64) guide.State {
	f.t.Helper()
	state, err := f.guides.Get(id)
	if err != nil {
		f.t.Fatal(err)
	}
	return state
}

func (f *fixture) save(p guide.StatePatch) guide.State {
	f.t.Helper()
	state, err := f.guides.Save(f.sheet, p)
	if err != nil {
		f.t.Fatal(err)
	}
	return state
}

func (f *fixture) trash() {
	f.t.Helper()
	if _, err := f.sheets.Trash(f.sheet); err != nil {
		f.t.Fatal(err)
	}
}

func wantCode(t *testing.T, err error, code apperr.Code) {
	t.Helper()
	var e *apperr.Error
	if !errors.As(err, &e) || e.Code != code {
		t.Errorf("err = %v, want %s", err, code)
	}
}

func ptr[T any](v T) *T { return &v }

func sentenceTrial() *guide.Trial {
	return &guide.Trial{Kind: "sentence", Ref: "sent00000001", StartedAt: 1}
}

func paragraphTrial() *guide.Trial {
	return &guide.Trial{Kind: "paragraph", OriginalBlockID: "block0000001", TrialBlockID: "block0000002", StartedAt: 1}
}

func TestGetDefault(t *testing.T) {
	f := newFixture(t)
	want := guide.State{SheetID: f.sheet, CurrentStep: 1, StepStates: "nnnnnnnnn"}
	if got := f.get(f.sheet); !reflect.DeepEqual(got, want) {
		t.Errorf("Get = %+v, want %+v", got, want)
	}
	f.trash()
	if got := f.get(f.sheet); !reflect.DeepEqual(got, want) {
		t.Errorf("Get in the trash = %+v", got)
	}
	_, err := f.guides.Get(999)
	wantCode(t, err, apperr.NotFound)
}

func TestSave(t *testing.T) {
	f := newFixture(t)
	before := time.Now().UnixMilli()
	got := f.save(guide.StatePatch{Enabled: ptr(true)})
	if !got.Enabled || got.CurrentStep != 1 || got.StepStates != "nnnnnnnnn" || got.UpdatedAt < before {
		t.Errorf("first save = %+v", got)
	}
	got = f.save(guide.StatePatch{
		CurrentStep: ptr(9), StepStates: ptr("dsnnnnnnd"), FinishedAt: ptr(int64(5)),
		RebuildPhase: ptr("place"), Trial: paragraphTrial(),
	})
	if !got.Enabled || got.CurrentStep != 9 || got.StepStates != "dsnnnnnnd" || *got.FinishedAt != 5 ||
		*got.RebuildPhase != "place" || !reflect.DeepEqual(got.Trial, paragraphTrial()) {
		t.Errorf("save = %+v", got)
	}
	if read := f.get(f.sheet); !reflect.DeepEqual(read, got) {
		t.Errorf("Get = %+v, want %+v", read, got)
	}
	got = f.save(guide.StatePatch{ClearFinished: true, ClearRebuild: true, ClearTrial: true})
	if got.FinishedAt != nil || got.RebuildPhase != nil || got.Trial != nil || got.CurrentStep != 9 {
		t.Errorf("clear = %+v", got)
	}
	got = f.save(guide.StatePatch{Trial: sentenceTrial()})
	if !reflect.DeepEqual(got.Trial, sentenceTrial()) {
		t.Errorf("sentence trial = %+v", got.Trial)
	}
}

func TestSaveRejects(t *testing.T) {
	trial := func(change func(*guide.Trial), base *guide.Trial) guide.StatePatch {
		change(base)
		return guide.StatePatch{Trial: base}
	}
	for name, p := range map[string]guide.StatePatch{
		"step 0":               {CurrentStep: ptr(0)},
		"step 10":              {CurrentStep: ptr(10)},
		"short states":         {StepStates: ptr("nnnnnnnn")},
		"long states":          {StepStates: ptr("nnnnnnnnnn")},
		"bad state":            {StepStates: ptr("nnnnxnnnn")},
		"bad phase":            {RebuildPhase: ptr("done")},
		"set and clear date":   {FinishedAt: ptr(int64(1)), ClearFinished: true},
		"set and clear phase":  {RebuildPhase: ptr("place"), ClearRebuild: true},
		"set and clear trial":  {Trial: sentenceTrial(), ClearTrial: true},
		"restart and a field":  {Restart: true, Enabled: ptr(true)},
		"restart and a clear":  {Restart: true, ClearTrial: true},
		"trial kind":           trial(func(t *guide.Trial) { t.Kind = "word" }, sentenceTrial()),
		"trial ref":            trial(func(t *guide.Trial) { t.Ref = "short" }, sentenceTrial()),
		"trial start":          trial(func(t *guide.Trial) { t.StartedAt = 0 }, sentenceTrial()),
		"sentence with blocks": trial(func(t *guide.Trial) { t.TrialBlockID = "block0000002" }, sentenceTrial()),
		"paragraph original":   trial(func(t *guide.Trial) { t.OriginalBlockID = "" }, paragraphTrial()),
		"paragraph copy":       trial(func(t *guide.Trial) { t.TrialBlockID = "BLOCK0000002" }, paragraphTrial()),
		"paragraph with a ref": trial(func(t *guide.Trial) { t.Ref = "sent00000001" }, paragraphTrial()),
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t)
			_, err := f.guides.Save(f.sheet, p)
			wantCode(t, err, apperr.InvalidInput)
			if got := f.get(f.sheet); got.UpdatedAt != 0 {
				t.Errorf("a rejected patch made a row: %+v", got)
			}
		})
	}
	f := newFixture(t)
	_, err := f.guides.Save(999, guide.StatePatch{Enabled: ptr(true)})
	wantCode(t, err, apperr.NotFound)
}

func TestStep7DoneAt(t *testing.T) {
	f := newFixture(t)
	if got := f.save(guide.StatePatch{StepStates: ptr("ddddddsnn")}); got.Step7DoneAt != nil {
		t.Errorf("step 7 skipped: %v", *got.Step7DoneAt)
	}
	before := time.Now().UnixMilli()
	got := f.save(guide.StatePatch{StepStates: ptr("nnnnnndnn")})
	if got.Step7DoneAt == nil || *got.Step7DoneAt < before {
		t.Fatalf("step 7 done: %v", got.Step7DoneAt)
	}
	// A save with no change of character 7 keeps the time.
	if _, err := f.st.DB.Exec(`UPDATE guides SET step7_done_at = 5`); err != nil {
		t.Fatal(err)
	}
	for _, states := range []string{"dnnnnndnn", "dnnnnnnnn"} {
		if got := f.save(guide.StatePatch{StepStates: &states}); *got.Step7DoneAt != 5 {
			t.Errorf("%s: step7DoneAt = %d", states, *got.Step7DoneAt)
		}
	}
	if got := f.save(guide.StatePatch{StepStates: ptr("nnnnnndnn")}); *got.Step7DoneAt <= 5 {
		t.Errorf("a new change to d: %d", *got.Step7DoneAt)
	}
}

func TestRestart(t *testing.T) {
	f := newFixture(t)
	if _, err := f.guides.SaveReadingList(f.sheet, "One book"); err != nil {
		t.Fatal(err)
	}
	f.save(guide.StatePatch{
		Enabled: ptr(true), CurrentStep: ptr(8), StepStates: ptr("dddddddnn"),
		FinishedAt: ptr(int64(5)), RebuildPhase: ptr("outline"), Trial: sentenceTrial(),
	})
	got := f.save(guide.StatePatch{Restart: true})
	if got.CurrentStep != 1 || got.StepStates != "nnnnnnnnn" || got.FinishedAt != nil ||
		got.RebuildPhase != nil || got.Trial != nil {
		t.Errorf("restart = %+v", got)
	}
	if !got.Enabled || got.ReadingList != "One book" {
		t.Errorf("restart must keep these: %+v", got)
	}
}

func TestSaveReadingList(t *testing.T) {
	f := newFixture(t)
	before := time.Now().UnixMilli()
	at, err := f.guides.SaveReadingList(f.sheet, "A \u2067book\u2069\r\nB\nC\u200f")
	if err != nil {
		t.Fatal(err)
	}
	got := f.get(f.sheet)
	if got.ReadingList != "A book\nB\nC" || got.UpdatedAt != at || at < before || got.Enabled {
		t.Errorf("state = %+v, at = %d", got, at)
	}
	// The limit counts characters, not bytes.
	if _, err := f.guides.SaveReadingList(f.sheet, strings.Repeat("ب", 50_001)); err != nil {
		t.Fatal(err)
	}
	if got := f.get(f.sheet).ReadingList; got != strings.Repeat("ب", 50_000) {
		t.Errorf("length = %d bytes", len(got))
	}
	_, err = f.guides.SaveReadingList(999, "x")
	wantCode(t, err, apperr.NotFound)
}

func TestTrashIsReadOnly(t *testing.T) {
	f := newFixture(t)
	f.save(guide.StatePatch{Enabled: ptr(true)})
	f.trash()
	_, err := f.guides.Save(f.sheet, guide.StatePatch{Enabled: ptr(false)})
	wantCode(t, err, apperr.ReadOnly)
	_, err = f.guides.SaveReadingList(f.sheet, "x")
	wantCode(t, err, apperr.ReadOnly)
	if got := f.get(f.sheet); !got.Enabled || got.ReadingList != "" {
		t.Errorf("state = %+v", got)
	}
}

// A later edit keeps the finished mark (FR-033).
func TestFinishedMarkStaysAfterEdit(t *testing.T) {
	f := newFixture(t)
	f.save(guide.StatePatch{FinishedAt: ptr(int64(5))})
	if _, err := f.sheets.SaveContent(library.SaveRequest{
		ID:      f.sheet,
		DocJSON: `{"type":"doc","content":[]}`,
	}); err != nil {
		t.Fatal(err)
	}
	if got := f.get(f.sheet); got.FinishedAt == nil || *got.FinishedAt != 5 {
		t.Errorf("FinishedAt = %v, want 5", got.FinishedAt)
	}
}
