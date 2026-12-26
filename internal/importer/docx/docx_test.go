package docx_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/importer"
	"essayapp/internal/importer/build"
	"essayapp/internal/importer/docx"
)

const testdata = "../../../testdata/import/"

func read(data []byte, uiLang string) (build.Essay, error) {
	return docx.Read(data, "/x/My file.docx", func(text string) string { return importer.Language(text, uiLang) })
}

// check reads a file with this body and compares the document.
func check(t *testing.T, body, want string) build.Essay {
	t.Helper()
	essay, err := read(zipParts(t, parts(body)), "en")
	if err != nil {
		t.Fatal(err)
	}
	if got := dumpBlocks(essay.Doc); got != want {
		t.Errorf("got  %s\nwant %s", got, want)
	}
	return essay
}

func TestErrors(t *testing.T) {
	file := func(name string) []byte {
		data, err := os.ReadFile(testdata + name)
		if err != nil {
			t.Fatal(err)
		}
		return data
	}
	badXML := parts("")
	badXML["word/document.xml"] = "<w:document><w:body>"
	deep := parts(strings.Repeat("<w:sdt>", 1000) + strings.Repeat("</w:sdt>", 1000))
	noDocument := map[string]string{"word/styles.xml": "<w:styles/>"}
	cases := []struct {
		name string
		data []byte
		code apperr.Code
	}{
		{"no bytes", nil, apperr.Empty},
		{"a PNG", file("png-renamed.docx"), apperr.NotDOCX},
		{"an OLE file", file("protected.docx"), apperr.ProtectedOrOld},
		{"a cut zip", []byte("PK\x03\x04 cut"), apperr.Damaged},
		{"bad XML", zipParts(t, badXML), apperr.Damaged},
		{"deep XML", zipParts(t, deep), apperr.Damaged},
		{"no document", zipParts(t, noDocument), apperr.Damaged},
		{"no text", zipParts(t, parts(p("", ""))), apperr.Empty},
		{"too large on disk", append([]byte("PK"), make([]byte, docx.MaxSize)...), apperr.TooLarge},
	}
	for _, c := range cases {
		wantCode(t, c.name, c.data, c.code)
	}
}

func wantCode(t *testing.T, name string, data []byte, code apperr.Code) {
	t.Helper()
	_, err := read(data, "en")
	var app *apperr.Error
	if !errors.As(err, &app) || app.Code != code {
		t.Errorf("%s: got %v, want %s", name, err, code)
	}
}

func TestZipLimits(t *testing.T) {
	entries := parts(para("x"))
	for i := range 2001 - len(entries) {
		entries[fmt.Sprintf("word/media/%d", i)] = ""
	}
	wantCode(t, "2,001 entries", zipParts(t, entries), apperr.TooLarge)

	large := parts(para("x"))
	large["word/theme.xml"] = strings.Repeat(" ", 64<<20+1)
	wantCode(t, "a large XML part", zipParts(t, large), apperr.TooLarge)

	total := parts(para("x"))
	block := strings.Repeat(" ", 52<<20)
	for i := range 5 {
		total[fmt.Sprintf("word/media/%d", i)] = block
	}
	wantCode(t, "a large total", zipParts(t, total), apperr.TooLarge)

	elements := parts(strings.Repeat("<w:p/>", 2_000_001))
	wantCode(t, "too many elements", zipParts(t, elements), apperr.TooLarge)
}

// Each DOCX test file has an expected result.
func TestReadFiles(t *testing.T) {
	for _, name := range []string{"en-letter", "essayapp-ar", "tables-images-comments", "tracked"} {
		var want struct {
			Title, Lang string
			Dropped     []string
			Doc         any
		}
		data, err := os.ReadFile(testdata + name + ".json")
		if err == nil {
			err = json.Unmarshal(data, &want)
		}
		if err == nil {
			data, err = os.ReadFile(testdata + name + ".docx")
		}
		if err != nil {
			t.Fatal(err)
		}
		essay, err := read(data, "en")
		if err != nil {
			t.Errorf("%s: %v", name, err)
			continue
		}
		lang := importer.Language(essay.Text, "en")
		if essay.Title != want.Title || lang != want.Lang || !slices.Equal(essay.Dropped, want.Dropped) {
			t.Errorf("%s: %q %s %v", name, essay.Title, lang, essay.Dropped)
		}
		if got := comparable(t, essay.Doc); !reflect.DeepEqual(got, sortMarks(want.Doc)) {
			out, _ := json.Marshal(got)
			t.Errorf("%s: document %s", name, out)
		}
	}
}

