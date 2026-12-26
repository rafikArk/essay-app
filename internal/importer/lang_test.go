package importer

import "testing"

func TestLanguage(t *testing.T) {
	for _, c := range []struct{ text, ui, want string }{
		{"An essay.", "ar", "en"},
		{"هذا مقال.", "en", "ar"},
		// The first word does not decide.
		{"iPhone هو هاتف من شركة", "en", "ar"},
		{"The word قلم means pen.", "ar", "en"},
		{"Ελληνικά кириллица", "ar", "en"},
		{"ab اب", "en", "en"},
		{"ab اب", "ar", "ar"},
		{"2025 ٢٠٢٥ !", "ar", "ar"},
		{"", "en", "en"},
	} {
		if got := Language(c.text, c.ui); got != c.want {
			t.Errorf("Language(%q, %q) = %q, want %q", c.text, c.ui, got, c.want)
		}
	}
}
