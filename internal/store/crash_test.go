package store_test

import (
	"bufio"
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
	kills    = 50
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
		printed := killHelper(t, path)
		checkLibrary(t, path, kill, printed)
	}
}

// killHelper starts the helper, kills it with SIGKILL during its saves,
// and gives the last revision that it printed.
func killHelper(t *testing.T, path string) int64 {
	t.Helper()
	cmd := exec.Command(os.Args[0], "-test.run=^TestCrashHelper$")
	cmd.Env = append(os.Environ(), crashEnv+"="+path)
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
