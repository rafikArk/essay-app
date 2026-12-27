package store_test

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"math/rand/v2"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"essayapp/internal/guide"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/store"
)

const (
	crashEnv = "ESSAY_CRASH_DB"
	modeEnv  = "ESSAY_CRASH_MODE" // "", "rebuild", "sentence", or "paragraph"
	kills    = 50
	// The kills of each guide view.
	guideKills = 20
)

const (
	crashItem     = "item00000001"
	crashSentence = "sent00000001"
)

// crashDoc gives a document that names its own revision in the body, in an outline item,
// in a version, and in the set-aside material.
func crashDoc(revision int64) string {
	name := fmt.Sprintf("revision %d ", revision)
	text := name + strings.Repeat("word ", 4000)
	version := `[{"type":"text","text":"` + name + `version"}]`
	aside := `{"type":"text","text":"` + name + `aside"}`
	return `{"type":"doc","attrs":{` +
		`"outline":[{"id":"` + crashItem + `","text":"` + name + `item","level":1}],` +
		`"versions":{"` + crashSentence + `":{"list":[null,` + version + `],"aliases":[]}},` +
		`"setAside":[{"id":"aside0000001","savedAt":1,"slice":{"content":[` + aside + `],"openStart":0,"openEnd":0},"origin":{}}]},` +
		`"content":[{"type":"paragraph","content":[{"type":"text","text":"` + text + `",` +
		`"marks":[{"type":"sentenceRef","attrs":{"id":"` + crashSentence + `"}}]}]}]}`
}

// crashNote gives a note document that names the revision of the sheet.
func crashNote(revision int64) string {
	return fmt.Sprintf(`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"revision %d note"}]}]}`, revision)
}

// crashGuide gives a guide patch whose step and step states both name the revision.
func crashGuide(revision int64) (step int, states string) {
	at := int(revision % 9)
	return at + 1, strings.Repeat("n", at) + "d" + strings.Repeat("n", 8-at)
}

// crashList gives a long reading list that names the revision of the sheet.
func crashList(revision int64) string {
	return strings.Repeat(fmt.Sprintf("revision %d book\n", revision), 2000)
}

// crashCleared gives the document after a rebuild cleared its outline.
func crashCleared(revision int64) string {
	return fmt.Sprintf(`{"type":"doc","content":[`+
		`{"type":"paragraph","content":[{"type":"text","text":"revision %d %s"}]}]}`,
		revision, strings.Repeat("word ", 4000))
}

// crashTrial gives a trial of the revision, and a document that holds its text.
func crashTrial(kind string, revision int64) (guide.Trial, string) {
	paragraph := func(blockID, mark string) string {
		return fmt.Sprintf(`{"type":"paragraph","attrs":{"id":"%s"},"content":[`+
			`{"type":"text","text":"revision %d %s"%s}]}`,
			blockID, revision, strings.Repeat("word ", 2000), mark)
	}
	original, other := fmt.Sprintf("o%011d", revision), fmt.Sprintf("t%011d", revision)
	trial := guide.Trial{Kind: kind, StartedAt: revision}
	content := paragraph(original, "") + "," + paragraph(other, "")
	if kind == "sentence" {
		trial.Ref = fmt.Sprintf("s%011d", revision)
		content = paragraph(original, `,"marks":[{"type":"sentenceRef","attrs":{"id":"`+trial.Ref+`"}}]`)
	} else {
		trial.OriginalBlockID, trial.TrialBlockID = original, other
	}
	return trial, `{"type":"doc","content":[` + content + `]}`
}

// wholeDoc reports whether the stored document holds all of the revision. The store adds
// default attributes, so the check reads the parts and not the bytes.
func wholeDoc(docJSON string, revision int64, parts ...string) bool {
	if !json.Valid([]byte(docJSON)) {
		return false
	}
	name := fmt.Sprintf("revision %d ", revision)
	for _, part := range parts {
		if !strings.Contains(docJSON, name+part) {
			return false
		}
	}
	return true
}

// The parts of crashDoc.
var docParts = []string{strings.Repeat("word ", 4000), "item", "version", "aside"}

// openServices attaches the sheet, note, and guide services to the store.
func openServices(st *store.Store) (*library.Sheets, *notes.Service, *guide.Service) {
	sheets, notebook, guides := library.NewSheets(), notes.New(), guide.New()
	library.AttachSheets(sheets, st)
	notes.Attach(notebook, st)
	guide.Attach(guides, st)
	return sheets, notebook, guides
}

