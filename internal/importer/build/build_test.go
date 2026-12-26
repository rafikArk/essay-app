package build

import (
	"encoding/json"
	"regexp"
	"testing"

	"essayapp/internal/doc"
)

func asJSON(t *testing.T, n any) string {
	t.Helper()
	data, err := json.Marshal(n)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestNodes(t *testing.T) {
	got := asJSON(t, Doc(
		Heading(2, Text("H")),
		Paragraph(Text("a", Bold(), Italic(), Strike(), Highlight()), HardBreak(),
			Text("b", Link("https://x.y"), ForeignTerm("ar")), Text("")),
		Blockquote(Paragraph()),
		BulletList(ListItem(Paragraph())),
		OrderedList(3, ListItem(Paragraph())),
		TaskList(TaskItem(true, Paragraph())),
	))
	want := `{"type":"doc","content":[` +
		`{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"H"}]},` +
		`{"type":"paragraph","content":[` +
		`{"type":"text","marks":[{"type":"bold"},{"type":"italic"},{"type":"strike"},{"type":"highlight"}],"text":"a"},` +
		`{"type":"hardBreak"},` +
		`{"type":"text","marks":[{"type":"link","attrs":{"href":"https://x.y"}},{"type":"foreignTerm","attrs":{"lang":"ar"}}],"text":"b"}]},` +
		`{"type":"blockquote","content":[{"type":"paragraph"}]},` +
		`{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"}]}]},` +
		`{"type":"orderedList","attrs":{"start":3},"content":[{"type":"listItem","content":[{"type":"paragraph"}]}]},` +
		`{"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph"}]}]}]}`
	if got != want {
		t.Errorf("got %s\nwant %s", got, want)
	}
}

func TestFootnoteIDs(t *testing.T) {
	a, b := Footnote("one"), Footnote("one")
	id, _ := a.Attrs["id"].(string)
	if !regexp.MustCompile(`^[0-9a-z]{12}$`).MatchString(id) || id == b.Attrs["id"] {
		t.Errorf("ids %q and %q", id, b.Attrs["id"])
	}
	if a.Type != "footnote" || a.Attrs["text"] != "one" {
		t.Errorf("node %s", asJSON(t, a))
	}
}

func TestHeadingLevels(t *testing.T) {
	for _, c := range []struct {
		name      string
		titleBase int
		in, want  []int
	}{
		{"title, levels from ##", 2, []int{2, 3, 4, 5}, []int{1, 2, 3, 3}},
		{"title, second #", 2, []int{1, 3}, []int{1, 2}},
		{"title, no ##", 2, []int{3, 4}, []int{2, 3}},
		{"DOCX title", 1, []int{1, 2, 6}, []int{1, 2, 3}},
		{"no title, only level 2", 0, []int{2, 2}, []int{1, 1}},
		{"no title, only level 3", 0, []int{3}, []int{1}},
		{"no title, levels 3 and 2", 0, []int{3, 2, 3}, []int{2, 1, 2}},
		{"no title, levels 2 to 6", 0, []int{2, 4, 6}, []int{1, 3, 3}},
		{"no heading", 0, nil, nil},
	} {
		blocks := []*doc.Node{Paragraph()}
		for _, level := range c.in {
			// A heading in a quote counts too.
			blocks = append(blocks, Blockquote(Heading(level)))
		}
		root := Doc(blocks...)
		HeadingLevels(root, c.titleBase)
		for i, want := range c.want {
			if got := root.Content[i+1].Content[0].Attrs["level"]; got != want {
				t.Errorf("%s: heading %d is %v, want %d", c.name, i, got, want)
			}
		}
	}
}
