package docx_test

import (
	"archive/zip"
	"bytes"
	"fmt"
	"io"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/doc"
)

const (
	wNS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
		`xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
		`xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ` +
		`xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ` +
		`xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ` +
		`xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ` +
		`xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" ` +
		`xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ` +
		`xmlns:v="urn:schemas-microsoft-com:vml" ` +
		`xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"`
	relNS   = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/"
	coreXML = `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
		`xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>%s</dc:title></cp:coreProperties>`
)

// zipParts makes a zip file of the parts, in the order of their names.
func zipParts(t *testing.T, parts map[string]string) []byte {
	t.Helper()
	var out bytes.Buffer
	zw := zip.NewWriter(&out)
	var names []string
	for name := range parts {
		names = append(names, name)
	}
	slices.Sort(names)
	for _, name := range names {
		f, err := zw.Create(name)
		if err == nil {
			_, err = io.WriteString(f, parts[name])
		}
		if err != nil {
			t.Fatal(err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

// parts makes the parts of a DOCX file with this body.
func parts(body string) map[string]string {
	return map[string]string{
		"word/document.xml": `<w:document ` + wNS + `><w:body>` + body + `</w:body></w:document>`,
		"word/_rels/document.xml.rels": `<Relationships>` +
			`<Relationship Id="s" Type="` + relNS + `styles" Target="styles.xml"/>` +
			`<Relationship Id="n" Type="` + relNS + `numbering" Target="/word/numbering.xml"/>` +
			`<Relationship Id="f" Type="` + relNS + `footnotes" Target="footnotes.xml"/>` +
			`<Relationship Id="e" Type="` + relNS + `endnotes" Target="endnotes.xml"/>` +
			`<Relationship Id="web" Type="` + relNS + `hyperlink" Target="https://example.org/a" TargetMode="External"/>` +
			`<Relationship Id="file" Type="` + relNS + `hyperlink" Target="file:///etc/passwd" TargetMode="External"/>` +
			`<Relationship Id="far" Type="` + relNS + `image" Target="http://192.0.2.1/a.png" TargetMode="External"/>` +
			`</Relationships>`,
		"word/styles.xml":    `<w:styles ` + wNS + `>` + styles + `</w:styles>`,
		"word/numbering.xml": `<w:numbering ` + wNS + `>` + numbering + `</w:numbering>`,
	}
}

func style(id, name, based, pPr string) string {
	if based != "" {
		based = `<w:basedOn w:val="` + based + `"/>`
	}
	return `<w:style w:type="paragraph" w:styleId="` + id + `"><w:name w:val="` + name + `"/>` + based +
		`<w:pPr>` + pPr + `</w:pPr></w:style>`
}

var styles = style("T", "Title", "", "") +
	style("H1", "heading 1", "", `<w:outlineLvl w:val="0"/>`) +
	style("H2", "Heading 2", "", "") +
	style("H4", "heading 4", "", "") +
	style("Mine", "My heading", "Mid", "") +
	style("Mid", "Middle", "H2", "") +
	style("Lvl", "Chapter", "", `<w:outlineLvl w:val="1"/>`) +
	style("Q", "Intense Quote", "", "") +
	style("Q2", "My quote", "Q", "") +
	style("Block", "Block Text", "", "") +
	style("LB", "List Bullet", "", `<w:numPr><w:numId w:val="1"/></w:numPr>`) +
	style("Loop", "Loop", "Loop2", "") +
	style("Loop2", "Loop 2", "Loop", "")

func abstract(id, format string) string {
	out := `<w:abstractNum w:abstractNumId="` + id + `">`
	for i := range 3 {
		out += fmt.Sprintf(`<w:lvl w:ilvl="%d"><w:start w:val="1"/><w:numFmt w:val="%s"/></w:lvl>`, i, format)
	}
	return out + `</w:abstractNum>`
}

// Number 1 is a bullet list, 2 counts from 1, 3 counts from 5, and 4 has no mark.
var numbering = abstract("0", "bullet") + abstract("1", "decimal") + abstract("2", "none") +
	`<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>` +
	`<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>` +
	`<w:num w:numId="3"><w:abstractNumId w:val="1"/>` +
	`<w:lvlOverride w:ilvl="0"><w:startOverride w:val="5"/></w:lvlOverride></w:num>` +
	`<w:num w:numId="4"><w:abstractNumId w:val="2"/></w:num>`

// p is a paragraph. props is the content of w:pPr.
func p(props, content string) string {
	return `<w:p><w:pPr>` + props + `</w:pPr>` + content + `</w:p>`
}

// r is a run with a text. props is the content of w:rPr.
func r(props, text string) string {
	return `<w:r><w:rPr>` + props + `</w:rPr><w:t xml:space="preserve">` + text + `</w:t></w:r>`
}

func para(text string) string { return p("", r("", text)) }

func styled(id, text string) string { return p(`<w:pStyle w:val="`+id+`"/>`, r("", text)) }

func num(level, id int, text string) string {
	return p(fmt.Sprintf(`<w:numPr><w:ilvl w:val="%d"/><w:numId w:val="%d"/></w:numPr>`, level, id), r("", text))
}

// dump shows a document in a short form.
func dump(n *doc.Node) string {
	switch n.Type {
	case "text":
		var marks []string
		for _, m := range n.Marks {
			name := m.Type
			for _, key := range []string{"href", "lang"} {
				if v, ok := m.Attrs[key]; ok {
					name += "=" + v.(string)
				}
			}
			marks = append(marks, name)
		}
		if marks != nil {
			return fmt.Sprintf("%q{%s}", n.Text, strings.Join(marks, ","))
		}
		return fmt.Sprintf("%q", n.Text)
	case "hardBreak":
		return "br"
	case "footnote":
		return fmt.Sprintf("fn%q", n.Attrs["text"])
	}
	name := n.Type
	switch n.Type {
	case "heading":
		name = fmt.Sprint("h", n.Attrs["level"])
	case "paragraph":
		name = "p"
	case "orderedList":
		name = fmt.Sprint("ol", n.Attrs["start"])
	case "taskItem":
		name = fmt.Sprint("task", n.Attrs["checked"])
	}
	var children []string
	for _, c := range n.Content {
		children = append(children, dump(c))
	}
	return name + "(" + strings.Join(children, " ") + ")"
}

func dumpBlocks(root *doc.Node) string {
	s := dump(root)
	return strings.TrimSuffix(strings.TrimPrefix(s, "doc("), ")")
}