// TestCrashHelper is the process that TestCrash kills. It saves until it dies
// and prints each committed revision.
func TestCrashHelper(t *testing.T) {
	path := os.Getenv(crashEnv)
	if path == "" {
		t.Skip("only TestCrash runs this")
	}
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	sheets, notebook, guides := openServices(st)
	sheet, err := sheets.Get(1)
	if err != nil {
		t.Fatal(err)
	}
	if mode := os.Getenv(modeEnv); mode != "" {
		saveGuideView(t, sheets, guides, mode, sheet.Revision)
		return
	}
	list, err := notebook.List(1)
	if err != nil {
		t.Fatal(err)
	}
	note := list[0]
	// The time limit stops the loop when the parent cannot kill the process.
	for revision, start := sheet.Revision, time.Now(); time.Since(start) < 30*time.Second; {
		res, err := sheets.SaveContent(library.SaveRequest{ID: 1, BaseRevision: revision, DocJSON: crashDoc(revision + 1)})
		if err != nil {
			t.Fatal(err)
		}
		revision = res.Revision
		target := int(revision)
		if _, err := sheets.UpdateMeta(1, library.MetaPatch{WordTarget: &target}); err != nil {
			t.Fatal(err)
		}
		saved, err := notebook.Save(notes.NoteSave{ID: note.ID, BaseRevision: note.Revision, DocJSON: crashNote(revision)})
		if err != nil {
			t.Fatal(err)
		}
		note.Revision = saved.Revision
		step, states := crashGuide(revision)
		if _, err := guides.Save(1, guide.StatePatch{CurrentStep: &step, StepStates: &states}); err != nil {
			t.Fatal(err)
		}
		if _, err := guides.SaveReadingList(1, crashList(revision)); err != nil {
			t.Fatal(err)
		}
		fmt.Println("saved", revision)
	}
}

// TestCrash is the crash check of 001 (research R3) with the method data of 002
// (SC-006, FR-039): no committed edit is lost. The guide saves of 006 are in the loop.
func TestCrash(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	sheets, notebook, _ := openServices(st)
	if _, err := sheets.Create(nil, "en"); err != nil {
		t.Fatal(err)
	}
	// The item of the note must be in the document.
	if _, err := sheets.SaveContent(library.SaveRequest{ID: 1, DocJSON: crashDoc(1)}); err != nil {
		t.Fatal(err)
	}
	ref := crashItem
	if _, err := notebook.Create(1, notes.Target{Kind: "item", Ref: &ref}); err != nil {
		t.Fatal(err)
	}
	if err := st.Close(); err != nil {
		t.Fatal(err)
	}

	for kill := 1; kill <= kills; kill++ {
		printed := killHelper(t, path, "")
		checkLibrary(t, path, kill, printed)
	}
}

// saveGuideView does the saves of step 8 or of a trial until the process dies.
// Each save has the order of the window.
func saveGuideView(t *testing.T, sheets *library.Sheets, guides *guide.Service, mode string, revision int64) {
	save := func(docJSON string) {
		res, err := sheets.SaveContent(library.SaveRequest{ID: 1, BaseRevision: revision, DocJSON: docJSON})
		if err != nil {
			t.Fatal(err)
		}
		revision = res.Revision
	}
	patch := func(p guide.StatePatch) {
		if _, err := guides.Save(1, p); err != nil {
			t.Fatal(err)
		}
	}
	for start := time.Now(); time.Since(start) < 30*time.Second; {
		if mode == "rebuild" {
			save(crashDoc(revision + 1))
			if _, err := guides.StartRebuild(1); err != nil {
				t.Fatal(err)
			}
			save(crashCleared(revision + 1))
			phase := "place"
			patch(guide.StatePatch{RebuildPhase: &phase})
		} else {
			patch(guide.StatePatch{ClearTrial: true})
			trial, docJSON := crashTrial(mode, revision+1)
			save(docJSON)
			patch(guide.StatePatch{Trial: &trial})
		}
		fmt.Println("saved", revision)
	}
}

