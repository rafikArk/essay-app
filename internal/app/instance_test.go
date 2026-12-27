package app

import (
	"crypto/sha256"
	"encoding/hex"
	"path/filepath"
	"testing"
)

func TestInstanceID(t *testing.T) {
	def := filepath.Join(string(filepath.Separator), "home", "w", ".local", "share", "essayapp")
	other := filepath.Join(string(filepath.Separator), "src", "build", "demo", "data", "essayapp")
	suffixed := func(dir string) string {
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
