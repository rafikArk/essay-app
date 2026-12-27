package md_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/doc"
	"essayapp/internal/importer"
	"essayapp/internal/importer/md"
)

// The expected files of testdata/import.
type expected struct {
	Title   string
	Lang    string
	Dropped []string
	Doc     any
}

func TestReadFiles(t *testing.T) {
	paths, err := filepath.Glob("../../../testdata/import/*.md")
	if err != nil {
		t.Fatal(err)
	}
	for _, path := range paths {
		var want expected
		data, err := os.ReadFile(strings.TrimSuffix(path, ".md") + ".json")
		if err == nil {
			err = json.Unmarshal(data, &want)
		}
		if err != nil {
			t.Fatal(err)
		}
		raw, err := importer.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		text, err := importer.Decode(raw)
		if err != nil {
			t.Errorf("%s: %v", path, err)
			continue
		}
		essay := md.Read(text, path)
		if essay.Title != want.Title || !slices.Equal(essay.Dropped, want.Dropped) {
			t.Errorf("%s: title %q, dropped %v", path, essay.Title, essay.Dropped)
		}
		if lang := importer.Language(essay.Text, "ar"); lang != want.Lang {
			t.Errorf("%s: language %s", path, lang)
		}
		if got := asAny(t, essay.Doc); !reflect.DeepEqual(got, want.Doc) {
			out, _ := json.Marshal(got)
			t.Errorf("%s: document %s", path, out)
		}
	}
	if len(paths) < 7 {
		t.Fatalf("%d files", len(paths))
	}
}

// asAny removes the footnote ids, which are new in each run.
func asAny(t *testing.T, root *doc.Node) any {
	t.Helper()
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type == "footnote" {
			delete(n.Attrs, "id")
		}
		return true
	})
	data, err := json.Marshal(root)
	var out any
	if err == nil {
		err = json.Unmarshal(data, &out)
	}
	if err != nil {
		t.Fatal(err)
	}
	return out
}

// short gives a compact form of a node: type(child child) and "text"marks.
func short(n *doc.Node) string {
	var b strings.Builder
	switch n.Type {
	case "text":
		b.WriteString(`"` + n.Text + `"`)
		for _, m := range n.Marks {
			b.WriteString("+" + m.Type)
			if href, ok := m.Attrs["href"].(string); ok {
				b.WriteString("=" + href)
			}
		}
		return b.String()
	case "footnote":
		return "note[" + n.Attrs["text"].(string) + "]"
	}
	b.WriteString(n.Type)
	for _, key := range []string{"level", "start", "checked"} {
		if v, ok := n.Attrs[key]; ok {
			data, _ := json.Marshal(v)
			b.WriteString(":" + string(data))
		}
	}
	if len(n.Content) > 0 {
		parts := make([]string, len(n.Content))
		for i, c := range n.Content {
			parts[i] = short(c)
		}
		b.WriteString("(" + strings.Join(parts, " ") + ")")
	}
	return b.String()
}

func TestReadCases(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{"escapes", `\*a\* \=\=b\=\= \&amp; &amp; &#65; a \[x](y)`,
			`doc(paragraph("*a* ==b== &amp; & A a [x](y)"))`},
		{"highlight", "==a **b**== a == b == c ===d=== =e=",
			`doc(paragraph("a "+highlight "b"+highlight+bold " a == b == c ===d=== =e="))`},
		{"nested marks", "**a **b** c** ***d***",
			`doc(paragraph("a b c"+bold " " "d"+italic+bold))`},
		{"links", "<https://a.org> <a@b.org> [f](file:///etc/passwd) [g](<http://x.org/a (1)>) https://bare.org",
			`doc(paragraph("https://a.org"+link=https://a.org " " "a@b.org"+link=mailto:a@b.org " f " "g"+link=http://x.org/a (1) " https://bare.org"))`},
		{"footnote", "a[^n] b[^n] c[^no]\n\n[^n]: one **two**\\\n    three\n\n    four",
			`doc(paragraph("a" note[one two three four] " b" note[one two three four] " c[^no]"))`},
		{"checklist and bullets", "- a\n- [ ] b\n- c",
			`doc(bulletList(listItem(paragraph("a"))) taskList(taskItem:false(paragraph("b"))) bulletList(listItem(paragraph("c"))))`},
		{"numbered checklist", "4. a\n5. [x] b\n6. c",
			`doc(orderedList:4(listItem(paragraph("a"))) taskList(taskItem:true(paragraph("b"))) orderedList:6(listItem(paragraph("c"))))`},
		{"empty item", "-\n- > q",
			`doc(bulletList(listItem(paragraph) listItem(paragraph blockquote(paragraph("q")))))`},
		{"inline html", "a<br>b <!-- c --> <br>",
			`doc(paragraph("a" hardBreak "b"))`},
		{"html block", "<div>\n  <p>one\n  two</p>\n  <p>three<br>four &amp;</p>\n  <script>x()</script>\n</div>",
			`doc(paragraph("one two") paragraph("three" hardBreak "four &"))`},
		{"code", "~~~\n a\n\n b\n~~~\n\n    c\n\n`d\ne`",
			`doc(paragraph(" a" hardBreak hardBreak " b") paragraph("c") paragraph("d e"))`},
		{"reference link", "[a][r]\n\n[r]: http://x.org", `doc(paragraph("a"+link=http://x.org))`},
		{"nothing left", "![](a.png)\n\n---\n\n<!-- x -->", `doc`},
		{"deep headings", "# T\n\n### a\n\n###### b\n\n# c",
			`doc(heading:2("a") heading:3("b") heading:1("c"))`},
	}
	for _, c := range cases {
		if got := short(md.Read(c.in, "x.md").Doc); got != c.want {
			t.Errorf("%s:\n got %s\nwant %s", c.name, got, c.want)
		}
	}
}

func TestReadTitle(t *testing.T) {
	for in, want := range map[string]string{
		"## a\n\n# The *title*\n\n# other": "The title",
		"Title\n=====":                     "Title",
		"> # quoted":                       "file",
		"#\n\ntext":                        "file",
	} {
		if got := md.Read(in, "/x/file.md").Title; got != want {
			t.Errorf("%q: title %q", in, got)
		}
	}
}

// The language comes from the text of the document, not from addresses and tags.
func TestReadText(t *testing.T) {
	essay := md.Read("<span class=\"abcdefghij\">مقال</span> [هنا](https://example.org/long/address)", "name.md")
	if got := importer.Language(essay.Text, "en"); got != "ar" {
		t.Errorf("language %s of %q", got, essay.Text)
	}
}
