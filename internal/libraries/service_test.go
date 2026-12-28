package libraries

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"testing"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/apperr"
)

// fixture is a service whose window has the default library.
type fixture struct {
	s       *Service
	rec     *Record
	def     string
	started [][]string
	opened  []string
	emitted []string
	dialogs []runtime.OpenDialogOptions
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	f := &fixture{rec: load(t, appDir(t)), def: makeLibrary(t, realDir(t), "essayapp")}
	f.serve(f.rec, f.def, StartNotice{})
	return f
}

// serve makes the service of a window that has the library in current.
func (f *fixture) serve(rec *Record, current string, start StartNotice) {
	ref := LibraryRef{Folder: current, Name: filepath.Base(current), IsDefault: current == f.def}
	f.s = New(rec, ref, f.def, func(args []string) error {
		f.started = append(f.started, args)
		return nil
	}, start)
	SetOpener(f.s, func(path string) error {
		f.opened = append(f.opened, path)
		return nil
	})
	f.s.dialog = func(_ context.Context, o runtime.OpenDialogOptions) (string, error) {
		f.dialogs = append(f.dialogs, o)
		return "/chosen", nil
	}
	f.s.emit = func(_ context.Context, event string, _ ...interface{}) { f.emitted = append(f.emitted, event) }
	Attach(f.s, context.Background())
}