// crashGuideView kills the helper during the saves of one guide view, and checks the library
// after each kill. Each run starts from a new library.
func crashGuideView(t *testing.T, mode string, step int, check func(t *testing.T, st *store.Store, printed int64)) {
	t.Helper()
	for kill := 1; kill <= guideKills; kill++ {
		path := filepath.Join(t.TempDir(), "library.db")
		st, err := store.Open(path)
		if err != nil {
			t.Fatal(err)
		}
		sheets, _, guides := openServices(st)
		if _, err := sheets.Create(nil, "en"); err != nil {
			t.Fatal(err)
		}
		if _, err := sheets.SaveContent(library.SaveRequest{ID: 1, DocJSON: crashDoc(1)}); err != nil {
			t.Fatal(err)
		}
		on := true
		if _, err := guides.Save(1, guide.StatePatch{Enabled: &on, CurrentStep: &step}); err != nil {
			t.Fatal(err)
		}
		if err := st.Close(); err != nil {
			t.Fatal(err)
		}
		printed := killHelper(t, path, mode)

		st, err = store.Open(path)
		if err != nil {
			t.Fatalf("kill %d: %v", kill, err)
		}
		var result string
		if err := st.DB.QueryRow(`PRAGMA integrity_check`).Scan(&result); err != nil || result != "ok" {
			t.Fatalf("kill %d: integrity_check = %q, %v", kill, result, err)
		}
		check(t, st, printed)
		if err := st.Close(); err != nil {
			t.Fatal(err)
		}
	}
}

// readView gives the sheet and the guide, and checks that the same step shows.
func readView(t *testing.T, st *store.Store, step int) (*library.Sheets, *guide.Service, int64, string, guide.State) {
	t.Helper()
	sheets, _, guides := openServices(st)
	sheet, err := sheets.Get(1)
	if err != nil {
		t.Fatal(err)
	}
	state, err := guides.Get(1)
	if err != nil {
		t.Fatal(err)
	}
	if !state.Enabled || state.CurrentStep != step {
		t.Fatalf("guide = %v step %d, want step %d", state.Enabled, state.CurrentStep, step)
	}
	return sheets, guides, sheet.Revision, sheet.DocJSON, state
}

// TestCrashRebuild kills the app during step 8 (006 quickstart "Robustness"). Each copy stays
// whole, and the phase agrees with the copies.
func TestCrashRebuild(t *testing.T) {
	crashGuideView(t, "rebuild", 8, func(t *testing.T, st *store.Store, printed int64) {
		t.Helper()
		_, guides, revision, docJSON, state := readView(t, st, 8)
		if revision < printed || revision > printed+2 {
			t.Fatalf("revision = %d, last printed = %d", revision, printed)
		}
		// Each pass saves the essay, then the cleared outline.
		whole := wholeDoc(docJSON, revision, docParts[0]) && !strings.Contains(docJSON, "item")
		if revision%2 == 0 {
			whole = wholeDoc(docJSON, revision, docParts...)
		}
		if !whole {
			t.Fatalf("the document of revision %d is not whole", revision)
		}
		list, err := guides.ListRebuilds(1)
		if err != nil {
			t.Fatal(err)
		}
		done := int(printed-1) / 2
		if len(list) != done && len(list) != done+1 {
			t.Fatalf("copies = %d, last printed = %d", len(list), printed)
		}
		for i, summary := range list {
			copied, err := guides.GetRebuild(summary.ID)
			if err != nil {
				t.Fatal(err)
			}
			// The list has the newest copy first.
			if !wholeDoc(copied.DocJSON, int64(2*(len(list)-i)), docParts...) {
				t.Fatalf("copy %d of %d is not whole", len(list)-i, len(list))
			}
		}
		// The outline is cleared only after its copy is in the library.
		if revision%2 == 1 && int(revision-1)/2 > len(list) {
			t.Fatalf("revision %d has no copy, copies = %d", revision, len(list))
		}
		phase := ""
		if state.RebuildPhase != nil {
			phase = *state.RebuildPhase
		}
		switch {
		case len(list) > done && revision == printed+1: // copied, not cleared
			if phase != "outline" {
				t.Fatalf("phase = %q after the copy", phase)
			}
		case len(list) > done: // cleared, and maybe placed
			if phase != "outline" && phase != "place" {
				t.Fatalf("phase = %q after the clear", phase)
			}
		case done > 0 && phase != "place":
			t.Fatalf("phase = %q after a whole pass", phase)
		}
	})
}

// TestCrashTrial kills the app during each kind of trial. A stored trial never names text
// that is not stored.
func TestCrashTrial(t *testing.T) {
	for _, kind := range []string{"sentence", "paragraph"} {
		t.Run(kind, func(t *testing.T) {
			crashGuideView(t, kind, 9, func(t *testing.T, st *store.Store, printed int64) {
				t.Helper()
				_, _, revision, docJSON, state := readView(t, st, 9)
				if revision < printed || revision > printed+1 {
					t.Fatalf("revision = %d, last printed = %d", revision, printed)
				}
				trial, _ := crashTrial(kind, revision)
				ids := []string{trial.Ref, trial.OriginalBlockID, trial.TrialBlockID}
				whole := wholeDoc(docJSON, revision, strings.Repeat("word ", 2000))
				for _, id := range ids {
					whole = whole && strings.Contains(docJSON, id)
				}
				if !whole {
					t.Fatalf("the document of revision %d is not whole", revision)
				}
				// Between two trials the guide has none.
				if state.Trial != nil && *state.Trial != trial {
					t.Fatalf("trial = %+v, revision = %d", *state.Trial, revision)
				}
			})
		})
	}
}

