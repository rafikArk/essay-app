package docx

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"flag"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/export/model"
)

var update = flag.Bool("update", false, "rewrite the golden files")

const testdata = "../../../testdata/export/"

var golden = []string{"document.xml", "styles.xml", "numbering.xml", "footnotes.xml"}

func build(t *testing.T, name string) model.Document {
	t.Helper()
	// "-all" is the input with both optional sections.
	input, all := strings.CutSuffix(name, "-all")
	d, err := model.ReadReference(testdata+"input/"+input+".json", model.Options{Outline: all, Notes: all})
	if err != nil {
		t.Fatal(err)
	}
	return d
}

// write gives the file and its parts.
func write(t *testing.T, d model.Document) ([]byte, map[string]string) {
	t.Helper()
	var out bytes.Buffer
	if err := Write(&out, d); err != nil {
		t.Fatal(err)
	}
	zr, err := zip.NewReader(bytes.NewReader(out.Bytes()), int64(out.Len()))
	if err != nil {
		t.Fatal(err)
	}
	parts := map[string]string{}
	for _, f := range zr.File {
		r, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		data, err := io.ReadAll(r)
		if err != nil {
			t.Fatal(err)
		}
		parts[f.Name] = string(data)
	}
	return out.Bytes(), parts
}

func wellFormed(t *testing.T, parts map[string]string) {
	t.Helper()
	for name, part := range parts {
		dec := xml.NewDecoder(strings.NewReader(part))
		for {
			if _, err := dec.Token(); err == io.EOF {
				break
			} else if err != nil {
				t.Errorf("%s: %v", name, err)
				break
			}
		}
	}
}

func TestGolden(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar", "empty", "notes-outline-en", "notes-outline-ar",
		"notes-outline-en-all", "notes-outline-ar-all"} {
		t.Run(name, func(t *testing.T) {
			d := build(t, name)
			first, parts := write(t, d)
			if second, _ := write(t, d); !bytes.Equal(first, second) {
				t.Error("two runs give different bytes")
			}
			for _, want := range []string{"[Content_Types].xml", "_rels/.rels", "docProps/core.xml",
				"docProps/app.xml", "word/document.xml", "word/styles.xml", "word/numbering.xml",
				"word/footnotes.xml", "word/settings.xml", "word/_rels/document.xml.rels"} {
				if parts[want] == "" {
					t.Errorf("no part %s", want)
				}
			}
			wellFormed(t, parts)

			dir := filepath.Join(testdata, "golden", name+".docx.d")
			if *update {
				if err := os.MkdirAll(dir, 0o755); err != nil {
					t.Fatal(err)
				}
			}
			for _, part := range golden {
				path, got := filepath.Join(dir, part), parts["word/"+part]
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
					t.Errorf("%s differs from the golden file. Run with -update and read the diff.", part)
				}
			}
		})
	}
}

func TestDirection(t *testing.T) {
	_, en := write(t, build(t, "ref-en"))
	_, ar := write(t, build(t, "ref-ar"))
	for _, part := range []string{"word/document.xml", "word/footnotes.xml"} {
		if strings.Contains(en[part], "<w:bidi/>") {
			t.Errorf("ref-en %s has w:bidi", part)
		}
		if !strings.Contains(ar[part], "<w:bidi/>") {
			t.Errorf("ref-ar %s has no w:bidi", part)
		}
		if !strings.Contains(en[part], "<w:rtl/>") {
			t.Errorf("ref-en %s has no right-to-left run", part)
		}
		// Each right-to-left term of the references has w:rtl, so no U+2067 is there.
		if strings.Contains(en[part], "\u2067") || strings.Contains(ar[part], "\u2067") {
			t.Errorf("%s has U+2067 in a run with w:rtl", part)
		}
	}
	if !strings.Contains(ar["word/document.xml"], "\u2066") {
		t.Error("ref-ar has no left-to-right isolate")
	}
	// Every paragraph of an Arabic essay has w:bidi.
	for _, p := range strings.Split(ar["word/document.xml"], "</w:p>") {
		if strings.Contains(p, "<w:p>") && !strings.Contains(p, "<w:bidi/>") {
			t.Errorf("paragraph with no w:bidi: %s", p)
		}
	}
	// D99: Word numbering with 0 to 9 in both languages.
	for name, parts := range map[string]map[string]string{"ref-en": en, "ref-ar": ar} {
		if !strings.Contains(parts["word/document.xml"], `<w:footnotePr><w:numFmt w:val="decimal"/></w:footnotePr>`) {
			t.Errorf("%s: no decimal footnote format", name)
		}
		if n := parts["word/numbering.xml"]; strings.Contains(n, "hindiNumbers") || !strings.Contains(n, `<w:numFmt w:val="decimal"/>`) {
			t.Errorf("%s: list number format", name)
		}
	}
}

