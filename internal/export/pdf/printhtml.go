// Package pdf prepares the HTML page that WebKit prints, and adds the page numbers
// to the PDF file (research R1 to R3). The package uses pure Go only (D86).
package pdf

import (
	"encoding/base64"
	"io/fs"
	"strings"

	"essayapp/internal/bidi"
	"essayapp/internal/export/html"
	"essayapp/internal/export/model"
)

// printCSP adds the fonts of the page to the policy of the HTML export. It still blocks
// every fetch.
const printCSP = "default-src 'none'; style-src 'unsafe-inline'; font-src data:"

// checkboxCSS draws the boxes of a checklist in black. The boxes of WebKit have the
// colors of the desktop theme. A checked box is solid.
const checkboxCSS = `input[type="checkbox"] { appearance: none; width: 0.75em; height: 0.75em; margin: 0 0.4em; border: 1px solid #000; background: #fff; print-color-adjust: exact; }
input[type="checkbox"]:checked { background: #000; }
`

// PrintHTML gives the page of a PDF export. paper is "letter", or A4 for each other value.
// fonts holds the font files of the app at its root.
func PrintHTML(d model.Document, paper string, fonts fs.FS) (string, error) {
	size := "A4"
	if paper == "letter" {
		size = "letter"
	}
	var css strings.Builder
	for _, face := range faces(d) {
		data, err := fs.ReadFile(fonts, face+".ttf")
		if err != nil {
			return "", err
		}
		file, style, _ := strings.Cut(face, "-")
		family := map[string]string{"NotoSerif": "Noto Serif", "NotoNaskhArabic": "Noto Naskh Arabic"}[file]
		weight, slant := "400", "normal"
		if strings.HasPrefix(style, "Bold") {
			weight = "700"
		}
		if strings.HasSuffix(style, "Italic") {
			slant = "italic"
		}
		css.WriteString(`@font-face { font-family: "` + family + `"; font-weight: ` + weight +
			`; font-style: ` + slant + `; src: url(data:font/ttf;base64,` +
			base64.StdEncoding.EncodeToString(data) + `) format("truetype"); }` + "\n")
	}
	css.WriteString("@page { size: " + size + "; margin: 20mm; }\nhtml, body { color: #000; background: #fff; }\n" + checkboxCSS)

	var out strings.Builder
	if err := html.WritePage(&out, d, html.Options{CSP: printCSP, CSS: css.String()}); err != nil {
		return "", err
	}
	return out.String(), nil
}

// use is the text that the document has.
type use struct {
	arabic, bold, italic, boldItalic bool
}

func (u *use) text(s string) {
	u.arabic = u.arabic || strings.IndexFunc(s, bidi.IsRTL) >= 0
}

func (u *use) inlines(inlines []model.Inline, heading bool) {
	for _, in := range inlines {
		u.text(in.Text)
		bold := heading || in.Marks&model.Bold != 0
		italic := in.Marks&model.Italic != 0
		u.bold = u.bold || bold && !italic
		u.italic = u.italic || italic && !bold
		u.boldItalic = u.boldItalic || italic && bold
		u.inlines(in.Children, bold)
	}
}

func (u *use) blocks(blocks []model.Block) {
	for _, b := range blocks {
		heading := b.Kind == model.Heading
		u.bold = u.bold || heading
		u.inlines(b.Inlines, heading)
		u.blocks(b.Children)
	}
}

// faces gives the names of the font files that the document needs. A missing face makes
// WebKit draw its own bold, which doubles the size of the PDF (research R3).
func faces(d model.Document) []string {
	// Noto Serif is always there, for Latin text and for signs that Naskh does not have.
	u := use{arabic: d.Lang == "ar", bold: d.Title != ""}
	u.text(d.Title)
	u.blocks(d.Blocks)
	u.blocks(d.Footnotes)

	out := []string{"NotoSerif-Regular"}
	if u.bold {
		out = append(out, "NotoSerif-Bold")
	}
	if u.italic {
		out = append(out, "NotoSerif-Italic")
	}
	if u.boldItalic {
		out = append(out, "NotoSerif-BoldItalic")
	}
	// Naskh has no italic face.
	if u.arabic {
		out = append(out, "NotoNaskhArabic-Regular")
		if u.bold || u.boldItalic {
			out = append(out, "NotoNaskhArabic-Bold")
		}
	}
	return out
}