// killHelper starts the helper, kills it with SIGKILL during its saves,
// and gives the last revision that it printed.
func killHelper(t *testing.T, path, mode string) int64 {
	t.Helper()
	cmd := exec.Command(os.Args[0], "-test.run=^TestCrashHelper$")
	cmd.Env = append(os.Environ(), crashEnv+"="+path, modeEnv+"="+mode)
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		cmd.Process.Kill()
		cmd.Wait()
	}()

	var last int64
	var other strings.Builder
	lines := bufio.NewReader(out)
	read := func() bool {
		line, err := lines.ReadString('\n')
		// A line with no end is not complete.
		if err != nil {
			if err != io.EOF {
				t.Fatal(err)
			}
			return false
		}
		if number, ok := strings.CutPrefix(strings.TrimSpace(line), "saved "); ok {
			if last, err = strconv.ParseInt(number, 10, 64); err != nil {
				t.Fatal(err)
			}
		} else {
			other.WriteString(line)
		}
		return true
	}
	for last == 0 {
		if !read() {
			t.Fatalf("the helper stopped with no save:\n%s", other.String())
		}
	}
	// The kill comes at a random point of a later save.
	timer := time.AfterFunc(rand.N(40*time.Millisecond), func() { cmd.Process.Kill() })
	defer timer.Stop()
	for read() {
	}
	return last
}

func checkLibrary(t *testing.T, path string, kill int, printed int64) {
	t.Helper()
	st, err := store.Open(path)
	if err != nil {
		t.Fatalf("kill %d: %v", kill, err)
	}
	defer st.Close()
	var result string
	if err := st.DB.QueryRow(`PRAGMA integrity_check`).Scan(&result); err != nil || result != "ok" {
		t.Fatalf("kill %d: integrity_check = %q, %v", kill, result, err)
	}
	sheets, notebook, guides := openServices(st)
	sheet, err := sheets.Get(1)
	if err != nil {
		t.Fatalf("kill %d: %v", kill, err)
	}
	// The kill can come after a commit and before its print.
	if sheet.Revision < printed || sheet.Revision > printed+1 {
		t.Fatalf("kill %d: revision = %d, last printed = %d", kill, sheet.Revision, printed)
	}
	name := fmt.Sprintf("revision %d ", sheet.Revision)
	for _, part := range []string{"word word", "item", "version", "aside"} {
		part = name + part
		if !strings.Contains(sheet.DocJSON, part) {
			t.Fatalf("kill %d: the document has no %q", kill, part)
		}
	}
	// The target and the note are saved after the document, each in its own transaction.
	target := int64(0)
	if sheet.WordTarget != nil {
		target = int64(*sheet.WordTarget)
	}
	if target < printed || target > sheet.Revision {
		t.Fatalf("kill %d: word target = %d, last printed = %d", kill, target, printed)
	}
	list, err := notebook.List(1)
	if err != nil || len(list) != 1 {
		t.Fatalf("kill %d: notes = %v, %v", kill, list, err)
	}
	if list[0].Target.Kind != "item" {
		t.Fatalf("kill %d: note target = %s", kill, list[0].Target.Kind)
	}
	if list[0].DocJSON != crashNote(printed) && list[0].DocJSON != crashNote(target) {
		t.Fatalf("kill %d: note = %s, last printed = %d", kill, list[0].DocJSON, printed)
	}
	// The guide row is saved last. It holds one whole save or the save before it.
	state, err := guides.Get(1)
	if err != nil {
		t.Fatalf("kill %d: %v", kill, err)
	}
	wholeStep, wholeList := false, false
	for _, revision := range []int64{printed, sheet.Revision} {
		step, states := crashGuide(revision)
		wholeStep = wholeStep || (state.CurrentStep == step && state.StepStates == states)
		wholeList = wholeList || state.ReadingList == crashList(revision)
	}
	if !wholeStep {
		t.Fatalf("kill %d: guide step = %d %s, last printed = %d", kill, state.CurrentStep, state.StepStates, printed)
	}
	if !wholeList {
		t.Fatalf("kill %d: reading list of %d bytes, last printed = %d", kill, len(state.ReadingList), printed)
	}
}
