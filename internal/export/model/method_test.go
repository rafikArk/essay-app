package model

import (
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/library"
	"essayapp/internal/notes"
)

const inputDir = "../../../testdata/export/input/"

func buildRef(t *testing.T, name string, opts Options) Document {
	t.Helper()
	sheet, err := ReadSheet(inputDir + name + ".json")
	if err != nil {
		t.Fatal(err)
	}
	list, err := ReadNotes(inputDir + name + ".json")
	if err != nil {
		t.Fatal(err)
	}
	d, err := Build(sheet, list, opts)
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func labels(d Document) []string {
	var out []string
	for _, n := range d.Notes {
		out = append(out, n.Label)
	}
	return out
}

func TestOutlineAndNotes(t *testing.T) {
	d := buildRef(t, "notes-outline-en", Options{Outline: true, Notes: true})
	if d.Outline == nil || d.Outline.Topic != "How a writer keeps attention" {
		t.Fatalf("outline %+v", d.Outline)
	}
	want := []OutlineItem{{"Practice is the base", 1}, {"Sessions stay short", 2}, {"Rest matters", 1}, {"Sleep before a hard task", 2}}
	if !reflect.DeepEqual(d.Outline.Items, want) {
		t.Errorf("items %+v", d.Outline.Items)
	}
	// Notes come in the order of created_at, not in the order of the file.
	for i := 1; i < len(d.Notes); i++ {
		if len(d.Notes[i].Blocks) == 0 {
			t.Errorf("note %d has no text", i)
		}
	}
	if got := labels(d); len(got) == 0 || got[0] != "Essay" {
		t.Errorf("labels %q", got)
	}
}

func TestOptionsOff(t *testing.T) {
	d := buildRef(t, "notes-outline-en", Options{})
	if d.Outline != nil || d.Notes != nil || d.Sections() != nil {
		t.Errorf("sections with options off: %+v %+v", d.Outline, d.Notes)
	}
}

// FR-022: no versions, set-aside material, word target, or guide data.
func TestNoPrivateData(t *testing.T) {
	for _, name := range []string{"notes-outline-en", "notes-outline-ar"} {
		d := buildRef(t, name, Options{Outline: true, Notes: true})
		dump := Dump(d) + Dump(Document{Blocks: d.Sections()}) + strings.Join(labels(d), "\n")
		for _, bad := range []string{"VERSION-", "SET-ASIDE", "4321"} {
			if strings.Contains(dump, bad) {
				t.Errorf("%s: the model has %q", name, bad)
			}
		}
	}
}

const methodDoc = `{"type":"doc","attrs":{
"outline":[{"id":"item00000001","text":"","level":1},{"id":"item00000002","text":"Two","level":2}],
"versions":{"sent00000001":{"list":[null],"aliases":["sent00000009"]}},
"setAside":[{"slice":{"content":[{"type":"paragraph","content":[{"type":"text","text":"gone","marks":[{"type":"sentenceRef","attrs":{"id":"sent00000003"}}]}]}]}}]},
"content":[{"type":"paragraph","content":[
{"type":"text","text":"One ","marks":[{"type":"sentenceRef","attrs":{"id":"sent00000001"}}]},
{"type":"text","text":"bold","marks":[{"type":"bold"},{"type":"sentenceRef","attrs":{"id":"sent00000001"}}]},
{"type":"footnote","attrs":{"text":"f"}},
{"type":"text","text":".","marks":[{"type":"sentenceRef","attrs":{"id":"sent00000001"}}]}]}]}`

func TestLabels(t *testing.T) {
	note := func(id int64, kind, ref, text string) notes.Note {
		n := notes.Note{ID: id, CreatedAt: id, Target: notes.Target{Kind: kind},
			DocJSON: `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"` + text + `"}]}]}`}
		if ref != "" {
			n.Target.Ref = &ref
		}
		return n
	}
	empty := notes.Note{ID: 9, Target: notes.Target{Kind: "essay"}, DocJSON: `{"type":"doc","content":[{"type":"paragraph"}]}`}
	list := []notes.Note{
		note(1, "sentence", "sent00000001", "a"),
		note(2, "sentence", "sent00000009", "b"),
		note(3, "sentence", "sent00000003", "c"),
		note(4, "item", "item00000002", "d"),
		note(5, "item", "item00000001", "e"),
		note(6, "item", "item00000007", "f"),
		empty,
	}
	for lang, want := range map[string][]string{
		"en": {"One bold.", "One bold.", "Essay", "Two", "(no text)", "Essay"},
		"ar": {"One bold.", "One bold.", "المقال", "Two", "(بلا نص)", "المقال"},
	} {
		sheet := library.Sheet{DocJSON: methodDoc}
		sheet.Lang = lang
		d, err := Build(sheet, list, Options{Outline: true, Notes: true})
		if err != nil {
			t.Fatal(err)
		}
		if got := labels(d); !reflect.DeepEqual(got, want) {
			t.Errorf("%s: labels %q, want %q", lang, got, want)
		}
		if d.Outline.Items[0].Text != want[4] {
			t.Errorf("%s: item %q", lang, d.Outline.Items[0].Text)
		}
	}
}

func TestSections(t *testing.T) {
	d := Document{Lang: "en", Dir: "ltr",
		Outline: &Outline{Topic: "T", Items: []OutlineItem{{"a", 1}, {"b", 3}, {"c", 2}, {"d", 1}}},
		Notes:   []Note{{Label: "Essay", Blocks: []Block{{Kind: Paragraph, Inlines: []Inline{{Kind: Text, Text: "n"}}}}}}}
	got := d.Sections()
	var kinds []string
	for _, b := range got {
		kinds = append(kinds, b.Kind)
	}
	if want := []string{Heading, Paragraph, Bullet, Heading, Paragraph, Paragraph}; !reflect.DeepEqual(kinds, want) {
		t.Fatalf("kinds %q", kinds)
	}
	list := got[2].Children
	if len(list) != 2 || len(list[0].Children) != 2 || len(list[0].Children[1].Children) != 2 {
		t.Errorf("nesting %+v", list)
	}
	if got[4].Inlines[0].Marks != Bold {
		t.Errorf("the label is not bold")
	}
}
