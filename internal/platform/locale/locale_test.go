package locale

import (
	"errors"
	"testing"
)

func TestLookup(t *testing.T) {
	display := func(languages ...string) func() ([]string, error) {
		return func() ([]string, error) { return languages, nil }
	}
	failed := func() ([]string, error) { return nil, errors.New("no API") }
	cases := []struct {
		name, key, value string
		display          func() ([]string, error)
		want             string
	}{
		{"first display language", "LANG", "", display("ar-EG", "en-US"), "ar-EG"},
		{"the variable wins", "LANG", "en_US.UTF-8", display("ar-EG"), "en_US.UTF-8"},
		{"only LANG gets the display language", "LC_ALL", "", display("ar-EG"), ""},
		{"no display language", "LANG", "", display(), ""},
		{"error", "LANG", "", failed, ""},
		{"no source, as on Linux", "LANG", "", nil, ""},
	}
	for _, c := range cases {
		got := lookup(c.key, func(string) string { return c.value }, c.display)
		if got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}
