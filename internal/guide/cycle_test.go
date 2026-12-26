package guide_test

import (
	"path/filepath"
	"reflect"
	"testing"

	"essayapp/internal/guide"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

// open attaches new services to the library at path, as a new start of the app does.
func (f *fixture) open(path string) {
	f.t.Helper()
	st, err := store.Open(path)
	if err != nil {
		f.t.Fatal(err)
	}
	f.st, f.sheets, f.guides = st, library.NewSheets(), guide.New()
	library.AttachSheets(f.sheets, st)
	guide.Attach(f.guides, st)
}

// The writer skips, goes back, repeats a step, and turns the guide off and on. Each cycle
// closes the library and opens it again. No state and no text is lost (006 SC-005).
func TestCloseAndReopenCycles(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	f := &fixture{t: t}
	f.open(path)
	t.Cleanup(func() { f.st.Close() })
	sheet, err := f.sheets.Create(nil, "en")
	if err != nil {
		t.Fatal(err)
	}
	f.sheet = sheet.ID
	essay := f.write()
	const reading = "A book\nكتاب"
	if _, err := f.guides.SaveReadingList(f.sheet, reading); err != nil {
		t.Fatal(err)
	}
	copied := f.start()
	want := f.save(guide.StatePatch{Enabled: ptr(true), ClearRebuild: true})

	// set changes the state of one step, as the window does (frontend transitions.ts).
	set := func(n int, value byte) *string {
		states := []byte(want.StepStates)
		states[n-1] = value
		return ptr(string(states))
	}
	apply := func(p guide.StatePatch) {
		t.Helper()
		if p.Enabled != nil {
			want.Enabled = *p.Enabled
		}
		if p.CurrentStep != nil {
			want.CurrentStep = *p.CurrentStep
		}
		if p.StepStates != nil {
			want.StepStates = *p.StepStates
		}
		got := f.save(p)
		// The service sets these two times. Step 7 gets its time when it becomes done.
		want.UpdatedAt, want.Step7DoneAt = got.UpdatedAt, got.Step7DoneAt
		if !reflect.DeepEqual(got, want) {
			t.Fatalf("saved state = %+v, want %+v", got, want)
		}
	}

	for cycle := range 20 {
		n := cycle%9 + 1
		next := min(n+1, 9)
		apply(guide.StatePatch{CurrentStep: ptr(n)})
		apply(guide.StatePatch{StepStates: set(n, 's'), CurrentStep: ptr(next)}) // skip
		apply(guide.StatePatch{CurrentStep: ptr(max(next-1, 1))})                // back
		apply(guide.StatePatch{StepStates: set(n, 'd'), CurrentStep: ptr(next)}) // do the step
		apply(guide.StatePatch{CurrentStep: ptr(n)})                             // repeat it
		apply(guide.StatePatch{StepStates: set(n, 'n')})
		apply(guide.StatePatch{StepStates: set(n, "ds"[cycle%2]), CurrentStep: ptr(next)})
		apply(guide.StatePatch{Enabled: ptr(false)})
		if cycle%2 == 0 {
			apply(guide.StatePatch{Enabled: ptr(true)})
		}

		if err := f.st.Close(); err != nil {
			t.Fatal(err)
		}
		f.open(path)

		want.ReadingList = reading
		if got := f.get(f.sheet); !reflect.DeepEqual(got, want) {
			t.Fatalf("cycle %d: state = %+v, want %+v", cycle, got, want)
		}
		got, err := f.sheets.Get(f.sheet)
		if err != nil {
			t.Fatal(err)
		}
		if got.DocJSON != essay.DocJSON || got.Title != essay.Title || got.Topic != essay.Topic {
			t.Fatalf("cycle %d: essay = %+v, want %+v", cycle, got, essay)
		}
		if list := f.list(f.sheet); len(list) != 1 || f.rebuild(copied.ID) != copied {
			t.Fatalf("cycle %d: copies = %+v", cycle, list)
		}
		apply(guide.StatePatch{Enabled: ptr(true)})
	}
	if want.Step7DoneAt == nil {
		t.Error("the cycles must include step 7")
	}
}
