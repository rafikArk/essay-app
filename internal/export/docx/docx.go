// Package docx writes the export model as an Office Open XML document (research R6 and R7).
// The same model always gives the same bytes. The package uses pure Go only (D86).
package docx

import (
	"archive/zip"
	"encoding/xml"
	"io"
	"strings"
	"time"
	"unicode"

	"essayapp/internal/bidi"
	"essayapp/internal/export/model"
)

// The isolate characters of research R6.
const (
	lri = "\u2066"
	rli = "\u2067"
	pdi = "\u2069"
)

// Write writes d as a DOCX file.
func Write(w io.Writer, d model.Document) error {
	b := &builder{rtl: d.Dir == bidi.RTL, links: map[string]string{}}
	// The body comes first, because it makes the list numbers and the links.
	document := b.document(d)
	parts := []struct{ name, body string }{
		{"[Content_Types].xml", contentTypes},
		{"_rels/.rels", packageRels},
		{"docProps/core.xml", coreXML(d)},
		{"docProps/app.xml", appXML},
		{"word/document.xml", document},
		{"word/styles.xml", stylesXML},
		{"word/numbering.xml", b.numberingXML()},
		{"word/footnotes.xml", b.footnotesXML(d.Footnotes)},
		{"word/settings.xml", settingsXML},
		{"word/_rels/document.xml.rels", b.documentRels()},
	}
	zw := zip.NewWriter(w)
	fixed := time.Date(1980, 1, 1, 0, 0, 0, 0, time.UTC)
	for _, p := range parts {
		f, err := zw.CreateHeader(&zip.FileHeader{Name: p.name, Method: zip.Deflate, Modified: fixed})
		if err != nil {
			return err
		}
		if _, err := io.WriteString(f, p.body); err != nil {
			return err
		}
	}
	return zw.Close()
}

type builder struct {
	rtl bool // the essay is Arabic
	out strings.Builder
	// links maps an address to its relationship id. hrefs keeps the order.
	links map[string]string
	hrefs []string
	nums  []listNum
}

// props are the properties of a paragraph.
type props struct {
	style string
	num   int // the list number id, 0 for none
	level int // the list level
	// left and hanging are the indent in twentieths of a point.
	left, hanging int
}

// paragraph writes one paragraph. content holds its runs as XML.
func (b *builder) paragraph(p props, content string) {
	var pPr strings.Builder
	if p.style != "" {
		pPr.WriteString(`<w:pStyle w:val="` + p.style + `"/>`)
	}
	if p.num > 0 {
		pPr.WriteString(`<w:numPr><w:ilvl w:val="` + itoa(p.level) + `"/><w:numId w:val="` + itoa(p.num) + `"/></w:numPr>`)
	}
	if b.rtl {
		pPr.WriteString(`<w:bidi/>`)
	}
	if p.left > 0 {
		pPr.WriteString(`<w:ind w:left="` + itoa(p.left) + `"`)
		if p.hanging > 0 {
			pPr.WriteString(` w:hanging="` + itoa(p.hanging) + `"`)
		}
		pPr.WriteString(`/>`)
	}
	b.out.WriteString("<w:p>")
	if pPr.Len() > 0 {
		b.out.WriteString("<w:pPr>" + pPr.String() + "</w:pPr>")
	}
	// The line break is between two paragraphs, so that a golden file has a readable diff.
	b.out.WriteString(content + "</w:p>\n")
}

// piece is one run before it becomes XML.
type piece struct {
	kind       string // model.Text, model.Break, or model.FootnoteRef
	text       string
	marks      model.Marks
	href, lang string
	note       int
}