func TestRuns(t *testing.T) {
	d := model.Document{Lang: "en", Dir: "ltr", Title: "a<b & c", Blocks: []model.Block{
		{Kind: model.Paragraph, Inlines: []model.Inline{
			{Kind: model.Text, Text: " tab\there ", Marks: model.Bold | model.Italic | model.Strike | model.Highlight},
			{Kind: model.Break},
			{Kind: model.Isolate, Dir: "rtl", Lang: "ar", Children: []model.Inline{{Kind: model.Text, Text: "قلم"}}},
			{Kind: model.Isolate, Dir: "ltr", Lang: "en", Children: []model.Inline{{Kind: model.Text, Text: "pen"}}},
			{Kind: model.Text, Text: "one", Href: "https://example.org/a b?x=1&y=2"},
			{Kind: model.Text, Text: "two", Href: "https://example.org/a b?x=1&y=2", Marks: model.Bold},
			{Kind: model.Isolate, Dir: "rtl", Lang: "ar", Children: []model.Inline{{Kind: model.Text, Text: "123"}}},
		}},
	}}
	_, parts := write(t, d)
	wellFormed(t, parts)
	doc := parts["word/document.xml"]
	for _, want := range []string{
		"a&lt;b &amp; c",
		`<w:b/><w:bCs/><w:i/><w:iCs/><w:strike/><w:highlight w:val="yellow"/>`,
		`<w:t xml:space="preserve"> tab</w:t><w:tab/><w:t xml:space="preserve">here </w:t>`,
		`<w:br/>`,
		"<w:rtl/><w:lang w:bidi=\"ar-SA\"/></w:rPr><w:t>قلم</w:t>",
		"<w:lang w:val=\"en-US\"/></w:rPr><w:t xml:space=\"preserve\">\u2066pen\u2069</w:t>",
		// A run with no w:rtl keeps the right-to-left isolate.
		"<w:lang w:bidi=\"ar-SA\"/></w:rPr><w:t xml:space=\"preserve\">\u2067123\u2069</w:t>",
	} {
		if !strings.Contains(doc, want) {
			t.Errorf("document.xml has no %q\n%s", want, doc)
		}
	}
	// Two runs of one link make one hyperlink and one relationship.
	if n := strings.Count(doc, "<w:hyperlink "); n != 1 {
		t.Errorf("%d hyperlinks", n)
	}
	rels := parts["word/_rels/document.xml.rels"]
	if !strings.Contains(rels, `Target="https://example.org/a%20b?x=1&amp;y=2" TargetMode="External"`) {
		t.Errorf("rels = %s", rels)
	}
}

func TestBlocks(t *testing.T) {
	item := func(text string, more ...model.Block) model.Block {
		p := model.Block{Kind: model.Paragraph, Inlines: []model.Inline{{Kind: model.Text, Text: text}}}
		return model.Block{Kind: model.Item, Children: append([]model.Block{p}, more...)}
	}
	done := item("done")
	done.Checked = true
	d := model.Document{Lang: "en", Dir: "ltr", Blocks: []model.Block{
		{Kind: model.Ordered, Start: 3, Children: []model.Block{
			item("three", model.Block{Kind: model.Ordered, Start: 1, Children: []model.Block{item("nested")}}),
		}},
		{Kind: model.Ordered, Start: 1, Children: []model.Block{item("again")}},
		{Kind: model.Task, Children: []model.Block{done, item("open")}},
		{Kind: model.Quote, Children: []model.Block{
			{Kind: model.Quote, Children: []model.Block{{Kind: model.Paragraph}}},
		}},
	}}
	_, parts := write(t, d)
	wellFormed(t, parts)
	doc, num := parts["word/document.xml"], parts["word/numbering.xml"]
	for _, want := range []string{
		`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>`,
		`<w:numPr><w:ilvl w:val="1"/><w:numId w:val="2"/></w:numPr>`,
		`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>`,
		`<w14:checked w14:val="1"/>`, `<w14:checked w14:val="0"/>`, "☒", "☐",
		`<w:pStyle w:val="Quote"/><w:ind w:left="1440"/>`,
	} {
		if !strings.Contains(doc, want) {
			t.Errorf("document.xml has no %q\n%s", want, doc)
		}
	}
	if !strings.Contains(num, `<w:num w:numId="1"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="3"/>`) {
		t.Errorf("numbering.xml = %s", num)
	}
	// An empty essay with no title still has one paragraph.
	_, empty := write(t, model.Document{Lang: "en", Dir: "ltr"})
	if !strings.Contains(empty["word/document.xml"], "<w:p>") {
		t.Error("no paragraph")
	}
}
