package textfold

import (
	"encoding/json"
	"os"
	"slices"
	"testing"
)

// The TypeScript fold uses the same vectors.
func TestFoldSearch(t *testing.T) {
	data, err := os.ReadFile("../../testdata/text/fold-search.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct{ Name, Lang, In, Out string }
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	count := map[string]int{}
	for _, c := range cases {
		count[c.Lang]++
		if got := FoldSearch(c.In); got != c.Out {
			t.Errorf("%s: FoldSearch(%q) = %q, want %q", c.Name, c.In, got, c.Out)
		}
		if got := FoldSearch(c.Out); got != c.Out {
			t.Errorf("%s: FoldSearch is not idempotent for %q: %q", c.Name, c.Out, got)
		}
	}
	for _, lang := range []string{"en", "ar"} {
		if count[lang] < 30 {
			t.Errorf("%d vectors for %s, want 30 or more", count[lang], lang)
		}
	}
}

func TestFoldMap(t *testing.T) {
	search := Options{IgnoreDiacritics: true}
	for _, c := range []struct {
		name, in   string
		o          Options
		out        string
		start, end []int // one value for each folded byte
	}{
		{"empty", "", search, "", nil, nil},
		{"case", "Ab", search, "ab", []int{0, 1}, []int{1, 2}},
		// U+212A has 3 bytes, and it folds to 1 byte.
		{"shorter fold", "\u212Aa", search, "ka", []int{0, 3}, []int{3, 4}},
		// The fatha after beh is inside the cluster of beh.
		{"trailing diacritic", "ب\u064E", search, "ب", []int{0, 0}, []int{4, 4}},
		{"leading diacritic", "\u064Eb", search, "b", []int{2}, []int{3}},
		{"tatweel joins the letter before it", "a\u0640b", search, "ab", []int{0, 3}, []int{3, 4}},
		{"composition", "\u0627\u0654", search, "\u0623", []int{0, 0}, []int{4, 4}},
		{"kept diacritic", "ب\u064E", Options{}, "ب\u064E", []int{0, 0, 0, 0}, []int{4, 4, 4, 4}},
		{"match case", "Ab\u064E", Options{MatchCase: true, IgnoreDiacritics: true}, "Ab", []int{0, 1}, []int{1, 4}},
		{"composition with kept diacritics", "\u0627\u0654", Options{MatchCase: true}, "\u0623", []int{0, 0}, []int{4, 4}},
	} {
		out, start, end := FoldMap(c.in, c.o)
		if out != c.out || !slices.Equal(start, c.start) || !slices.Equal(end, c.end) {
			t.Errorf("%s: FoldMap(%q) = %q %v %v, want %q %v %v", c.name, c.in, out, start, end, c.out, c.start, c.end)
		}
	}
}
