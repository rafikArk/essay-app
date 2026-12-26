package md

import (
	"bytes"
	"encoding/json"
	"flag"
	"os"
	"strings"
	"testing"

	"essayapp/internal/doc"
	"essayapp/internal/export/model"
	reader "essayapp/internal/importer/md"
	"essayapp/internal/library"
)

var update = flag.Bool("update", false, "rewrite the golden files")

const testdata = "../../../testdata/export/"

func write(t *testing.T, d model.Document) string {
	t.Helper()
	var out bytes.Buffer
	if err := Write(&out, d); err != nil {
		t.Fatal(err)
	}
	return out.String()
}

func build(t *testing.T, lang, docJSON string) model.Document {
	t.Helper()
	sheet := library.Sheet{DocJSON: docJSON}
	sheet.Lang = lang
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func TestGolden(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar", "empty", "notes-outline-en", "notes-outline-ar",
		"notes-outline-en-all", "notes-outline-ar-all"} {
		t.Run(name, func(t *testing.T) {
			// "-all" is the input with both optional sections.
			input, all := strings.CutSuffix(name, "-all")
			d, err := model.ReadReference(testdata+"input/"+input+".json", model.Options{Outline: all, Notes: all})
			if err != nil {
				t.Fatal(err)
			}
			got, path := write(t, d), testdata+"golden/"+name+".md"
			if *update {
				if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			want, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if got != string(want) {
				t.Errorf("%s differs. Run with -update and read the diff.\n%s", path, got)
			}
		})
	}
}

// para gives the JSON of a document with one paragraph for each text.
func para(texts ...string) string {
	var blocks []string
	for _, s := range texts {
		quoted, _ := json.Marshal(s)
		blocks = append(blocks, `{"type":"paragraph","content":[{"type":"text","text":`+string(quoted)+`}]}`)
	}
	return `{"type":"doc","content":[` + strings.Join(blocks, ",") + `]}`
}

// A text that looks like Markdown syntax stays text (spec edge case).
func TestEscapes(t *testing.T) {
	texts := []string{
		"# not a heading", "- not a list", "+ not a list", "* not a list", "> not a quote",
		"1. not a list", "12) not a list", "---", "===", "~~~", "```", "| a | b |",
		"a * b _ c [d](e) `f` <g> h~~i~~ j==k==l \\ m &amp; n &#32; o !p [^1] q |",
		"C# and #1 (2+3). Done! a-b > c",
	}
	out := write(t, build(t, "en", para(texts...)))
	essay := reader.Read(out, "x.md")
	var got []string
	for _, block := range essay.Doc.Content {
		if block.Type != "paragraph" {
			t.Errorf("block type %s", block.Type)
		}
		var line string
		for _, n := range block.Content {
			if n.Type != "text" || len(n.Marks) > 0 {
				t.Errorf("not plain text: %+v in %q", n, line)
			}
			line += n.Text
		}
		got = append(got, line)
	}
	if strings.Join(got, "\n") != strings.Join(texts, "\n") {
		t.Errorf("got\n%s\nfrom\n%s", strings.Join(got, "\n"), out)
	}
	if !strings.Contains(out, "C\\# ") && !strings.Contains(out, "C# ") {
		t.Errorf("no C#: %s", out)
	}
	if strings.Contains(out, `\(2`) || strings.Contains(out, `Done\!`) {
		t.Errorf("escapes that nothing needs:\n%s", out)
	}
}

func text(s string, marks ...string) string {
	quoted, _ := json.Marshal(s)
	var list []string
	for _, m := range marks {
		if href, ok := strings.CutPrefix(m, "link:"); ok {
			list = append(list, `{"type":"link","attrs":{"href":"`+href+`"}}`)
			continue
		}
		list = append(list, `{"type":"`+m+`"}`)
	}
	return `{"type":"text","text":` + string(quoted) + `,"marks":[` + strings.Join(list, ",") + `]}`
}

func one(content ...string) string {
	return `{"type":"doc","content":[{"type":"paragraph","content":[` + strings.Join(content, ",") + `]}]}`
}

func TestInlines(t *testing.T) {
	cases := []struct{ name, lang, doc, want string }{
		{"a mark over two nodes opens one time, and spaces stay outside", "en",
			one(text("a "), text("bold ", "bold"), text("both", "bold", "italic"), text(" z")),
			"a **bold *both*** z\n"},
		{"each format", "en",
			one(text("s", "strike"), text(" "), text("h", "highlight"), text(" "), text("i", "italic")),
			"~~s~~ ==h== *i*\n"},
		{"a link with spaces or parentheses gets angle brackets", "en",
			one(text("a", "link:https://x.org/a_(b)"), text(" "), text("c", "link:https://x.org")),
			"[a](<https://x.org/a_(b)>) [c](https://x.org)\n"},
		{"an exclamation mark before a link stays text", "en",
			one(text("Look!"), text("here", "link:https://x.org")),
			"Look\\![here](https://x.org)\n"},
		{"a hard break is a backslash", "en",
			one(text("a"), `{"type":"hardBreak"}`, text("- b"), `{"type":"hardBreak"}`),
			"a\\\n\\- b\n"},
		{"an isolate stays inside a mark", "en",
			one(text("x كتاب y", "bold")),
			"**x \u2067كتاب\u2069 y**\n"},
		{"an isolate at the edge of a mark", "en",
			one(text("x "), text("كتاب", "bold")),
			"x \u2067**كتاب**\u2069\n"},
		{"a mark for a block of the other direction", "ar",
			one(text("iPhone 15 هاتف.")),
			"\u200F\u2066iPhone 15\u2069 هاتف.\n"},
	}
	for _, c := range cases {
		if got := write(t, build(t, c.lang, c.doc)); got != c.want {
			t.Errorf("%s:\ngot  %q\nwant %q", c.name, got, c.want)
		}
	}
}

func TestBlocks(t *testing.T) {
	item := func(typ, text string, rest ...string) string {
		p := `{"type":"paragraph"}`
		if text != "" {
			p = `{"type":"paragraph","content":[{"type":"text","text":"` + text + `"}]}`
		}
		return `{"type":"` + typ + `","content":[` + strings.Join(append([]string{p}, rest...), ",") + `]}`
	}
	list := func(typ, attrs string, items ...string) string {
		return `{"type":"` + typ + `",` + attrs + `"content":[` + strings.Join(items, ",") + `]}`
	}
	docJSON := list("doc", "",
		list("bulletList", "", item("listItem", "a", list("orderedList", `"attrs":{"start":9},`,
			item("listItem", "b"), item("listItem", "c", list("bulletList", "", item("listItem", "d")))))),
		`{"type":"paragraph"}`,
		list("bulletList", "", item("listItem", "e"), item("listItem", "")),
		list("taskList", "", item("taskItem", "f")),
		list("orderedList", "", item("listItem", "g")),
		list("orderedList", "", item("listItem", "h")),
		list("blockquote", "", `{"type":"paragraph","content":[{"type":"text","text":"q"}]}`,
			list("blockquote", "", `{"type":"paragraph","content":[{"type":"text","text":"r"}]}`)),
		`{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"End #"}]}`,
	)
	want := `- a

  9. b
  10. c
      - d

* e
*

- [ ] f

1. g

1) h

> q
>
> > r

### End \#
`
	out := write(t, build(t, "en", docJSON))
	if out != want {
		t.Errorf("got\n%s", out)
	}
	// The reader gets the same lists back.
	before, _ := doc.Parse(docJSON)
	after := reader.Read(out, "x.md").Doc
	if a, b := shape(before), shape(after); a != strings.Replace(b, "heading", "heading", 1) {
		t.Errorf("shape\n%s\n%s", a, b)
	}
}

// shape gives the node types and texts, without the empty paragraphs outside the items.
func shape(n *doc.Node) string {
	if n.Type == "paragraph" && len(n.Content) == 0 {
		return ""
	}
	s := n.Type + "(" + n.Text
	for _, c := range n.Content {
		s += shape(c)
	}
	return s + ")"
}

func TestTitleAndFootnotes(t *testing.T) {
	d := build(t, "ar", one(`{"type":"text","text":"نص"},{"type":"footnote","attrs":{"text":"see كتاب Vim"}},{"type":"footnote","attrs":{"text":""}}`))
	d.Title = "iOS في العمل"
	want := "# \u200FiOS في العمل\n\nنص[^1][^2]\n\n" +
		"[^1]: \u200F\u2066see\u2069 كتاب \u2066Vim\u2069\n[^2]:\n"
	if got := write(t, d); got != want {
		t.Errorf("got %q", got)
	}
}
