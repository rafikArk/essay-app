package search

import (
	"reflect"
	"strings"
	"testing"
)

func TestParseQuery(t *testing.T) {
	term := func(text, fold string) Term { return Term{Text: text, Fold: fold} }
	cases := []struct {
		in   string
		want []Term
	}{
		{"", nil},
		{"   \t ", nil},
		{"Two  WORDS", []Term{term("Two", "two"), term("WORDS", "words")}},
		{`"a phrase here" word`, []Term{term("a phrase here", "a phrase here"), term("word", "word")}},
		{`ab"cd e"f`, []Term{term("ab", "ab"), term("cd e", "cd e"), term("f", "f")}},
		{`open "to the end`, []Term{term("open", "open"), term("to the end", "to the end")}},
		{`"" "  " x`, []Term{term("x", "x")}},
		// A term of diacritics only is empty after the fold (spec edge case).
		{"\u064e\u0651 \u0640", nil},
		{"كَتَبَ", []Term{term("كَتَبَ", "كتب")}},
		// The stored text has no direction controls, so the query has none.
		{"\u200fكتب\u200e", []Term{term("كتب", "كتب")}},
		{`a*b (c) OR`, []Term{term("a*b", "a*b"), term("(c)", "(c)"), term("OR", "or")}},
	}
	for _, c := range cases {
		if got := ParseQuery(c.in); !reflect.DeepEqual(got, c.want) {
			t.Errorf("ParseQuery(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestSnippet(t *testing.T) {
	long := strings.Repeat("word ", 20) // 100 characters
	cases := []struct {
		name, text, query    string
		before, match, after string
	}{
		{"all", "The quick fox", "QUICK", "The ", "quick", " fox"},
		{"first match", "ab ab", "ab", "", "ab", " ab"},
		{"inside a word", "والكتاب هنا", "كتاب", "وال", "كتاب", " هنا"},
		{"diacritics", "قد كَتَبَ الولد", "كتب", "قد ", "كَتَبَ", " الولد"},
		{"diacritics in the query", "كتب", "كَتَبَ", "", "كتب", ""},
		{"tatweel", "كتـــاب", "كتاب", "", "كتـــاب", ""},
		{"composed hamza", "a \u0627\u0654مل", "\u0623مل", "a ", "\u0627\u0654مل", ""},
		{"cut at a space", long + "needle " + long, "needle", strings.Repeat("word ", 8), "needle", strings.Repeat(" word", 8)},
		{"cut inside a word", "abcdefghij " + long[:35] + "needle", "needle", long[:35], "needle", ""},
		{"no space", strings.Repeat("x", 60) + "needle" + strings.Repeat("y", 60), "needle",
			strings.Repeat("x", 40), "needle", strings.Repeat("y", 40)},
		{"no match", "text", "other", "", "", ""},
	}
	for _, c := range cases {
		before, match, after := Snippet(c.text, ParseQuery(c.query)[0])
		if before != c.before || match != c.match || after != c.after {
			t.Errorf("%s: got %q %q %q, want %q %q %q", c.name, before, match, after, c.before, c.match, c.after)
		}
	}
}

// The diacritics do not count in the length of the context, and no cut splits them from a letter.
func TestSnippetArabicLength(t *testing.T) {
	side := strings.Repeat("بَ", 60)
	before, _, after := Snippet(side+"قلم"+side, ParseQuery("قلم")[0])
	if want := strings.Repeat("بَ", 40); before != want || after != want {
		t.Fatalf("got %q and %q", before, after)
	}
}