// comparable removes the footnote ids, which are new in each run.
func comparable(t *testing.T, root *doc.Node) any {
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
	return sortMarks(out)
}

// sortMarks sorts the marks of each node, because their order has no meaning.
func sortMarks(v any) any {
	switch v := v.(type) {
	case map[string]any:
		for key, c := range v {
			v[key] = sortMarks(c)
		}
		if marks, ok := v["marks"].([]any); ok {
			slices.SortFunc(marks, func(a, b any) int { return strings.Compare(fmt.Sprint(a), fmt.Sprint(b)) })
		}
	case []any:
		for i, c := range v {
			v[i] = sortMarks(c)
		}
	}
	return v
}

func TestTitle(t *testing.T) {
	withCore := func(body, title string) []byte {
		all := parts(body)
		all["docProps/core.xml"] = fmt.Sprintf(coreXML, title)
		return zipParts(t, all)
	}
	cases := []struct {
		name, title, want string
		data              []byte
	}{
		{"Title style", "Real", `h1("One") p("text") h1("Other")`,
			withCore(styled("H1", "One")+styled("T", "Real")+para("text")+styled("T", "Other"), "Core")},
		{"first top-level heading", "One", `p("a") h1("Two")`,
			withCore(para("a")+styled("H1", "One")+styled("H2", "Two"), "Core")},
		{"dc:title", "Core", `h1("Two") p("a")`, withCore(styled("H2", "Two")+para("a"), " Core ")},
		{"file name", "My file", `p("a")`, withCore(para("a"), "")},
	}
	for _, c := range cases {
		essay, err := read(c.data, "en")
		if err != nil {
			t.Fatal(err)
		}
		if got := dumpBlocks(essay.Doc); essay.Title != c.title || got != c.want {
			t.Errorf("%s: %q %s", c.name, essay.Title, got)
		}
	}
}

func TestHeadings(t *testing.T) {
	// With a title, Heading 1 is level 1. Levels after 3 become 3.
	check(t, styled("T", "T")+styled("H1", "a")+styled("Mine", "b")+styled("H4", "c")+styled("Lvl", "d")+
		p(`<w:outlineLvl w:val="2"/>`, r("", "e"))+p(`<w:outlineLvl w:val="9"/>`, r("", "f"))+styled("Loop", "g")+
		styled("H1", ""),
		`h1("a") h2("b") h3("c") h2("d") h3("e") p("f") p("g")`)
	// With no title, the lowest level becomes level 1.
	check(t, styled("H2", "b")+styled("H4", "c"), `h1("b") h3("c")`)
}

func TestQuotes(t *testing.T) {
	quote := func(left, text string) string {
		return p(`<w:pStyle w:val="Q"/><w:ind w:left="`+left+`"/>`, r("", text))
	}
	check(t, styled("Q", "a")+styled("Q2", "b")+styled("Block", "c")+para("d")+styled("Q", "e"),
		`blockquote(p("a") p("b") p("c")) p("d") blockquote(p("e"))`)
	check(t, styled("Q", "a")+quote("1440", "b")+styled("Q", "c"),
		`blockquote(p("a") blockquote(p("b")) p("c"))`)
	// A heading at the start of a quote.
	check(t, p(`<w:pStyle w:val="H1"/><w:ind w:left="720"/>`, r("", "h"))+styled("Q", "a"),
		`blockquote(h1("h") p("a"))`)
	// An empty paragraph stays.
	check(t, para("a")+p("", "")+para("b"), `p("a") p() p("b")`)
}
