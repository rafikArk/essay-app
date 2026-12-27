package main

// The content checklist of specs/007-app-tour/contracts/demo.md, on the real content.

import (
	"errors"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"unicode"

	"essayapp/internal/doc"
	"essayapp/internal/store"
	"essayapp/internal/textfold"
)

// contentLangs gives the languages that have content. English content must be present.
func contentLangs(t *testing.T) []string {
	t.Helper()
	var out []string
	for _, lang := range langs {
		_, err := os.Stat(filepath.Join("content", lang))
		switch {
		case err == nil:
			out = append(out, lang)
		case !errors.Is(err, fs.ErrNotExist) || lang == "en":
			t.Fatal(err)
		}
	}
	return out
}

// eachContent seeds the content of each language into its own scratch library.
func eachContent(t *testing.T, check func(t *testing.T, c content)) {
	for _, lang := range contentLangs(t) {
		t.Run(lang, func(t *testing.T) {
			folder := filepath.Join("content", lang)
			m, err := loadManifest(folder)
			if err != nil {
				t.Fatal(err)
			}
			if m.Lang != lang {
				t.Fatalf("lang is %q", m.Lang)
			}
			st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { st.Close() })
			src := source{dir: folder, Manifest: m}
			res, err := seed(st, []source{src})
			if err != nil {
				t.Fatal(err)
			}
			check(t, content{src: src, st: st, ids: res.IDs[lang]})
		})
	}
}

type content struct {
	src source
	st  *store.Store
	ids map[string]int64
}

func (c content) essay(key string) Essay {
	i := slices.IndexFunc(c.src.Essays, func(e Essay) bool { return e.Key == key })
	return c.src.Essays[i]
}

// read gives the title and the parsed document of a library essay.
func (c content) read(t *testing.T, key string) (title string, root *doc.Node) {
	t.Helper()
	sheet, err := newSeeder(c.st).sheets.Get(c.ids[key])
	if err != nil {
		t.Fatal(err)
	}
	root, err = doc.Parse(sheet.DocJSON)
	if err != nil {
		t.Fatal(err)
	}
	return sheet.Title, root
}

// plainText gives the body text of a document with one line for each textblock.
func plainText(root *doc.Node) string {
	var b strings.Builder
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type == "paragraph" || n.Type == "heading" {
			b.WriteByte('\n')
		}
		b.WriteString(inlineText(n))
		return true
	})
	return b.String()
}

func TestContentLibrary(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		nested := false
		for _, g := range c.src.Groups {
			nested = nested || g.Parent != nil
			if g.Color == "" || g.Color == "none" || g.Icon == "" {
				t.Errorf("group %q needs a color and an icon", g.Key)
			}
		}
		if !nested {
			t.Error("no nested group")
		}
		starred, trashed := 0, 0
		for _, e := range c.src.Essays {
			if e.Starred && !e.Trashed {
				starred++
			}
			if e.Trashed {
				trashed++
			}
		}
		if starred != 1 || trashed != 1 {
			t.Errorf("%d starred and %d trashed essays, want 1 and 1", starred, trashed)
		}
	})
}

func TestContentWriting(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		title, root := c.read(t, "writing")
		if title == "" || c.essay("writing").Topic == "" {
			t.Error("no title or no topic")
		}
		own, other := unicode.Latin, unicode.Arabic
		if c.src.Lang == "ar" {
			own, other = other, own
		}
		isOther := func(r rune) bool { return unicode.Is(other, r) }

		nodes, marks := map[string]int{}, map[string]bool{}
		link, run := false, false
		doc.Walk(root, func(n *doc.Node) bool {
			nodes[n.Type]++
			foreign := false
			for _, m := range n.Marks {
				marks[m.Type] = true
				foreign = foreign || m.Type == "foreignTerm"
				link = link || (m.Type == "link" && m.Attrs["href"] == "https://example.org/")
			}
			run = run || (!foreign && strings.ContainsFunc(n.Text, isOther))
			return true
		})
		for _, typ := range []string{"paragraph", "heading", "blockquote", "bulletList", "orderedList", "taskList", "hardBreak"} {
			if nodes[typ] == 0 {
				t.Errorf("no %s", typ)
			}
		}
		if nodes["footnote"] < 2 {
			t.Errorf("%d footnotes, want 2 or more", nodes["footnote"])
		}
		for _, mark := range []string{"bold", "italic", "strike", "highlight", "link", "foreignTerm"} {
			if !marks[mark] {
				t.Errorf("no %s mark", mark)
			}
		}
		if !link {
			t.Error("no link to https://example.org/")
		}
		if !run {
			t.Error("no run of the other script")
		}
		checkSpeller(t, c.src.Lang, plainText(root), own)
	})
}

