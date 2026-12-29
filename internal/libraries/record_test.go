package libraries

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/platform/lock"
)

var when = time.Date(2026, 12, 28, 9, 14, 2, 0, time.UTC)

// appDir gives a new app folder that does not exist yet, with no links in its path.
func appDir(t *testing.T) string {
	t.Helper()
	return filepath.Join(realDir(t), "essayapp-app")
}

func realDir(t *testing.T) string {
	t.Helper()
	dir, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	return dir
}

func load(t *testing.T, dir string) *Record {
	t.Helper()
	r, err := Load(dir)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func writeRecord(t *testing.T, dir, text string) {
	t.Helper()
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "app.json"), []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
}

func readRecord(t *testing.T, dir string) []byte {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(dir, "app.json"))
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func folders(r *Record) []string {
	out := []string{}
	for _, e := range r.Recent() {
		out = append(out, e.Folder)
	}
	return out
}

func wantShared(t *testing.T, r *Record, language, theme string) {
	t.Helper()
	if l, th := r.Shared(); l != language || th != theme {
		t.Errorf("got %q, %q, want %q, %q", l, th, language, theme)
	}
}

func touch(t *testing.T, r *Record, folder string, at time.Time) {
	t.Helper()
	if err := r.Touch(folder, at); err != nil {
		t.Fatal(err)
	}
}

func TestRecordRoundTrip(t *testing.T) {
	dir := appDir(t)
	folder := filepath.Join(realDir(t), "R&D رواية")
	r := load(t, dir)
	language, theme := "ar", "dark"
	if err := r.SetShared(&language, &theme); err != nil {
		t.Fatal(err)
	}
	touch(t, r, folder, when.In(time.FixedZone("Cairo", 2*3600)))

	again := load(t, dir)
	if again.Fresh() || again.ReadOnly() {
		t.Errorf("fresh %v, read-only %v", again.Fresh(), again.ReadOnly())
	}
	wantShared(t, again, "ar", "dark")
	want := []Entry{{Folder: folder, OpenedAt: when}}
	if !reflect.DeepEqual(again.Recent(), want) || again.Last() != folder {
		t.Errorf("got %+v, last %q", again.Recent(), again.Last())
	}

	data := readRecord(t, dir)
	for _, part := range []string{"\n  \"version\": 1", `"openedAt": "2026-12-28T09:14:02Z"`, "R&D رواية"} {
		if !bytes.Contains(data, []byte(part)) {
			t.Errorf("no %q in %s", part, data)
		}
	}
	if !bytes.HasSuffix(data, []byte("}\n")) {
		t.Errorf("no final newline: %q", data)
	}
	info, err := os.Stat(dir)
	if err != nil {
		t.Fatal(err)
	}
	if filepath.Separator == '/' && info.Mode().Perm() != 0o700 {
		t.Errorf("app folder mode %v", info.Mode())
	}
}

func TestRecordMissingOrDamaged(t *testing.T) {
	texts := map[string]string{
		"missing": "", "no JSON": "{", "a list": "[1]", "null": "null", "a string": `"x"`,
		"bad version": `{"version":"2"}`,
	}
	for name, text := range texts {
		t.Run(name, func(t *testing.T) {
			dir := appDir(t)
			if name != "missing" {
				writeRecord(t, dir, text)
			}
			r := load(t, dir)
			if !r.Fresh() || r.ReadOnly() || r.Last() != "" || len(r.Recent()) != 0 {
				t.Errorf("fresh %v, read-only %v, %q, %v", r.Fresh(), r.ReadOnly(), r.Last(), r.Recent())
			}
			wantShared(t, r, "system", "system")
		})
	}
}

