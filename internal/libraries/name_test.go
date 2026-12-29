package libraries

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"essayapp/internal/apperr"
)

func TestCheckName(t *testing.T) {
	for _, name := range []string{
		"Novel", "رواية", "مقالات ٢٠٢٦", "my.essays", " Novel", ".hidden", "COM0", "COM10",
		"CONsole", "a CON", strings.Repeat("a", 255),
		strings.Repeat("م", 127), // 254 bytes
	} {
		if err := CheckName(name); err != nil {
			t.Errorf("%q: got %v, want no error", name, err)
		}
	}
	for _, name := range []string{
		"", "   ", ".", "..", "a/b", `a\b`, "a:b", "a*b", "a?b", `a"b`, "a<b", "a>b", "a|b",
		"a\x00b", "a\nb", "a\x7fb", "a\u0085b", "Novel ", "Novel.", "رواية.",
		"CON", "con", "Prn", "AUX", "nul", "COM1", "com9", "LPT1", "LPT9", "CON.txt", "nul .md",
		strings.Repeat("a", 256), strings.Repeat("م", 128), "a\xffb",
	} {
		var got *apperr.Error
		if err := CheckName(name); !errors.As(err, &got) || got.Code != apperr.InvalidInput || got.Detail != "name" {
			t.Errorf("%q: got %v, want invalid_input name", name, err)
		}
	}
}

func TestCanonical(t *testing.T) {
	// The temporary folder can be behind a link.
	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	real := filepath.Join(root, "drive", "رواية")
	if err := os.MkdirAll(real, 0o700); err != nil {
		t.Fatal(err)
	}
	check := func(path, want string) {
		t.Helper()
		if got, err := Canonical(path); err != nil || got != want {
			t.Errorf("%q: got %q, %v, want %q", path, got, err, want)
		}
	}
	sep := string(filepath.Separator)
	check(real, real)
	check(real+sep, real)
	check(filepath.Join(root, "drive")+sep+"."+sep+"رواية", real)

	// A missing path stays as it is.
	missing := filepath.Join(root, "gone", "Novel")
	check(missing, missing)

	// A relative path starts at the working folder.
	work, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(root); err != nil {
		t.Fatal(err)
	}
	defer os.Chdir(work)
	check(filepath.Join("drive", "رواية"), real)

	link := filepath.Join(root, "link")
	if err := os.Symlink(filepath.Join(root, "drive"), link); err != nil {
		if runtime.GOOS == "windows" {
			t.Skip("Windows needs a right to make a link")
		}
		t.Fatal(err)
	}
	check(link, filepath.Join(root, "drive"))
	check(filepath.Join(link, "رواية"), real)
	// The nearest parent that exists goes through the link.
	check(filepath.Join(link, "gone", "Novel"), filepath.Join(root, "drive", "gone", "Novel"))
}
