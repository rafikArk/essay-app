package app

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"essayapp/internal/libraries"
)

func TestInstanceID(t *testing.T) {
	def := filepath.Join(string(filepath.Separator), "home", "w", ".local", "share", "essayapp")
	other := filepath.Join(string(filepath.Separator), "src", "build", "demo", "data", "essayapp")
	suffixed := func(dir string) string {
		if runtime.GOOS == "windows" {
			dir = strings.ToLower(dir)
		}
		sum := sha256.Sum256([]byte(dir))
		return "essayapp-" + hex.EncodeToString(sum[:])[:8]
	}
	windows := `C:\Users\w\build\demo\data\essayapp`
	sep := string(filepath.Separator)
	for _, c := range []struct{ name, dataDir, want string }{
		{"default folder", def, "essayapp"},
		{"default folder with separator", def + sep, "essayapp"},
		{"other folder", other, suffixed(other)},
		{"other folder with separator", other + sep, suffixed(other)},
		{"windows path", windows, suffixed(filepath.Clean(windows))},
	} {
		if got := InstanceID(c.dataDir, def); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
	if got := InstanceID(def, def+sep); got != "essayapp" {
		t.Errorf("default with separator: got %q", got)
	}
}

// The callers give canonical paths, so a link and its target have one id.
func TestInstanceIDThroughLink(t *testing.T) {
	root := t.TempDir()
	def := filepath.Join(root, "essayapp")
	novel := filepath.Join(root, "Novel")
	for _, dir := range []string{def, novel} {
		if err := os.Mkdir(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	links := map[string]string{novel: filepath.Join(root, "novel-link"), def: filepath.Join(root, "default-link")}
	for target, link := range links {
		if err := os.Symlink(target, link); err != nil {
			if runtime.GOOS == "windows" {
				t.Skip("Windows needs a right to make a link")
			}
			t.Fatal(err)
		}
	}
	id := func(dir string) string {
		t.Helper()
		got, err := libraries.Canonical(dir)
		if err != nil {
			t.Fatal(err)
		}
		canonicalDef, err := libraries.Canonical(def)
		if err != nil {
			t.Fatal(err)
		}
		return InstanceID(got, canonicalDef)
	}
	if got, want := id(links[novel]), id(novel); got != want || want == "essayapp" {
		t.Errorf("link: got %q, target %q", got, want)
	}
	if got := id(links[def]); got != "essayapp" {
		t.Errorf("link to the default folder: got %q", got)
	}
}

// Windows ignores the case of file names, so the id and the default folder do too.
func TestInstanceIDFoldCase(t *testing.T) {
	def := filepath.Join("data", "essayapp")
	upper, lower := filepath.Join("Data", "Novel"), filepath.Join("data", "novel")
	if got, want := instanceID(upper, def, true), instanceID(lower, def, true); got != want {
		t.Errorf("fold: %q and %q", got, want)
	}
	if got := instanceID(filepath.Join("Data", "EssayApp"), def, true); got != "essayapp" {
		t.Errorf("fold: default folder got %q", got)
	}
	if instanceID(upper, def, false) == instanceID(lower, def, false) {
		t.Error("with case, two folders must have two ids")
	}
}
