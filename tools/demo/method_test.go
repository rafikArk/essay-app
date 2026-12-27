package main

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/doc"
	"essayapp/internal/guide"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

// stored is the method data of a document, as the editor reads it.
type stored struct {
	Attrs struct {
		Outline []struct {
			ID    string  `json:"id"`
			Color *string `json:"color"`
		} `json:"outline"`
		Versions map[string]struct {
			List []*[]*doc.Node `json:"list"`
		} `json:"versions"`
		SetAside []struct {
			Slice struct {
				Content []*doc.Node `json:"content"`
			} `json:"slice"`
			Origin struct {
				PrevBlockID *string `json:"prevBlockId"`
				NextBlockID *string `json:"nextBlockId"`
			} `json:"origin"`
		} `json:"setAside"`
	} `json:"attrs"`
}

// marked gives the text that has the sentenceRef mark with id.
func marked(root *doc.Node, id string) string {
	var b strings.Builder
	doc.Walk(root, func(n *doc.Node) bool {
		for _, m := range n.Marks {
			if m.Type == "sentenceRef" && m.Attrs["id"] == id {
				b.WriteString(n.Text)
			}
		}
		return true
	})
	return b.String()
}

func TestRunMethodData(t *testing.T) {
	lib, res := demo(t)
	service := notes.New()
	notes.Attach(service, lib.Store)
	for _, lang := range langs {
		m, err := loadManifest("testdata/" + lang)
		if err != nil {
			t.Fatal(err)
		}
		want := *essay(&m, "method")
		s := sheet(t, lib, res.IDs[lang]["method"])
		if s.WordTarget == nil || *s.WordTarget != 900 {
			t.Errorf("%s: word target %v", lang, s.WordTarget)
		}
		clean, err := doc.Sanitize(s.DocJSON)
		if err != nil || clean != s.DocJSON {
			t.Errorf("%s: Sanitize changes the document: %v\n%s\n%s", lang, err, s.DocJSON, clean)
		}
		words, chars, err := library.CountDoc(s.DocJSON)
		if err != nil || words != s.WordCount || chars != s.CharCount {
			t.Errorf("%s: counts %d %d, stored %d %d: %v", lang, words, chars, s.WordCount, s.CharCount, err)
		}
		var data stored
		if err := json.Unmarshal([]byte(s.DocJSON), &data); err != nil {
			t.Fatal(err)
		}
		root, err := doc.Parse(s.DocJSON)
		if err != nil {
			t.Fatal(err)
		}
		if len(data.Attrs.Outline) != 2 || data.Attrs.Outline[0].Color == nil || *data.Attrs.Outline[0].Color != "blue" {
			t.Errorf("%s: outline %+v", lang, data.Attrs.Outline)
		}
		blocks := bodyBlocks(root)
		var links []any
		for _, b := range blocks {
			links = append(links, b.Attrs["outlineItem"])
		}
		if !slices.Equal(links[:3], []any{"a1b2c3d4e5f6", "a1b2c3d4e5f6", "b1b2c3d4e5f6"}) {
			t.Errorf("%s: links %v", lang, links)
		}

		ref := res.Sets[lang].RewriteRef
		if got := marked(root, ref); got != want.Versions[0].Sentence {
			t.Errorf("%s: rewriteRef marks %q", lang, got)
		}
		list := data.Attrs.Versions[ref].List
		if len(list) != 3 || list[0] != nil || (*list[1])[0].Text != want.Versions[0].Alternatives[0] {
			t.Errorf("%s: versions %+v", lang, list)
		}

		if len(data.Attrs.SetAside) != 1 {
			t.Fatalf("%s: set-aside %+v", lang, data.Attrs.SetAside)
		}
		aside := data.Attrs.SetAside[0]
		if aside.Slice.Content[0].Content[0].Text != want.SetAside[0].Text ||
			aside.Origin.PrevBlockID == nil || *aside.Origin.PrevBlockID != blocks[1].Attrs["id"] ||
			aside.Origin.NextBlockID == nil {
			t.Errorf("%s: set-aside %+v", lang, aside)
		}

		got, err := service.List(s.ID)
		if err != nil {
			t.Fatal(err)
		}
		if len(got) != 3 {
			t.Fatalf("%s: %d notes", lang, len(got))
		}
		byKind := map[string]notes.Note{}
		for _, n := range got {
			byKind[n.Target.Kind] = n
		}
		sentence, _ := strings.CutPrefix(want.Notes[2].Target, "sentence:")
		if byKind["essay"].Excerpt != want.Notes[0].Text || *byKind["item"].Target.Ref != "a1b2c3d4e5f6" ||
			marked(root, *byKind["sentence"].Target.Ref) != sentence {
			t.Errorf("%s: notes %+v", lang, got)
		}
	}
}

func TestRunVersionsAndGuide(t *testing.T) {
	lib, res := demo(t)
	versions := history.New()
	history.Attach(versions, lib.Store, nil)
	guides := guide.New()
	guide.Attach(guides, lib.Store)
	for _, lang := range langs {
		m, err := loadManifest("testdata/" + lang)
		if err != nil {
			t.Fatal(err)
		}
		want := essay(&m, "history").History
		s := sheet(t, lib, res.IDs[lang]["history"])
		list, err := versions.List(s.ID)
		if err != nil || len(list) != 2 {
			t.Fatalf("%s: versions %+v %v", lang, list, err)
		}
		// The newest comes first.
		auto, named := list[0], list[1]
		if named.Origin != "writer" || named.Name == nil || *named.Name != want.Name ||
			auto.Origin != "before_replace_all" || auto.Name != nil {
			t.Errorf("%s: %+v %+v", lang, named, auto)
		}
		for _, v := range list {
			full, err := versions.Get(v.ID)
			if err != nil {
				t.Fatal(err)
			}
			if has := strings.Contains(full.DocJSON, want.AddParagraph); has != (v.ID == auto.ID) {
				t.Errorf("%s: version %q has the added paragraph: %v", lang, v.Origin, has)
			}
		}
		if !strings.Contains(s.DocJSON, want.AddParagraph) {
			t.Errorf("%s: the essay has no added paragraph", lang)
		}

		g := essay(&m, "guide").Guide
		state, err := guides.Get(res.IDs[lang]["guide"])
		if err != nil {
			t.Fatal(err)
		}
		if !state.Enabled || state.CurrentStep != g.Step || state.StepStates != g.States ||
			state.ReadingList != g.ReadingList {
			t.Errorf("%s: guide %+v", lang, state)
		}
	}
}
