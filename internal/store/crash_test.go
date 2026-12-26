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

	"essayapp/internal/library"
	"essayapp/internal/store"
)

const (
	crashEnv = "ESSAY_CRASH_DB"
	kills    = 50
)

// crashDoc gives a document that names its own revision.
func crashDoc(revision int64) string {
	text := fmt.Sprintf("revision %d ", revision) + strings.Repeat("word ", 4000)
	return `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"` + text + `"}]}]}`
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
	sheets := library.NewSheets()
	library.AttachSheets(sheets, st)
	sheet, err := sheets.Get(1)
	if err != nil {
		t.Fatal(err)
	}
	// The time limit stops the loop when the parent cannot kill the process.
	for revision, start := sheet.Revision, time.Now(); time.Since(start) < 30*time.Second; {
		res, err := sheets.SaveContent(library.SaveRequest{ID: 1, BaseRevision: revision, DocJSON: crashDoc(revision + 1)})
		if err != nil {
			t.Fatal(err)
		}
		revision = res.Revision
		fmt.Println("saved", revision)
	}
}

// TestCrash is the SC-004 check (research R3).
func TestCrash(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	sheets := library.NewSheets()
	library.AttachSheets(sheets, st)
	if _, err := sheets.Create(nil, "en"); err != nil {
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
	sheets := library.NewSheets()
	library.AttachSheets(sheets, st)
	sheet, err := sheets.Get(1)
	if err != nil {
		t.Fatalf("kill %d: %v", kill, err)
	}
	// The kill can come after a commit and before its print.
	if sheet.Revision < printed || sheet.Revision > printed+1 {
		t.Fatalf("kill %d: revision = %d, last printed = %d", kill, sheet.Revision, printed)
	}
	if sheet.DocJSON != crashDoc(sheet.Revision) {
		t.Fatalf("kill %d: the document does not match revision %d", kill, sheet.Revision)
	}
}
