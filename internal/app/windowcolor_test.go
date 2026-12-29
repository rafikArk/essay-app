package app

import (
	"fmt"
	"os"
	"regexp"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/options"
)

// The window color is the page color of themes.css (009 T062).
func TestWindowColor(t *testing.T) {
	css, err := os.ReadFile("../../frontend/src/lib/styles/themes.css")
	if err != nil {
		t.Fatal(err)
	}
	// The light value comes first in the file.
	found := regexp.MustCompile(`--color-surface-page: #([0-9a-f]{6});`).FindAllStringSubmatch(string(css), -1)
	if len(found) != 2 {
		t.Fatalf("page colors = %v", found)
	}
	hex := func(c *options.RGBA) string { return fmt.Sprintf("%02x%02x%02x", c.R, c.G, c.B) }
	light, dark := found[0][1], found[1][1]
	for _, c := range []struct{ theme, scheme, want string }{
		{"light", "dark", light},
		{"dark", "light", dark},
		{"system", "dark", dark},
		{"system", "light", light},
		{"system", "unknown", light},
		{"", "dark", dark},
	} {
		got := WindowColor(c.theme, c.scheme)
		if hex(got) != c.want || got.A != 255 {
			t.Errorf("WindowColor(%q, %q) = %+v, want #%s", c.theme, c.scheme, *got, c.want)
		}
	}
}
