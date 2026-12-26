package library

import (
	"encoding/json"
	"path/filepath"
	"reflect"
	"testing"
)

// The two sample essays of story 1 (spec.md, "Independent Test").
var samples = []struct{ lang, title, topic, doc string }{
	{"en", "On patience", "Why does patience matter?", `{"type":"doc","content":[
		{"type":"heading","attrs":{"id":"aaaaaaaaaaa1","level":1},"content":[{"type":"text","text":"Patience"}]},
		{"type":"paragraph","attrs":{"id":"aaaaaaaaaaa2"},"content":[
			{"type":"text","text":"The word “"},
			{"type":"text","marks":[{"type":"foreignTerm","attrs":{"lang":"ar"}}],"text":"صبر"},
			{"type":"text","text":"”. It <b> & "},
			{"type":"text","marks":[{"type":"bold"},{"type":"link","attrs":{"href":"https://example.org/?a=1&b=2"}}],"text":"more"},
			{"type":"footnote","attrs":{"id":"f1","text":"A note."}},
			{"type":"hardBreak"},
			{"type":"text","text":"End."}]},
		{"type":"orderedList","attrs":{"id":"aaaaaaaaaaa3","start":3},"content":[
			{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"three"}]}]}]},
		{"type":"taskList","attrs":{"id":"aaaaaaaaaaa4"},"content":[
			{"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph","content":[{"type":"text","text":"done"}]}]}]}]}`},
	{"ar", "في الصبر", "لماذا الصَّبْرُ مهم؟", `{"type":"doc","content":[
		{"type":"paragraph","attrs":{"id":"bbbbbbbbbbb1"},"content":[
			{"type":"text","text":"كلمة «"},
			{"type":"text","marks":[{"type":"foreignTerm","attrs":{"lang":"en"}}],"text":"patience"},
			{"type":"text","text":"» مهمّة."}]},
		{"type":"blockquote","attrs":{"id":"bbbbbbbbbbb2"},"content":[
			{"type":"paragraph","content":[{"type":"text","marks":[{"type":"highlight"}],"text":"اقتباس"}]}]}]}`},
}

func decode(t *testing.T, docJSON string) any {
	t.Helper()
	var v any
	if err := json.Unmarshal([]byte(docJSON), &v); err != nil {
		t.Fatal(err)
	}
	return v
}

func TestReopen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	s, st := openSheets(t, path)
	want := make([]Sheet, len(samples))
	for i, sample := range samples {
		sheet := create(t, s, sample.lang)
		if _, err := s.UpdateMeta(sheet.ID, MetaPatch{Title: &sample.title, Topic: &sample.topic}); err != nil {
			t.Fatal(err)
		}
		if _, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: sample.doc, WordCount: 10, CharCount: 50}); err != nil {
			t.Fatal(err)
		}
		want[i] = get(t, s, sheet.ID)
		if !reflect.DeepEqual(decode(t, want[i].DocJSON), decode(t, sample.doc)) {
			t.Fatalf("the save changed the document: %s", want[i].DocJSON)
		}
		if want[i].Title != sample.title || want[i].Topic != sample.topic || want[i].Lang != sample.lang {
			t.Fatalf("sheet = %+v", want[i])
		}
	}

	for cycle := 1; cycle <= 20; cycle++ {
		if err := st.Close(); err != nil {
			t.Fatal(err)
		}
		s, st = openSheets(t, path)
		for i := range want {
			got := get(t, s, want[i].ID)
			if !reflect.DeepEqual(got, want[i]) {
				t.Fatalf("cycle %d: got %+v, want %+v", cycle, got, want[i])
			}
			// The writer continues: a save of the loaded text does not change it.
			res, err := s.SaveContent(SaveRequest{ID: got.ID, BaseRevision: got.Revision,
				DocJSON: got.DocJSON, WordCount: got.WordCount, CharCount: got.CharCount})
			if err != nil {
				t.Fatal(err)
			}
			want[i].Revision, want[i].UpdatedAt = res.Revision, res.UpdatedAt
		}
	}
}
