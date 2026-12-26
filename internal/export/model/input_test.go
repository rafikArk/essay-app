package model

import (
	"path/filepath"
	"testing"

	"essayapp/internal/doc"
)

// The notes-outline inputs hold each part of the 002 data, in the form that the app stores.
func TestMethodInputs(t *testing.T) {
	for _, name := range []string{"notes-outline-en", "notes-outline-ar"} {
		path := filepath.Join(inputs, name+".json")
		sheet, err := ReadSheet(path)
		if err != nil {
			t.Fatal(err)
		}
		if sheet.WordTarget == nil || sheet.Topic == "" {
			t.Errorf("%s: no word target or no topic", name)
		}
		clean, err := doc.Sanitize(sheet.DocJSON)
		if err != nil {
			t.Fatal(err)
		}
		before, err := doc.Refs(sheet.DocJSON)
		if err != nil {
			t.Fatal(err)
		}
		after, err := doc.Refs(clean)
		if err != nil {
			t.Fatal(err)
		}
		if len(after.Items) != 4 || len(after.Sentences) != 3 || len(after.Aliases) != 1 ||
			len(after.Sentences) != len(before.Sentences) {
			t.Errorf("%s: the app changes the ids: %+v", name, after)
		}
		notes, err := ReadNotes(path)
		if err != nil {
			t.Fatal(err)
		}
		kinds := map[string]int{}
		for _, n := range notes {
			kinds[n.Target.Kind]++
			if _, err := doc.SanitizeNote(n.DocJSON); err != nil {
				t.Errorf("%s: note %d: %v", name, n.ID, err)
			}
		}
		if kinds["essay"] != 2 || kinds["item"] != 2 || kinds["sentence"] != 3 {
			t.Errorf("%s: note targets %v", name, kinds)
		}
	}
}