func TestRecordThatCannotBeReadGivesAnError(t *testing.T) {
	dir := appDir(t)
	if err := os.MkdirAll(filepath.Join(dir, "app.json"), 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := Load(dir); err == nil {
		t.Fatal("no error")
	}
}

func TestRecordOfALaterVersionIsReadOnly(t *testing.T) {
	dir := appDir(t)
	base := realDir(t)
	old, added := filepath.Join(base, "old"), filepath.Join(base, "added")
	text := fmt.Sprintf(`{"version":2,"language":"ar","theme":"dark","last":%q,"recent":[{"folder":%q}],"new":1}`, old, old)
	writeRecord(t, dir, text)
	r := load(t, dir)
	if r.Fresh() || !r.ReadOnly() {
		t.Fatalf("fresh %v, read-only %v", r.Fresh(), r.ReadOnly())
	}
	wantShared(t, r, "ar", "dark")

	// The changes of this run stay in memory.
	english := "en"
	if err := r.SetShared(&english, nil); err != nil {
		t.Fatal(err)
	}
	touch(t, r, added, when)
	wantShared(t, r, "en", "dark")
	if !reflect.DeepEqual(folders(r), []string{added, old}) || r.Last() != added {
		t.Errorf("got %v, last %q", folders(r), r.Last())
	}
	if err := r.Remove(old); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(folders(r), []string{added}) {
		t.Errorf("got %v", folders(r))
	}
	if got := readRecord(t, dir); string(got) != text {
		t.Errorf("the file changed: %s", got)
	}
}

func TestRecordKeepsUnknownKeys(t *testing.T) {
	dir := appDir(t)
	base := realDir(t)
	a, b := filepath.Join(base, "a"), filepath.Join(base, "b")
	writeRecord(t, dir, fmt.Sprintf(`{"version":1,"language":"fr","window":{"w":800},"recent":[{"folder":%q,"pinned":true}]}`, a))
	r := load(t, dir)
	touch(t, r, b, when)
	var got struct {
		Language string           `json:"language"`
		Window   map[string]int   `json:"window"`
		Recent   []map[string]any `json:"recent"`
	}
	if err := json.Unmarshal(readRecord(t, dir), &got); err != nil {
		t.Fatal(err)
	}
	// A value that this version does not know stays in the file.
	if got.Language != "fr" || got.Window["w"] != 800 || len(got.Recent) != 2 || got.Recent[1]["pinned"] != true {
		t.Errorf("got %+v", got)
	}
	wantShared(t, r, "system", "system")
}

func TestRecordDropsBadEntries(t *testing.T) {
	dir := appDir(t)
	base := realDir(t)
	a, b := filepath.Join(base, "a"), filepath.Join(base, "b")
	writeRecord(t, dir, fmt.Sprintf(`{"version":1,"theme":7,"last":"relative","recent":[
		{"folder":""}, {"folder":"relative/x"}, {"folder":%q,"openedAt":"2026-12-28T09:14:02Z"},
		null, 5, {"folder":7}, {"folder":%q,"openedAt":"bad"}, {"folder":%q}]}`, a, b, a))
	r := load(t, dir)
	want := []Entry{{Folder: a, OpenedAt: when}, {Folder: b}}
	if !reflect.DeepEqual(r.Recent(), want) {
		t.Errorf("got %+v", r.Recent())
	}
	if r.Last() != "" {
		t.Errorf("got last %q", r.Last())
	}
	wantShared(t, r, "system", "system")

	writeRecord(t, dir, `{"version":1,"recent":"none"}`)
	if got := r.Recent(); len(got) != 0 {
		t.Errorf("got %+v", got)
	}
}

func TestSharedReadsTheFileAgain(t *testing.T) {
	dir := appDir(t)
	first, second := load(t, dir), load(t, dir)
	ar := "ar"
	if err := second.SetShared(&ar, nil); err != nil {
		t.Fatal(err)
	}
	wantShared(t, first, "ar", "system")
}

func TestTouchOrderAndCap(t *testing.T) {
	r := load(t, appDir(t))
	base := realDir(t)
	name := func(i int) string { return filepath.Join(base, fmt.Sprintf("%02d", i)) }
	for i := range 21 {
		touch(t, r, name(i), when.Add(time.Duration(i)*time.Second))
	}
	got := folders(r)
	if len(got) != 20 || got[0] != name(20) || got[19] != name(1) {
		t.Fatalf("got %v", got)
	}
	touch(t, r, name(5), when.Add(time.Hour))
	got = folders(r)
	if len(got) != 20 || got[0] != name(5) || got[1] != name(20) || r.Last() != name(5) {
		t.Errorf("got %v, last %q", got, r.Last())
	}
	if !r.Recent()[0].OpenedAt.Equal(when.Add(time.Hour)) {
		t.Errorf("got %v", r.Recent()[0].OpenedAt)
	}
}

func TestTouchAndRemoveThroughALink(t *testing.T) {
	r := load(t, appDir(t))
	base := realDir(t)
	real, link := filepath.Join(base, "real"), filepath.Join(base, "link")
	if err := os.Mkdir(real, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(real, link); err != nil {
		t.Skip(err)
	}
	touch(t, r, real, when)
	touch(t, r, link, when)
	if !reflect.DeepEqual(folders(r), []string{real}) || r.Last() != real {
		t.Fatalf("got %v, last %q", folders(r), r.Last())
	}
	if err := r.Remove(link); err != nil {
		t.Fatal(err)
	}
	if len(r.Recent()) != 0 || r.Last() != "" {
		t.Errorf("got %v, last %q", folders(r), r.Last())
	}
}

func TestRemoveClearsLastOnlyForTheLastEntry(t *testing.T) {
	dir := appDir(t)
	base := realDir(t)
	a, b, c := filepath.Join(base, "a"), filepath.Join(base, "b"), filepath.Join(base, "c")
	r := load(t, dir)
	for _, folder := range []string{a, b, c} {
		touch(t, r, folder, when)
	}
	if err := r.Remove(a); err != nil {
		t.Fatal(err)
	}
	if got := load(t, dir); got.Last() != c || !reflect.DeepEqual(folders(got), []string{c, b}) {
		t.Errorf("got %v, last %q", folders(got), got.Last())
	}
	if err := r.Remove(c); err != nil {
		t.Fatal(err)
	}
	if got := load(t, dir); got.Last() != "" || !reflect.DeepEqual(folders(got), []string{b}) {
		t.Errorf("got %v, last %q", folders(got), got.Last())
	}
	if bytes.Contains(readRecord(t, dir), []byte(`"last"`)) {
		t.Errorf("last stays: %s", readRecord(t, dir))
	}
}

func TestTwoWritersLoseNoEntry(t *testing.T) {
	dir := appDir(t)
	base := realDir(t)
	var wg sync.WaitGroup
	// Two records are two windows: only the file lock keeps them apart.
	for _, prefix := range []string{"a", "b"} {
		r := load(t, dir)
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range 8 {
				if err := r.Touch(filepath.Join(base, fmt.Sprint(prefix, i)), when); err != nil {
					t.Error(err)
				}
			}
		}()
	}
	wg.Wait()
	if got := folders(load(t, dir)); len(got) != 16 {
		t.Errorf("got %d: %v", len(got), got)
	}
}

func TestWriteWaitsForTheLockThenFails(t *testing.T) {
	dir := appDir(t)
	r := load(t, dir)
	held, err := lock.Acquire(filepath.Join(dir, "app.json.lock"))
	if err != nil {
		t.Fatal(err)
	}
	defer held.Release()
	err = r.Touch(realDir(t), when)
	var app *apperr.Error
	if !errors.As(err, &app) || app.Code != apperr.Storage || !strings.Contains(app.Detail, lock.ErrLocked.Error()) {
		t.Fatalf("got %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "app.json")); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("the record exists: %v", err)
	}
}
