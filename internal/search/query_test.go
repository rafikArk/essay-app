package search

import (
	"reflect"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/library"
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

// service gives a search service on the library of the test.
func (f *fixture) service() *Service {
	s := New()
	s.store = f.st
	close(s.ready)
	return s
}

func (f *fixture) query(text string) SearchResponse {
	f.t.Helper()
	res, err := f.service().Query(SearchQuery{Text: text})
	f.ok(err)
	return res
}

// found gives the ids of the results, in order.
func (f *fixture) found(text string) []int64 {
	f.t.Helper()
	out := []int64{}
	for _, r := range f.query(text).Results {
		out = append(out, r.Sheet.ID)
	}
	return out
}

func (f *fixture) expect(text string, want ...int64) {
	f.t.Helper()
	if got := f.found(text); !slices.Equal(got, want) {
		f.t.Errorf("Query(%q) = %v, want %v", text, got, want)
	}
}

// Long terms use MATCH, and terms of 1 or 2 characters use instr.
func TestQueryTerms(t *testing.T) {
	f := newFixture(t)
	a := f.create("", "The river runs", "قرأت والكتاب مفتوح")
	b := f.create("", "A river of ink", "كَتَبَ به")

	f.expect("RIVER", b, a)
	f.expect("ive", b, a)
	f.expect("iv", b, a)
	f.expect("river runs", a)
	f.expect("runs river", a)
	f.expect("river مفتوح", a) // two blocks
	f.expect("river of", b)    // a long and a short term
	f.expect("of ru")
	f.expect(`"river of"`, b)
	f.expect(`"of river"`)
	f.expect("كتاب", a) // inside a word with a prefix
	f.expect("كتب", b)  // no diacritics in the query
	f.expect("به", b)
	f.expect("absent")
}

// The characters of the FTS5 query language are plain text.
func TestQueryQuoting(t *testing.T) {
	f := newFixture(t)
	a := f.create("", `x AND-y* (z) col:umn ^top + NEAR 100% a_b \slash it's`)
	f.create("", "xyz column")
	for _, text := range []string{"AND-y*", "(z)", "col:umn", "^top", "NEAR", "100%", "a_b", `\slash`, "it's", "+"} {
		f.expect(text, a)
	}
	f.expect("-nothing")
	f.expect("* xyz")
}

func TestQueryEmpty(t *testing.T) {
	f := newFixture(t)
	f.create("Title", "body")
	for _, text := range []string{"", "  ", `""`, "\u064e"} {
		res := f.query(text)
		if res.Results == nil || len(res.Results) != 0 || res.Total != 0 {
			t.Errorf("Query(%q) = %+v", text, res)
		}
	}
}

// Title matches come first. Then the last edited essay comes first. No trashed essay shows.
func TestQueryOrderAndTrash(t *testing.T) {
	f := newFixture(t)
	titled := f.create("Lamp light")
	older := f.create("", "a lamp")
	newer := f.create("", "the lamp")
	gone := f.create("Lamp gone")
	_, err := f.sheets.Trash(gone)
	f.ok(err)

	res := f.query("lamp")
	f.expect("lamp", titled, newer, older)
	if res.Total != 3 || !res.Results[0].TitleMatch || res.Results[1].TitleMatch {
		t.Fatalf("response: %+v", res)
	}
	// An edit changes the order, and the next query sees the new text.
	f.write(older, "a lamp and oil")
	f.expect("lamp", titled, older, newer)
	f.expect("oil", older)

	_, err = f.sheets.Restore(gone)
	f.ok(err)
	f.expect("gone", gone)
}

func TestQueryResult(t *testing.T) {
	f := newFixture(t)
	id := f.create("Stone", "one STONE here", "no match", "two stone", "three stone")
	f.note(id, "stone note")
	res, err := f.st.DB.Exec(`INSERT INTO groups (name, position, created_at, updated_at) VALUES ('Essays', 1, 0, 0)`)
	f.ok(err)
	group, err := res.LastInsertId()
	f.ok(err)
	_, err = f.sheets.Move(id, &group)
	f.ok(err)
	plain := f.create("", "stone")

	got := f.query("Stone here")
	if len(got.Results) != 1 || got.Total != 1 {
		t.Fatalf("response: %+v", got)
	}
	r := got.Results[0]
	sheet, err := f.sheets.Get(id)
	f.ok(err)
	if !reflect.DeepEqual(r.Sheet, sheet.SheetSummary) || r.GroupName != "Essays" || !r.TitleMatch {
		t.Fatalf("result: %+v", r)
	}
	// 5 places match: the title, 3 blocks, and the note.
	want := []Place{
		{Kind: "title", Term: "Stone", Match: "Stone"},
		{Kind: "block", Ref: ref("000000000001"), Term: "Stone", Before: "one ", Match: "STONE", After: " here"},
		{Kind: "block", Ref: ref("000000000003"), Term: "Stone", Before: "two ", Match: "stone"},
	}
	if !reflect.DeepEqual(r.Places, want) || r.MorePlaces != 2 {
		t.Fatalf("places: %+v, more %d", r.Places, r.MorePlaces)
	}
	// The second term gives the place when the first term is not in it.
	got = f.query("note here")
	if p := got.Results[0].Places; len(p) != 2 || p[0].Term != "here" || p[1].Term != "note" || p[1].Kind != "note" {
		t.Fatalf("places: %+v", p)
	}
	if r := f.query("stone").Results[0]; r.Sheet.ID != id || f.query("stone").Results[1].Sheet.ID != plain {
		t.Fatalf("order: %+v", r)
	}
}

func TestQueryLimit(t *testing.T) {
	f := newFixture(t)
	for i := 0; i < maxResults+5; i++ {
		s, err := f.sheets.Create(nil, "en")
		f.ok(err)
		title := "common"
		_, err = f.sheets.UpdateMeta(s.ID, library.MetaPatch{Title: &title})
		f.ok(err)
	}
	res := f.query("common")
	if len(res.Results) != 200 || res.Total != 205 {
		t.Fatalf("results %d, total %d", len(res.Results), res.Total)
	}
}
