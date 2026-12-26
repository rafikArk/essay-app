package history_test

import (
	"bufio"
	"fmt"
	"io"
	"math/rand/v2"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"testing"
	"time"

	"essayapp/internal/doc"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

const (
	crashEnv = "ESSAY_CRASH_DB"
	kills    = 50
)

// The two states that the helper restores. replaced is the text after a replace all.
var crashStates = []string{"alpha", "beta"}

const replaced = "replaced "

// crashDoc is large, so that a kill can come in the middle of a write. It is in the
// stored form, which a second sanitizing does not change.
func crashDoc(state, body string) string {
	out := fullDoc(state + " " + strings.Repeat(body, 2000))
	// The cut of a long outline item can leave a space that the next sanitizing removes.
	for range 2 {
		clean, err := doc.Sanitize(out)
		if err != nil {
			panic(err)
		}
		out = clean
	}
	return out
}

// crashVersions finds the versions that hold the two states. They are the first two.
func (f *fixture) crashVersions() []history.VersionSummary {
	list := f.list()
	return []history.VersionSummary{list[len(list)-1], list[len(list)-2]}
}

// TestRestoreCrashHelper is the process that TestRestoreCrash kills. Until it dies, it
// restores a state, does a replace all, and saves a version. It prints each new version.
func TestRestoreCrashHelper(t *testing.T) {
	path := os.Getenv(crashEnv)
	if path == "" {
		t.Skip("only TestRestoreCrash runs this")
	}
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	f := &fixture{services: open(st), t: t, st: st, id: 1}
	states := f.crashVersions()
	// The time limit stops the loop when the parent cannot kill the process.
	for i, start := 0, time.Now(); time.Since(start) < 30*time.Second; i++ {
		res := f.restore(states[i%2].ID)
		fmt.Println("saved", res.Before.ID)

		// A replace all, as the frontend does it (research R7).
		v, err := f.history.Save(history.SaveVersionRequest{
			SheetID: f.id, BaseRevision: res.Sheet.Revision, Origin: "before_replace_all",
		})
		f.ok(err)
		fmt.Println("saved", v.ID)
		f.write(crashDoc(crashStates[i%2], replaced), 2000)

		fmt.Println("saved", f.save("").ID)
	}
}

// TestRestoreCrash stops the app during save, restore, and replace all (SC-007).
// No version is lost, and no essay is half changed.
func TestRestoreCrash(t *testing.T) {
	f := newFixture(t, "en")
	for _, state := range crashStates {
		for _, n := range f.noteList() {
			f.ok(f.notebook.Delete(n.ID))
		}
		f.write(crashDoc(state, "word "), 2000)
		f.meta(library.MetaPatch{Title: ptr(state), WordTarget: ptr(len(state))})
		f.note("essay", nil, paragraph(state+" note"))
		f.save(state)
	}
	var path string
	f.ok(f.st.DB.QueryRow(`SELECT file FROM pragma_database_list WHERE name = 'main'`).Scan(&path))
	f.ok(f.st.Close())

	// printed holds each version that a helper reported.
	printed := map[int64]bool{}
	for kill := 1; kill <= kills; kill++ {
		killHelper(t, path, printed)
		checkLibrary(t, path, kill, printed)
	}
}

// killHelper starts the helper, kills it with SIGKILL during its work,
// and adds the versions that it printed.
func killHelper(t *testing.T, path string, printed map[int64]bool) {
	t.Helper()
	cmd := exec.Command(os.Args[0], "-test.run=^TestRestoreCrashHelper$")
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

	first := false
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
			id, err := strconv.ParseInt(number, 10, 64)
			if err != nil {
				t.Fatal(err)
			}
			printed[id], first = true, true
		} else {
			other.WriteString(line)
		}
		return true
	}
	for !first {
		if !read() {
			t.Fatalf("the helper stopped with no save:\n%s", other.String())
		}
	}
	// The kill comes at a random point of a later write.
	timer := time.AfterFunc(rand.N(60*time.Millisecond), func() { cmd.Process.Kill() })
	defer timer.Stop()
	for read() {
	}
}

// whole fails when the parts of an essay or of a version come from different states.
// It gives true for the text of a replace all.
func whole(t *testing.T, where, title, docJSON string, target *int, notes []string) bool {
	t.Helper()
	switch {
	case title != crashStates[0] && title != crashStates[1]:
		t.Fatalf("%s: title = %q", where, title)
	case target == nil || *target != len(title):
		t.Fatalf("%s: word target of %s = %v", where, title, target)
	case len(notes) != 1 || notes[0] != paragraph(title+" note"):
		t.Fatalf("%s: notes of %s = %v", where, title, notes)
	}
	// The stored form of a document is the sanitized one.
	for _, body := range []string{"word ", replaced} {
		want, err := doc.Sanitize(crashDoc(title, body))
		if err != nil {
			t.Fatal(err)
		}
		if docJSON == want {
			return body == replaced
		}
	}
	for _, body := range []string{"word ", replaced} {
		if docJSON == crashDoc(title, body) {
			return body == replaced
		}
	}
	t.Fatalf("%s: the document of %s is half changed", where, title)
	return false
}

func checkLibrary(t *testing.T, path string, kill int, printed map[int64]bool) {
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
	f := &fixture{services: open(st), t: t, st: st, id: 1}
	sheet := f.sheet()
	var noteDocs []string
	for _, n := range f.noteList() {
		noteDocs = append(noteDocs, n.DocJSON)
	}
	whole(t, fmt.Sprintf("kill %d, essay", kill), sheet.Title, sheet.DocJSON, sheet.WordTarget, noteDocs)

	found := map[int64]bool{}
	for _, s := range f.list() {
		v := f.get(s.ID)
		var docs []string
		for _, n := range v.Notes {
			docs = append(docs, n.DocJSON)
		}
		where := fmt.Sprintf("kill %d, version %d", kill, v.ID)
		isReplaced := whole(t, where, v.Title, v.DocJSON, v.WordTarget, docs)
		// The version before a replace all holds the text with no replacement.
		if v.Origin == "before_replace_all" && isReplaced {
			t.Fatalf("%s: it has the replaced text", where)
		}
		found[v.ID] = true
	}
	for id := range printed {
		if !found[id] {
			t.Fatalf("kill %d: version %d is lost", kill, id)
		}
	}
}