func makeFolder(t *testing.T, parent, name string) string {
	t.Helper()
	dir := filepath.Join(parent, name)
	if err := os.Mkdir(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	return dir
}

func makeLibrary(t *testing.T, parent, name string) string {
	t.Helper()
	dir := makeFolder(t, parent, name)
	writeFile(t, filepath.Join(dir, "library.db"))
	return dir
}

func writeFile(t *testing.T, path string) {
	t.Helper()
	if err := os.WriteFile(path, []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
}

func wantCode(t *testing.T, err error, code apperr.Code) {
	t.Helper()
	var got *apperr.Error
	if !errors.As(err, &got) || got.Code != code {
		t.Errorf("error = %v, want the code %s", err, code)
	}
}

func list(t *testing.T, s *Service) LibraryList {
	t.Helper()
	out, err := s.List()
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func states(items []LibraryItem) []string {
	out := []string{}
	for _, item := range items {
		out = append(out, item.Name+":"+item.State)
	}
	return out
}

func TestListOrderAndStates(t *testing.T) {
	f := newFixture(t)
	root := realDir(t)
	novel := makeLibrary(t, root, "Novel")
	plain := makeFolder(t, root, "plain")
	odd := makeFolder(t, root, "odd")
	makeFolder(t, odd, "library.db") // not a regular file
	gone := filepath.Join(root, "gone")
	at := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	for i, folder := range []string{gone, odd, plain, f.def, novel} {
		touch(t, f.rec, folder, at.Add(time.Duration(i)*time.Hour))
	}

	got := list(t, f.s)
	want := []string{"Novel:available", "plain:notFound", "odd:notFound", "gone:notFound"}
	if !slices.Equal(states(got.Recent), want) {
		t.Errorf("recent = %v, want %v", states(got.Recent), want)
	}
	stamp := "2026-01-02T06:04:05Z"
	def := LibraryItem{Folder: f.def, Name: "essayapp", IsDefault: true, State: StateOpen, OpenedAt: &stamp}
	if !reflect.DeepEqual(got.Default, def) {
		t.Errorf("default = %+v, want %+v", got.Default, def)
	}
	if got.Current != f.s.Current() || got.Current.Folder != f.def || !got.Current.IsDefault {
		t.Errorf("current = %+v", got.Current)
	}
}

func TestListFromAnotherLibrary(t *testing.T) {
	f := newFixture(t)
	novel := makeLibrary(t, realDir(t), "Novel")
	f.serve(f.rec, novel, StartNotice{})
	touch(t, f.rec, novel, time.Now())
	if err := os.RemoveAll(f.def); err != nil {
		t.Fatal(err)
	}

	got := list(t, f.s)
	// The default library is never "not found": an open makes it.
	if got.Default.State != StateAvailable || got.Default.OpenedAt != nil {
		t.Errorf("default = %+v", got.Default)
	}
	if !slices.Equal(states(got.Recent), []string{"Novel:open"}) {
		t.Errorf("recent = %v", states(got.Recent))
	}
}

func TestListWithNoRecord(t *testing.T) {
	f := newFixture(t)
	f.serve(nil, f.def, StartNotice{})
	got := list(t, f.s)
	// The frontend reads a list, not null.
	if got.Recent == nil || len(got.Recent) != 0 || got.Default.State != StateOpen {
		t.Errorf("list = %+v", got)
	}
}

func TestListChecksInParallelWithALimit(t *testing.T) {
	f := newFixture(t)
	root := realDir(t)
	for _, name := range []string{"quick", "hang1", "hang2", "hang3"} {
		touch(t, f.rec, makeLibrary(t, root, name), time.Now())
	}
	release := make(chan struct{})
	t.Cleanup(func() { close(release) })
	f.s.stat = func(path string) (fs.FileInfo, error) {
		if filepath.Base(filepath.Dir(path)) != "quick" {
			<-release
		}
		return os.Stat(path)
	}

	start := time.Now()
	got := list(t, f.s)
	if spent := time.Since(start); spent < statLimit || spent > 2*statLimit {
		t.Errorf("List took %v, want one limit of %v", spent, statLimit)
	}
	want := []string{"hang3:notFound", "hang2:notFound", "hang1:notFound", "quick:available"}
	if !slices.Equal(states(got.Recent), want) {
		t.Errorf("recent = %v, want %v", states(got.Recent), want)
	}
	if statLimit != time.Second {
		t.Errorf("limit = %v, want 1s", statLimit)
	}
}

func TestShowNotice(t *testing.T) {
	f := newFixture(t)
	first := StartNotice{Kind: NoticeLastMissing, Name: "a", Folder: "/a"}
	f.serve(f.rec, f.def, first)
	if got := f.s.StartNotice(); got != first {
		t.Errorf("StartNotice = %+v, want %+v", got, first)
	}
	ShowNotice(f.s, StartNotice{})
	if got := f.s.StartNotice(); got != first || len(f.emitted) != 0 {
		t.Errorf("after an empty notice: %+v, events %v", got, f.emitted)
	}
	next := StartNotice{Kind: NoticeLastFailed, Name: "b", Folder: "/b", Reason: "r"}
	ShowNotice(f.s, next)
	if got := f.s.StartNotice(); got != next {
		t.Errorf("StartNotice = %+v, want %+v", got, next)
	}
	if !slices.Equal(f.emitted, []string{"libraries:notice"}) {
		t.Errorf("events = %v", f.emitted)
	}
}

func TestShowNoticeBeforeAttach(t *testing.T) {
	s := New(nil, LibraryRef{}, "/d", nil, StartNotice{})
	s.emit = func(context.Context, string, ...interface{}) { t.Error("an event with no context") }
	ShowNotice(s, StartNotice{Kind: NoticeLastMissing, Folder: "/a"})
	Attach(s, context.Background())
	if got := s.StartNotice(); got.Folder != "/a" {
		t.Errorf("StartNotice = %+v", got)
	}
}

func TestInspect(t *testing.T) {
	f := newFixture(t)
	root := realDir(t)
	novel := makeLibrary(t, root, "Novel")
	plain := makeFolder(t, root, "plain")
	file := filepath.Join(root, "file")
	writeFile(t, file)
	gone := filepath.Join(root, "gone")
	link := filepath.Join(root, "link")
	if err := os.Symlink(f.def, link); err != nil {
		t.Skip(err)
	}

	for _, test := range []struct {
		given string
		want  FolderCheck
	}{
		{novel, FolderCheck{Kind: KindLibrary, Folder: novel, Name: "Novel"}},
		{plain + "/", FolderCheck{Kind: KindNoLibrary, Folder: plain, Name: "plain"}},
		{gone, FolderCheck{Kind: KindNotFound, Folder: gone, Name: "gone"}},
		{file, FolderCheck{Kind: KindNotFound, Folder: file, Name: "file"}},
		{f.def, FolderCheck{Kind: KindLibrary, Folder: f.def, Name: "essayapp", IsCurrent: true}},
		{link, FolderCheck{Kind: KindLibrary, Folder: f.def, Name: "essayapp", IsCurrent: true}},
	} {
		got, err := f.s.Inspect(test.given)
		if err != nil || got != test.want {
			t.Errorf("Inspect(%q) = %+v, %v, want %+v", test.given, got, err, test.want)
		}
	}
	_, err := f.s.Inspect("")
	wantCode(t, err, apperr.InvalidInput)
	if names := fileNames(t, plain); len(names) != 0 {
		t.Errorf("Inspect made %v", names)
	}
}

func fileNames(t *testing.T, dir string) []string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, entry := range entries {
		out = append(out, entry.Name())
	}
	return out
}

func TestChooseFolder(t *testing.T) {
	f := newFixture(t)
	home := realDir(t)
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	// The Wails dialog refuses a folder that is not there.
	for _, start := range []string{"", f.def, filepath.Join(home, "gone")} {
		got, err := f.s.ChooseFolder(start, "Choose a folder")
		if err != nil || got != "/chosen" {
			t.Fatalf("ChooseFolder(%q) = %q, %v", start, got, err)
		}
	}
	var folders []string
	for _, o := range f.dialogs {
		folders = append(folders, o.DefaultDirectory)
		if o.Title != "Choose a folder" {
			t.Errorf("title = %q", o.Title)
		}
	}
	if want := []string{home, f.def, home}; !slices.Equal(folders, want) {
		t.Errorf("start folders = %v, want %v", folders, want)
	}
	f.s.dialog = func(context.Context, runtime.OpenDialogOptions) (string, error) {
		return "", errors.New("no dialog")
	}
	_, err := f.s.ChooseFolder("", "")
	wantCode(t, err, apperr.Storage)
}

func TestCreate(t *testing.T) {
	for _, existing := range []bool{false, true} {
		f := newFixture(t)
		parent := realDir(t)
		if existing {
			makeFolder(t, parent, "رواية") // an empty folder is a good target
		}
		got, err := f.s.Create(parent, "رواية")
		if err != nil {
			t.Fatal(err)
		}
		folder := filepath.Join(parent, "رواية")
		if want := (LibraryRef{Folder: folder, Name: "رواية"}); got != want {
			t.Errorf("Create = %+v, want %+v", got, want)
		}
		if want := [][]string{{"--library", folder, "--create"}}; !reflect.DeepEqual(f.started, want) {
			t.Errorf("started = %v, want %v", f.started, want)
		}
		if info, err := os.Stat(folder); err != nil || !info.IsDir() {
			t.Errorf("no folder: %v", err)
		}
	}
}

func TestCreateRefuses(t *testing.T) {
	f := newFixture(t)
	parent := realDir(t)
	full := makeFolder(t, parent, "full")
	writeFile(t, filepath.Join(full, "keep"))
	writeFile(t, filepath.Join(parent, "file"))

	for _, test := range []struct {
		parent, name string
		code         apperr.Code
	}{
		{"", "a", apperr.InvalidInput},
		{parent, "", apperr.InvalidInput},
		{parent, "..", apperr.InvalidInput},
		{parent, "a/b", apperr.InvalidInput},
		{parent, "CON", apperr.InvalidInput},
		{parent, "a.", apperr.InvalidInput},
		{parent, "full", apperr.Conflict},
		{parent, "file", apperr.Conflict},
		{filepath.Join(parent, "gone"), "a", apperr.NotFound},
		{filepath.Join(parent, "file"), "a", apperr.NotFound},
	} {
		_, err := f.s.Create(test.parent, test.name)
		wantCode(t, err, test.code)
	}
	if len(f.started) != 0 {
		t.Errorf("started = %v", f.started)
	}
	if got := fileNames(t, parent); !slices.Equal(got, []string{"file", "full"}) {
		t.Errorf("parent holds %v", got)
	}
	if got := fileNames(t, full); !slices.Equal(got, []string{"keep"}) {
		t.Errorf("full holds %v", got)
	}
}

func TestCreateRemovesOnlyTheFolderThatItMade(t *testing.T) {
	f := newFixture(t)
	f.s.launch = func([]string) error { return errors.New("no program") }
	parent := realDir(t)
	makeFolder(t, parent, "kept")
	for _, name := range []string{"made", "kept"} {
		_, err := f.s.Create(parent, name)
		wantCode(t, err, apperr.Storage)
	}
	if got := fileNames(t, parent); !slices.Equal(got, []string{"kept"}) {
		t.Errorf("parent holds %v", got)
	}
}

func TestOpen(t *testing.T) {
	root := realDir(t)
	novel := makeLibrary(t, root, "Novel")
	plain := makeFolder(t, root, "plain")
	f := newFixture(t)
	f.serve(f.rec, novel, StartNotice{})
	other := makeLibrary(t, root, "other")

	for _, test := range []struct {
		folder string
		create bool
		want   []string // nil: no new process
		code   apperr.Code
	}{
		{folder: novel},
		{folder: novel + "/", create: true},
		{folder: other, want: []string{"--library", other}},
		{folder: plain, code: apperr.NotFound},
		{folder: plain, create: true, want: []string{"--library", plain, "--create"}},
		{folder: filepath.Join(root, "gone"), code: apperr.NotFound},
		{folder: filepath.Join(root, "gone"), create: true, code: apperr.NotFound},
		{folder: f.def, want: []string{"--library", f.def, "--create"}},
		{folder: "", code: apperr.InvalidInput},
	} {
		f.started = nil
		err := f.s.Open(test.folder, test.create)
		if test.code != "" {
			wantCode(t, err, test.code)
		} else if err != nil {
			t.Errorf("Open(%q, %t): %v", test.folder, test.create, err)
		}
		var want [][]string
		if test.want != nil {
			want = [][]string{test.want}
		}
		if !reflect.DeepEqual(f.started, want) {
			t.Errorf("Open(%q, %t) started %v, want %v", test.folder, test.create, f.started, want)
		}
	}
	if got := fileNames(t, plain); len(got) != 0 {
		t.Errorf("Open made %v", got)
	}

	// The default library belongs to the app, so a missing one is not an error.
	if err := os.RemoveAll(f.def); err != nil {
		t.Fatal(err)
	}
	f.started = nil
	if err := f.s.Open(f.def, false); err != nil || len(f.started) != 1 {
		t.Errorf("Open(default) = %v, started %v", err, f.started)
	}

	f.s.launch = func([]string) error { return errors.New("no program") }
	wantCode(t, f.s.Open(other, false), apperr.Storage)
}

func TestRemove(t *testing.T) {
	f := newFixture(t)
	root := realDir(t)
	novel := makeLibrary(t, root, "Novel")
	old := makeLibrary(t, root, "old")
	f.serve(f.rec, novel, StartNotice{})
	touch(t, f.rec, f.def, time.Now())
	touch(t, f.rec, novel, time.Now())
	touch(t, f.rec, old, time.Now())

	for _, folder := range []string{"", f.def, f.def + "/", novel} {
		_, err := f.s.Remove(folder)
		wantCode(t, err, apperr.InvalidInput)
	}
	if got := folders(f.rec); !slices.Equal(got, []string{old, novel, f.def}) {
		t.Errorf("recent = %v", got)
	}

	before := files(t, old)
	got, err := f.s.Remove(old)
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(states(got.Recent), []string{"Novel:open"}) || f.rec.Last() != "" {
		t.Errorf("recent = %v, last = %q", states(got.Recent), f.rec.Last())
	}
	if !reflect.DeepEqual(files(t, old), before) {
		t.Error("Remove changed the folder")
	}

	f.serve(nil, novel, StartNotice{})
	_, err = f.s.Remove(old)
	wantCode(t, err, apperr.Storage)
}

func TestShowInFileManager(t *testing.T) {
	f := newFixture(t)
	if err := f.s.ShowInFileManager(); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(f.opened, []string{f.def}) {
		t.Errorf("opened = %v", f.opened)
	}
	SetOpener(f.s, func(string) error { return errors.New("no program") })
	wantCode(t, f.s.ShowInFileManager(), apperr.Storage)
}