// checkSpeller needs one word that the speller of the language marks. It skips with no enchant.
func checkSpeller(t *testing.T, lang, text string, script *unicode.RangeTable) {
	t.Helper()
	speller, err := exec.LookPath("enchant-2")
	if err != nil {
		t.Log("no enchant-2, so no speller check")
		return
	}
	words := strings.FieldsFunc(text, func(r rune) bool {
		return !(unicode.Is(script, r) && unicode.IsLetter(r)) && !unicode.Is(unicode.Mn, r)
	})
	dictionary := map[string]string{"en": "en_US", "ar": "ar"}[lang]
	cmd := exec.Command(speller, "-l", "-d", dictionary)
	cmd.Stdin = strings.NewReader(strings.Join(words, "\n") + "\n")
	out, err := cmd.Output()
	if err != nil {
		t.Logf("no %s dictionary, so no speller check: %v", dictionary, err)
		return
	}
	if len(strings.TrimSpace(string(out))) == 0 {
		t.Error("the speller marks no word")
	}
}

func TestContentMethod(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		e := c.essay("method")
		sections, linked := 0, false
		for _, item := range e.Outline {
			if item.Level == 1 && item.Color != "" {
				sections++
			}
			linked = linked || len(item.Paragraphs) > 0
		}
		if n := len(e.Outline); n < 10 || n > 15 {
			t.Errorf("%d outline items, want 10 to 15", n)
		}
		if sections < 3 || !linked || e.Target == nil || len(e.SetAside) == 0 {
			t.Errorf("%d sections with colors, linked %v, target %v, %d set aside", sections, linked, e.Target, len(e.SetAside))
		}
		if len(e.Versions) == 0 || len(e.Versions[0].Alternatives) != 2 {
			t.Error("versions[0] must have 3 versions")
		}
		for _, kind := range []string{noteEssay, noteItem, noteSentence} {
			if !slices.ContainsFunc(e.Notes, func(n Note) bool { return strings.HasPrefix(n.Target, kind) }) {
				t.Errorf("no note with the target %q", kind)
			}
		}
	})
}

func TestContentHistoryAndSearch(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		for _, origin := range []string{"writer", "before_replace_all"} {
			var n int
			err := c.st.DB.QueryRow(`SELECT count(*) FROM essay_versions WHERE sheet_id = ? AND origin = ?`,
				c.ids["history"], origin).Scan(&n)
			if err != nil || n != 1 {
				t.Errorf("%d versions with the origin %s: %v", n, origin, err)
			}
		}
		if c.essay("history").History.Name == "" {
			t.Error("the named version has no name")
		}

		word := textfold.FoldSearch(c.src.SearchWord)
		holds := func(text string) bool { return strings.Contains(textfold.FoldSearch(text), word) }
		others, method := 0, false
		for _, e := range c.src.Essays {
			if e.Trashed || e.SampleOnly {
				continue
			}
			title, root := c.read(t, e.Key)
			switch found := holds(title + "\n" + plainText(root)); {
			case e.Key == "history" && !found:
				t.Errorf("the history essay does not hold %q", c.src.SearchWord)
			case e.Key != "history" && found:
				others++
			}
			for _, item := range e.Outline {
				method = method || holds(item.Text)
			}
			for _, note := range e.Notes {
				method = method || holds(note.Text)
			}
		}
		if others == 0 || !method {
			t.Errorf("%q: %d other essays, in the outline or a note: %v", c.src.SearchWord, others, method)
		}
	})
}

func TestContentSamples(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		dir := t.TempDir()
		if err := writeSamples(dir, c.src); err != nil {
			t.Fatal(err)
		}
		var paths []string
		for _, format := range sampleFormats {
			paths = append(paths, filepath.Join(dir, sampleKey+"."+format))
		}
		st, err := store.Open(filepath.Join(t.TempDir(), "scratch.db"))
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { st.Close() })
		report, err := newSeeder(st).importer.ImportPaths(paths, nil, c.src.Lang)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range report.Files {
			if !f.OK {
				t.Errorf("%s does not import: %s", f.Name, f.Error)
			}
		}
	})
}

func TestContentGuide(t *testing.T) {
	eachContent(t, func(t *testing.T, c content) {
		// loadManifest checks the step and the states.
		if c.essay("guide").Guide.ReadingList == "" {
			t.Error("no reading list")
		}
	})
}
