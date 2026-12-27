package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLoadManifestFixtures(t *testing.T) {
	for _, lang := range []string{"en", "ar"} {
		m, err := loadManifest(filepath.Join("testdata", lang))
		if err != nil {
			t.Fatalf("%s: %v", lang, err)
		}
		if m.Lang != lang || len(m.Essays) != 6 {
			t.Errorf("%s: lang %q, %d essays", lang, m.Lang, len(m.Essays))
		}
	}
}

// broken copies the English fixture, changes its manifest, and gives the error of the load.
func broken(t *testing.T, change func(m *Manifest)) error {
	t.Helper()
	dir := t.TempDir()
	files, err := filepath.Glob(filepath.Join("testdata", "en", "*"))
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		data, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, filepath.Base(file)), data, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	m, err := loadManifest(dir)
	if err != nil {
		t.Fatal(err)
	}
	change(&m)
	data, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "manifest.json"), data, 0o600); err != nil {
		t.Fatal(err)
	}
	_, err = loadManifest(dir)
	return err
}

func essay(m *Manifest, key string) *Essay {
	for i := range m.Essays {
		if m.Essays[i].Key == key {
			return &m.Essays[i]
		}
	}
	return nil
}

func TestLoadManifestRules(t *testing.T) {
	method := func(change func(e *Essay)) func(m *Manifest) {
		return func(m *Manifest) { change(essay(m, "method")) }
	}
	guided := func(change func(g *Guide)) func(m *Manifest) {
		return func(m *Manifest) { change(essay(m, "guide").Guide) }
	}
	cases := []struct {
		name, want string
		change     func(m *Manifest)
	}{
		{"language", "lang", func(m *Manifest) { m.Lang = "fr" }},
		{"search word", "searchWord", func(m *Manifest) { m.SearchWord = "" }},
		{"group parent", "parent", func(m *Manifest) { p := "no"; m.Groups[1].Parent = &p }},
		{"essay group", "group", func(m *Manifest) { p := "no"; essay(m, "method").Group = &p }},
		{"same key", "two times", func(m *Manifest) { essay(m, "trash").Key = "method" }},
		{"missing key", `"history"`, func(m *Manifest) { essay(m, "history").Key = "other" }},
		{"missing file", "absent.md", method(func(e *Essay) { e.File = "absent.md" })},
		{"file path", "file name", method(func(e *Essay) { e.File = "../en/method.md" })},
		{"paragraph index", "out of range", method(func(e *Essay) { e.Outline[0].Paragraphs = []int{3} })},
		{"paragraph two times", "two items", method(func(e *Essay) { e.Outline[1].Paragraphs = []int{0} })},
		{"set-aside index", "out of range", method(func(e *Essay) { e.SetAside[0].AfterParagraph = -1 })},
		{"sentence absent", "0 times", method(func(e *Essay) { e.Versions[0].Sentence = "Not there." })},
		{"sentence two times", "4 times", method(func(e *Essay) { e.Versions[0].Sentence = "er" })},
		{"note sentence", "0 times", method(func(e *Essay) { e.Notes[2].Target = "sentence:Not there." })},
		{"note item", "note target", method(func(e *Essay) { e.Notes[1].Target = "item:zzzzzzzzzzzz" })},
		{"note kind", "note target", method(func(e *Essay) { e.Notes[0].Target = "page" })},
		{"no versions", "versions", method(func(e *Essay) { e.Versions = nil })},
		{"short outline id", "outline id", method(func(e *Essay) { e.Outline[0].ID = "abc" })},
		{"same outline id", "outline id", method(func(e *Essay) { e.Outline[1].ID = e.Outline[0].ID })},
		{"first level", "level", method(func(e *Essay) { e.Outline[0].Level = 2 })},
		{"level jump", "level", method(func(e *Essay) { e.Outline[1].Level = 3 })},
		{"color", "color", method(func(e *Essay) { e.Outline[0].Color = "pink" })},
		{"color of a sub-item", "color", method(func(e *Essay) { e.Outline[1].Color = "red" })},
		{"word target", "target", method(func(e *Essay) { n := 0; e.Target = &n })},
		{"states length", "states", guided(func(g *Guide) { g.States = "ds" })},
		{"no done", "states", guided(func(g *Guide) { g.States = "nnsnnnnnn" })},
		{"no skipped", "states", guided(func(g *Guide) { g.States = "ndnnnnnnn" })},
		{"first step", "step", guided(func(g *Guide) { g.Step = 1 })},
		{"last step", "step", guided(func(g *Guide) { g.Step = 9 })},
		{"history", "history", func(m *Manifest) { essay(m, "history").History = nil }},
		{"guide", "guide", func(m *Manifest) { essay(m, "guide").Guide = nil }},
		{"sample in the library", "sample", func(m *Manifest) { essay(m, "sample").SampleOnly = false }},
	}
	for _, c := range cases {
		err := broken(t, c.change)
		if err == nil || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: got %v, want an error with %q", c.name, err, c.want)
		}
	}
}
