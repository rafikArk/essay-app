package doc

import (
	"encoding/json"
	"errors"
	"reflect"
	"regexp"
	"strings"
	"testing"

	"essayapp/internal/apperr"
)

const controls = "\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069"

func equalJSON(t *testing.T, got, want string) {
	t.Helper()
	var g, w any
	if err := json.Unmarshal([]byte(got), &g); err != nil {
		t.Fatalf("bad output %q: %v", got, err)
	}
	if err := json.Unmarshal([]byte(want), &w); err != nil {
		t.Fatalf("bad expectation %q: %v", want, err)
	}
	if !reflect.DeepEqual(g, w) {
		t.Errorf("got  %s\nwant %s", got, want)
	}
}

func wrap(blocks string) string { return `{"type":"doc","content":[` + blocks + `]}` }

func para(inline string) string { return `{"type":"paragraph","content":[` + inline + `]}` }

func TestSanitize(t *testing.T) {
	full := wrap(`{"type":"heading","attrs":{"id":"a","level":2},"content":[{"type":"text","text":"<H> & more"}]},
		{"type":"paragraph","attrs":{"id":"b"},"content":[
			{"type":"text","marks":[{"type":"bold"},{"type":"italic"},{"type":"strike"},{"type":"highlight"}],"text":"x"},
			{"type":"text","marks":[{"type":"foreignTerm","attrs":{"lang":"ar"}}],"text":"كِتَاب"},
			{"type":"hardBreak"},
			{"type":"footnote","attrs":{"id":"f","text":"note"}}]},
		{"type":"orderedList","attrs":{"id":"c","start":3},"content":[{"type":"listItem","content":[{"type":"paragraph"}]}]},
		{"type":"taskList","attrs":{"id":"d"},"content":[{"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph"}]}]},
		{"type":"blockquote","attrs":{"id":"e"},"content":[{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"}]}]}]}`)

	cases := []struct{ name, in, want string }{
		{"known content stays", full, full},
		{"text loses bidi controls",
			wrap(para(`{"type":"text","text":"a` + controls + `b"}`)),
			wrap(para(`{"type":"text","text":"ab"}`))},
		{"an empty text node goes away",
			wrap(para(`{"type":"text","text":"` + controls + `"}`)),
			wrap(`{"type":"paragraph"}`)},
		{"footnote text loses bidi controls",
			wrap(para(`{"type":"footnote","attrs":{"id":"f","text":"a` + controls + `b"}}`)),
			wrap(para(`{"type":"footnote","attrs":{"id":"f","text":"ab"}}`))},
		{"link href loses bidi controls",
			wrap(para(`{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"https://a.example/` + controls + `p"}}]}`)),
			wrap(para(`{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"https://a.example/p"}}]}`))},
		{"allowed link schemes",
			wrap(para(`{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"HTTP://a.example"}}]},
				{"type":"text","text":"y","marks":[{"type":"link","attrs":{"href":"mailto:a@b.example"}}]}`)),
			wrap(para(`{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"HTTP://a.example"}}]},
				{"type":"text","text":"y","marks":[{"type":"link","attrs":{"href":"mailto:a@b.example"}}]}`))},
		{"other link schemes lose the mark",
			wrap(para(`{"type":"text","text":"a","marks":[{"type":"link","attrs":{"href":"javascript:alert(1)"}},{"type":"bold"}]},
				{"type":"text","text":"b","marks":[{"type":"link","attrs":{"href":"file:///etc/passwd"}}]},
				{"type":"text","text":"c","marks":[{"type":"link","attrs":{"href":"/relative"}}]},
				{"type":"text","text":"d","marks":[{"type":"link"}]}`)),
			wrap(para(`{"type":"text","text":"a","marks":[{"type":"bold"}]},{"type":"text","text":"b"},
				{"type":"text","text":"c"},{"type":"text","text":"d"}`))},
		{"unknown marks go away",
			wrap(para(`{"type":"text","text":"a","marks":[{"type":"underline"},{"type":"code"}]}`)),
			wrap(para(`{"type":"text","text":"a"}`))},
		{"an unknown block becomes a paragraph",
			wrap(`{"type":"codeBlock","content":[{"type":"text","text":"a\u200fb"}]}`),
			wrap(para(`{"type":"text","text":"ab"}`))},
		{"nested unknown blocks keep separate paragraphs",
			wrap(`{"type":"table","content":[{"type":"tableRow","content":[
				{"type":"tableCell","content":[` + para(`{"type":"text","text":"a"}`) + `]},
				{"type":"tableCell","content":[{"type":"text","text":"b"}]}]}]}`),
			wrap(para(`{"type":"text","text":"a"}`) + "," + para(`{"type":"text","text":"b"}`))},
		{"an unknown inline node becomes its text",
			wrap(para(`{"type":"mention","content":[{"type":"text","text":"a"}]},{"type":"emoji","text":"b"},{"type":"image"}`)),
			wrap(para(`{"type":"text","text":"a"},{"type":"text","text":"b"}`))},
		{"an unknown node in a list stays in an item",
			wrap(`{"type":"bulletList","content":[{"type":"odd","content":[{"type":"text","text":"a"}]}]}`),
			wrap(`{"type":"bulletList","content":[{"type":"listItem","content":[` + para(`{"type":"text","text":"a"}`) + `]}]}`)},
		{"a stray list item gives its content",
			wrap(`{"type":"listItem","content":[` + para(`{"type":"text","text":"a"}`) + `]}`),
			wrap(para(`{"type":"text","text":"a"}`))},
		{"a list item starts with a paragraph",
			wrap(`{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"heading","attrs":{"level":1}}]}]}`),
			wrap(`{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"},{"type":"heading","attrs":{"level":1}}]}]}`)},
		{"an empty document gets one paragraph",
			`{"type":"doc","content":[{"type":"image"},{"type":"bulletList"}]}`,
			wrap(`{"type":"paragraph"}`)},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := Sanitize(c.in)
			if err != nil {
				t.Fatal(err)
			}
			equalJSON(t, got, c.want)
		})
	}
}

