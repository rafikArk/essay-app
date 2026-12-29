package libraries

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestParseArgs(t *testing.T) {
	for _, c := range []struct {
		argv []string
		want Args
	}{
		{nil, Args{}},
		{[]string{"--library", "/a"}, Args{Library: "/a"}},
		{[]string{"--library=/a b"}, Args{Library: "/a b"}},
		{[]string{"--create", "--library", "rel"}, Args{Library: "rel", Create: true}},
		{[]string{"--create"}, Args{}},
		{[]string{"--other", "file.md", "--library", "/a", "-x"}, Args{Library: "/a"}},
		{[]string{"--notice-missing", "--create", "--library", "/a"}, Args{Library: "/a"}},
		{[]string{"--notice-failed", "/x", "--notice-reason", "--library"}, Args{}},
	} {
		got, err := ParseArgs(c.argv)
		if err != nil || got != c.want {
			t.Errorf("ParseArgs(%q) = %+v, %v; want %+v", c.argv, got, err, c.want)
		}
	}
	for _, argv := range [][]string{{"--library"}, {"--library="}, {"--library", ""}, {"--library", "--create"}} {
		if _, err := ParseArgs(argv); err == nil {
			t.Errorf("ParseArgs(%q): no error", argv)
		}
	}
}

// startDirs gives the default folder, a folder with a library, and a folder with none.
func startDirs(t *testing.T) (def, lib, empty string) {
	t.Helper()
	root := realDir(t)
	def, lib, empty = filepath.Join(root, "essayapp"), filepath.Join(root, "Novel"), filepath.Join(root, "Empty")
	for _, dir := range []string{lib, empty} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(lib, "library.db"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	return def, lib, empty
}

func withLast(t *testing.T, folder string) *Record {
	t.Helper()
	r := load(t, appDir(t))
	touch(t, r, folder, when)
	return r
}

// One test for each row of the start choice table (contracts/cli.md).
func TestResolveStart(t *testing.T) {
	def, lib, empty := startDirs(t)
	gone := filepath.Join(filepath.Dir(def), "gone")
	missing := func(folder string) StartNotice {
		return StartNotice{Kind: NoticeLastMissing, Name: filepath.Base(folder), Folder: folder}
	}
	none := func() *Record { return load(t, appDir(t)) }
	for _, c := range []struct {
		name string
		args Args
		rec  *Record
		want Start
	}{
		{"no argument, no last", Args{}, none(), Start{Folder: def, Create: true}},
		{"no record", Args{}, nil, Start{Folder: def, Create: true}},
		{"last with a library", Args{}, withLast(t, lib), Start{Folder: lib, fromLast: true}},
		{"last with no library", Args{}, withLast(t, empty), Start{Folder: def, Create: true, Notice: missing(empty)}},
		{"last folder gone", Args{}, withLast(t, gone), Start{Folder: def, Create: true, Notice: missing(gone)}},
		{"last is the default, not there", Args{}, withLast(t, def), Start{Folder: def, Create: true}},
		{"--library with a library", Args{Library: lib}, none(), Start{Folder: lib}},
		{"--library, no library", Args{Library: empty}, none(), Start{Folder: empty, Ask: true}},
		{"--library --create, no library", Args{Library: empty, Create: true}, none(), Start{Folder: empty, Create: true}},
		{"--library --create, a library", Args{Library: lib, Create: true}, none(), Start{Folder: lib, Create: true}},
		{"--library over last", Args{Library: lib}, withLast(t, empty), Start{Folder: lib}},
		{"--library of the default", Args{Library: def}, none(), Start{Folder: def, Create: true}},
	} {
		if got := ResolveStart(c.args, c.rec, def, HasLibrary); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %+v, want %+v", c.name, got, c.want)
		}
	}
}

// "--library, folder does not exist": an error, and nothing made.
func TestResolveStartNoFolder(t *testing.T) {
	def, lib, _ := startDirs(t)
	gone := filepath.Join(filepath.Dir(def), "gone")
	for _, folder := range []string{gone, filepath.Join(lib, "library.db")} {
		for _, create := range []bool{false, true} {
			got := ResolveStart(Args{Library: folder, Create: create}, nil, def, HasLibrary)
			var pathErr *fs.PathError
			if !errors.As(got.Err, &pathErr) || got.Folder != folder || got.Create || got.Ask {
				t.Errorf("%s: got %+v", folder, got)
			}
		}
	}
	if _, err := os.Stat(gone); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("the folder was made: %v", err)
	}
}

func TestResolveStartRelative(t *testing.T) {
	def, lib, _ := startDirs(t)
	wd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(filepath.Dir(lib)); err != nil {
		t.Fatal(err)
	}
	defer os.Chdir(wd)
	if got := ResolveStart(Args{Library: "Novel"}, nil, def, HasLibrary); got.Folder != lib {
		t.Errorf("folder = %q, want %q", got.Folder, lib)
	}
}

// "library there, open fails (not the lock)".
func TestStartFailed(t *testing.T) {
	def, lib, _ := startDirs(t)
	cause := errors.New("damaged")

	got, ok := ResolveStart(Args{}, withLast(t, lib), def, HasLibrary).Fallback(def, cause)
	want := Start{Folder: def, Create: true, Notice: StartNotice{
		Kind: NoticeLastFailed, Name: "Novel", Folder: lib, Reason: "damaged"}}
	if !ok || !reflect.DeepEqual(got, want) {
		t.Errorf("last: got %+v, %v", got, ok)
	}
	// With --library, and for the default library, there is no fallback.
	if _, ok := ResolveStart(Args{Library: lib}, nil, def, HasLibrary).Fallback(def, cause); ok {
		t.Error("--library has a fallback")
	}
	if _, ok := ResolveStart(Args{}, nil, def, HasLibrary).Fallback(def, cause); ok {
		t.Error("the default library has a fallback")
	}
}

func TestNoticeRoundTrip(t *testing.T) {
	folder := filepath.Join(realDir(t), "مقالات ١")
	for _, n := range []StartNotice{
		{},
		{Kind: NoticeLastMissing, Name: "مقالات ١", Folder: folder},
		{Kind: NoticeLastFailed, Name: "مقالات ١", Folder: folder, Reason: "--create: disk fault"},
	} {
		argv := append([]string{"--library", "/a"}, NoticeArgs(n)...)
		if got := ParseNotice(argv); got != n {
			t.Errorf("ParseNotice(%q) = %+v, want %+v", argv, got, n)
		}
		if got, err := ParseArgs(NoticeArgs(n)); err != nil || got != (Args{}) {
			t.Errorf("ParseArgs of a notice = %+v, %v", got, err)
		}
	}
	if got := ParseNotice([]string{"--notice-missing"}); got != (StartNotice{}) {
		t.Errorf("no value: %+v", got)
	}
}
