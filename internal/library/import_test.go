package library

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

func importEssay(st *store.Store, groupID *int64, lang, title, docJSON string) (int64, error) {
	var id int64
	err := st.Tx(context.Background(), func(tx *sql.Tx) error {
		var err error
		id, err = CreateImported(tx, groupID, lang, title, docJSON)
		return err
	})
	return id, err
}

func TestCreateImported(t *testing.T) {
	s, st := newSheets(t)
	var groupID int64
	res, err := st.DB.Exec(`INSERT INTO groups (name, position, created_at, updated_at)
		VALUES ('g', 0, 0, 0)`)
	if err == nil {
		groupID, err = res.LastInsertId()
	}
	if err != nil {
		t.Fatal(err)
	}

	body := `{"type":"doc","content":[
		{"type":"heading","attrs":{"level":1},"content":[{"type":"text","text":"Deep work"}]},
		{"type":"paragraph","content":[{"type":"text","text":"One\u200f two"},{"type":"hardBreak"},
			{"type":"text","text":"three"},{"type":"footnote","attrs":{"id":"fnaaaaaaaaaa","text":"not counted"}}]},
		{"type":"paragraph"},
		{"type":"table","content":[{"type":"text","text":"cell"}]}]}`
	id, err := importEssay(st, &groupID, "en", " \u2067Title\u2069 ", body)
	if err != nil {
		t.Fatal(err)
	}
	got := get(t, s, id)
	if got.Title != "Title" || got.Lang != "en" || got.GroupID == nil || *got.GroupID != groupID {
		t.Errorf("sheet %+v", got.SheetSummary)
	}
	// "Deep work" 9, "One two three" 13, "cell" 4, and one for each of the two block ends.
	if got.WordCount != 6 || got.CharCount != 28 || got.Revision != 0 {
		t.Errorf("words %d, chars %d, revision %d", got.WordCount, got.CharCount, got.Revision)
	}
	if strings.ContainsRune(got.DocJSON, '\u200f') || strings.Contains(got.DocJSON, "table") {
		t.Errorf("doc is not clean: %s", got.DocJSON)
	}
	var root struct {
		Content []struct {
			Attrs map[string]any `json:"attrs"`
		} `json:"content"`
	}
	if err := json.Unmarshal([]byte(got.DocJSON), &root); err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	for _, block := range root.Content {
		blockID, _ := block.Attrs["id"].(string)
		if len(blockID) != 12 || seen[blockID] {
			t.Errorf("block id %q", blockID)
		}
		seen[blockID] = true
	}
	plain, excerpt, fold := derived(t, st, id)
	const want = "Deep work\nOne two\nthree\ncell"
	if plain != want || excerpt != want || fold != "title" {
		t.Errorf("plain %q, excerpt %q, fold %q", plain, excerpt, fold)
	}
}

func TestCreateImportedCutsTitle(t *testing.T) {
	s, st := newSheets(t)
	id, err := importEssay(st, nil, "ar", strings.Repeat("م", maxTitle+1), emptyDoc)
	if err != nil {
		t.Fatal(err)
	}
	if got := get(t, s, id); utf8.RuneCountInString(got.Title) != maxTitle || got.GroupID != nil {
		t.Errorf("title of %d characters", utf8.RuneCountInString(got.Title))
	}
}

func TestCreateImportedRejects(t *testing.T) {
	_, st := newSheets(t)
	missing := int64(99)
	for name, c := range map[string]struct {
		group     *int64
		lang, doc string
		want      apperr.Code
	}{
		"language": {nil, "fr", emptyDoc, apperr.InvalidInput},
		"group":    {&missing, "en", emptyDoc, apperr.NotFound},
		"document": {nil, "en", "{", apperr.InvalidInput},
	} {
		_, err := importEssay(st, c.group, c.lang, "t", c.doc)
		var app *apperr.Error
		if !errors.As(err, &app) || app.Code != c.want {
			t.Errorf("%s: got %v, want %s", name, err, c.want)
		}
	}
}

// The cases are the cases of frontend/src/lib/text/counts.test.ts.
func TestCountText(t *testing.T) {
	data, err := os.ReadFile("../../testdata/text/wordcount.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Name, Text   string
		Words, Chars int
	}
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no cases")
	}
	for _, c := range cases {
		if words, chars := countText(c.Text); words != c.Words || chars != c.Chars {
			t.Errorf("%s: %d words and %d chars, want %d and %d", c.Name, words, chars, c.Words, c.Chars)
		}
	}
}
