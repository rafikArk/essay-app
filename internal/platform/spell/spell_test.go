package spell

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"essayapp/internal/apperr"
)

func TestSearchDirs(t *testing.T) {
	tests := []struct {
		env  map[string]string
		user string
	}{
		{map[string]string{"HOME": "/home/w"}, "/home/w/.local/share/hunspell"},
		{map[string]string{"HOME": "/home/w", "XDG_DATA_HOME": "/data"}, "/data/hunspell"},
	}
	for _, test := range tests {
		got := searchDirs(func(name string) string { return test.env[name] })
		want := []string{"/usr/share/hunspell", "/usr/share/myspell", "/usr/share/myspell/dicts", test.user}
		if !slices.Equal(got, want) {
			t.Errorf("searchDirs(%v) = %v, want %v", test.env, got, want)
		}
	}
}

func TestService(t *testing.T) {
	empty, full := t.TempDir(), t.TempDir()
	if err := os.WriteFile(filepath.Join(full, "en_US.dic"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	var applied []string
	s := &Service{dirs: []string{empty, full}, apply: func(d string) { applied = append(applied, d) }}

	tests := []struct {
		call func(string) (SpellStatus, error)
		lang string
		want SpellStatus
	}{
		{s.SetLanguage, "en", SpellStatus{"en", "en_US", true}},
		{s.SetLanguage, "ar", SpellStatus{"ar", "ar", false}},
		{s.Status, "en", SpellStatus{"en", "en_US", true}},
	}
	for _, test := range tests {
		got, err := test.call(test.lang)
		if err != nil || got != test.want {
			t.Errorf("%s: got %+v, %v, want %+v", test.lang, got, err, test.want)
		}
	}
	// The list changes for a missing dictionary too. Status changes nothing.
	if want := []string{"en_US", "ar"}; !slices.Equal(applied, want) {
		t.Errorf("applied %v, want %v", applied, want)
	}

	_, err := s.SetLanguage("fr")
	if e := apperr.From(err); e == nil || e.(*apperr.Error).Code != apperr.InvalidInput {
		t.Errorf("SetLanguage(fr): %v", err)
	}
}