// flatten gives the runs of the inlines. The isolate characters go into the first and the
// last text run of an isolate, so that they have the direction of its letters. A right-to-left
// isolate gets no characters when its first run already has w:rtl (004 plan D5).
func flatten(inlines []model.Inline, lang string) []piece {
	var out []piece
	for _, in := range inlines {
		if in.Kind != model.Isolate {
			out = append(out, piece{kind: in.Kind, text: in.Text, marks: in.Marks,
				href: in.Href, lang: lang, note: in.FootnoteNo})
			continue
		}
		termLang := lang
		if in.Lang != "" {
			termLang = in.Lang
		}
		inner := flatten(in.Children, termLang)
		if len(inner) == 0 {
			continue
		}
		open := lri
		if in.Dir == bidi.RTL {
			// LibreOffice draws quote marks on top of letters when U+2067 and w:rtl are both there.
			if first := inner[0]; first.kind == model.Text && hasRTL(first.text) {
				out = append(out, inner...)
				continue
			}
			open = rli
		}
		if first := inner[0]; first.kind == model.Text {
			inner[0].text = open + first.text
		} else {
			mark := piece{kind: model.Text, text: open, href: first.href, lang: termLang}
			inner = append([]piece{mark}, inner...)
		}
		if last := inner[len(inner)-1]; last.kind == model.Text {
			inner[len(inner)-1].text += pdi
		} else {
			inner = append(inner, piece{kind: model.Text, text: pdi, href: last.href, lang: termLang})
		}
		out = append(out, inner...)
	}
	return out
}

// hasRTL reports whether the run of this text gets w:rtl.
func hasRTL(s string) bool { return strings.IndexFunc(s, bidi.IsRTL) >= 0 }

// runs gives the XML of the inlines. Runs of one link go into one hyperlink.
func (b *builder) runs(inlines []model.Inline) string {
	var out strings.Builder
	pieces := flatten(inlines, "")
	for i := 0; i < len(pieces); {
		href, end := pieces[i].href, i+1
		for end < len(pieces) && pieces[end].href == href {
			end++
		}
		if href != "" {
			out.WriteString(`<w:hyperlink r:id="` + b.link(href) + `">`)
		}
		for _, p := range pieces[i:end] {
			out.WriteString(run(p))
		}
		if href != "" {
			out.WriteString(`</w:hyperlink>`)
		}
		i = end
	}
	return out.String()
}

// markXML is in the order that the schema of w:rPr gives.
var markXML = []struct {
	mark model.Marks
	xml  string
}{
	{model.Bold, `<w:b/><w:bCs/>`},
	{model.Italic, `<w:i/><w:iCs/>`},
	{model.Strike, `<w:strike/>`},
	{model.Highlight, `<w:highlight w:val="yellow"/>`},
}

var langXML = map[string]string{"en": `<w:lang w:val="en-US"/>`, "ar": `<w:lang w:bidi="ar-SA"/>`}

func run(p piece) string {
	var rPr, content strings.Builder
	switch {
	case p.kind == model.FootnoteRef:
		rPr.WriteString(`<w:rStyle w:val="FootnoteReference"/>`)
	case p.href != "":
		rPr.WriteString(`<w:rStyle w:val="Hyperlink"/>`)
	}
	for _, m := range markXML {
		if p.marks&m.mark != 0 {
			rPr.WriteString(m.xml)
		}
	}
	switch p.kind {
	case model.Break:
		content.WriteString(`<w:br/>`)
	case model.FootnoteRef:
		content.WriteString(`<w:footnoteReference w:id="` + itoa(p.note) + `"/>`)
	default:
		if hasRTL(p.text) {
			rPr.WriteString(`<w:rtl/>`)
		}
		rPr.WriteString(langXML[p.lang])
		for i, part := range strings.Split(p.text, "\t") {
			if i > 0 {
				content.WriteString(`<w:tab/>`)
			}
			content.WriteString(text(part))
		}
	}
	if rPr.Len() == 0 {
		return "<w:r>" + content.String() + "</w:r>"
	}
	return "<w:r><w:rPr>" + rPr.String() + "</w:rPr>" + content.String() + "</w:r>"
}

// text gives a w:t element. Word drops spaces at the ends without xml:space.
func text(s string) string {
	if s == "" {
		return ""
	}
	preserve := func(r rune) bool { return unicode.IsSpace(r) || unicode.Is(unicode.Bidi_Control, r) }
	if strings.TrimFunc(s, preserve) != s {
		return `<w:t xml:space="preserve">` + escape(s) + `</w:t>`
	}
	return `<w:t>` + escape(s) + `</w:t>`
}

// escape makes s safe for XML text and for an attribute.
func escape(s string) string {
	var out strings.Builder
	// The writes of a strings.Builder do not fail.
	_ = xml.EscapeText(&out, []byte(s))
	return out.String()
}