func TestSanitizeCutsFootnote(t *testing.T) {
	for name, char := range map[string]string{"English": "a", "Arabic": "ب", "outside the BMP": "𝄞"} {
		t.Run(name, func(t *testing.T) {
			note := func(n int) string {
				return wrap(para(`{"type":"footnote","attrs":{"id":"f","text":"` + strings.Repeat(char, n) + `"}}`))
			}
			got, err := Sanitize(note(2001))
			if err != nil {
				t.Fatal(err)
			}
			equalJSON(t, got, note(2000))
		})
	}
}

func TestSanitizeRejects(t *testing.T) {
	huge := wrap(para(`{"type":"text","text":"` + strings.Repeat("a", MaxSize) + `"}`))
	for name, in := range map[string]string{
		"empty":      "",
		"bad JSON":   "{",
		"two values": `{"type":"doc"} {}`,
		"null":       "null",
		"array":      "[]",
		"wrong root": `{"type":"paragraph"}`,
		"too large":  huge,
	} {
		_, err := Sanitize(in)
		var e *apperr.Error
		if !errors.As(err, &e) || e.Code != apperr.InvalidInput {
			t.Errorf("%s: got %v, want invalid_input", name, err)
		}
	}
}

func TestPlainText(t *testing.T) {
	got, err := PlainText(wrap(`{"type":"heading","attrs":{"level":1},"content":[{"type":"text","text":"Title"}]},
		{"type":"paragraph","content":[{"type":"text","text":"one "},{"type":"text","marks":[{"type":"bold"}],"text":"two"},
			{"type":"footnote","attrs":{"id":"f","text":"SECRET"}},{"type":"hardBreak"},{"type":"text","text":"three"}]},
		{"type":"paragraph"},
		{"type":"blockquote","content":[{"type":"bulletList","content":[
			{"type":"listItem","content":[` + para(`{"type":"text","text":"four"}`) + `]},
			{"type":"listItem","content":[` + para(`{"type":"text","text":"خمسة"}`) + `]}]}]}`))
	if err != nil {
		t.Fatal(err)
	}
	want := "Title\none two\nthree\nfour\nخمسة"
	if got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if _, err := PlainText("nope"); err == nil {
		t.Error("bad JSON must fail")
	}
}

func TestReassignIDs(t *testing.T) {
	in := wrap(`{"type":"paragraph","attrs":{"id":"aaaaaaaaaaaa"},"content":[{"type":"footnote","attrs":{"id":"f","text":"n"}}]},
		{"type":"paragraph"},
		{"type":"blockquote","attrs":{"id":"bbbbbbbbbbbb"},"content":[{"type":"paragraph","attrs":{"id":"cccccccccccc"}}]}`)
	out, err := ReassignIDs(in)
	if err != nil {
		t.Fatal(err)
	}
	root, err := Parse(out)
	if err != nil {
		t.Fatal(err)
	}
	form := regexp.MustCompile(`^[0-9a-z]{12}$`)
	seen := map[string]bool{}
	for _, n := range []*Node{root.Content[0], root.Content[1], root.Content[2], root.Content[2].Content[0]} {
		id, _ := n.Attrs["id"].(string)
		if !form.MatchString(id) || seen[id] || strings.Contains(in, id) {
			t.Errorf("bad new id %q", id)
		}
		seen[id] = true
	}
	if id := root.Content[0].Content[0].Attrs["id"]; id != "f" {
		t.Errorf("the footnote id changed to %v", id)
	}
}

func TestWalk(t *testing.T) {
	root, err := Parse(wrap(para(`{"type":"text","text":"a"}`) + `,{"type":"blockquote","content":[{"type":"paragraph"}]}`))
	if err != nil {
		t.Fatal(err)
	}
	var seen []string
	Walk(root, func(n *Node) bool {
		seen = append(seen, n.Type)
		return n.Type != "blockquote"
	})
	if got := strings.Join(seen, " "); got != "doc paragraph text blockquote" {
		t.Errorf("got %q", got)
	}
}
