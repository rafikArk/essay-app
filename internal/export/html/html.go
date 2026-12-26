// Package html writes the export model as one self-contained HTML file
// (contracts/formats.md "HTML"). The same model always gives the same bytes.
// The package uses pure Go only (D86).
package html

import (
	"html"
	"io"
	"strconv"
	"strings"

	"essayapp/internal/bidi"
	"essayapp/internal/doc"
	"essayapp/internal/export/model"
)

// Options changes the page for another output. The zero value is the HTML export.
type Options struct {
	// CSP replaces the Content-Security-Policy.
	CSP string
	// CSS comes after the fixed style.
	CSS string
}

// defaultCSP blocks every fetch (FR-015, FR-043).
const defaultCSP = "default-src 'none'; style-src 'unsafe-inline'"

// Write writes d as an HTML file.
func Write(w io.Writer, d model.Document) error { return WritePage(w, d, Options{}) }

// WritePage writes d as an HTML page with the changes of o.
func WritePage(w io.Writer, d model.Document, o Options) error {
	if o.CSP == "" {
		o.CSP = defaultCSP
	}
	lang, stack, digits := "en", stackLatin, ""
	if d.Lang == "ar" {
		lang, stack, digits = "ar", stackArabic, arabicCSS
	}
	p := &page{lang: lang, dir: bidi.LTR}
	if d.Dir == bidi.RTL {
		p.dir = bidi.RTL
	}

	p.raw("<!DOCTYPE html>\n<html lang=\"", lang, "\" dir=\"", p.dir, "\">\n<head>\n<meta charset=\"utf-8\">\n")
	p.raw(`<meta http-equiv="Content-Security-Policy" content="`, o.CSP, "\">\n")
	p.raw("<title>", escape(d.Title), "</title>\n<style>\n")
	p.raw("body { font-family: ", stack, "; }\n", screenCSS, digits, o.CSS)
	p.raw("</style>\n</head>\n<body>\n")
	if d.Title != "" {
		p.open("h1", ` class="title"`)
		p.raw(escape(d.Title), "</h1>\n")
	}
	p.blocks(d.Blocks)
	p.footnotes(d.Footnotes)
	p.raw("</body>\n</html>\n")
	_, err := io.WriteString(w, p.out.String())
	return err
}

type page struct {
	lang, dir string
	out       strings.Builder
}

// escape makes s safe for text and for an attribute.
func escape(s string) string { return html.EscapeString(s) }

func (p *page) raw(parts ...string) {
	for _, part := range parts {
		p.out.WriteString(part)
	}
}

// open writes a start tag. Each block gets the direction of the essay.
func (p *page) open(tag, attrs string) {
	p.raw("<", tag, attrs, ` dir="`, p.dir, `">`)
}

func (p *page) blocks(blocks []model.Block) {
	for _, b := range blocks {
		switch b.Kind {
		case model.Paragraph:
			p.textblock("p", b.Inlines)
		case model.Heading:
			// The title is h1, so it ranks above each body heading (FR-007).
			p.textblock("h"+strconv.Itoa(min(max(b.Level, 1), 3)+1), b.Inlines)
		case model.Quote:
			p.open("blockquote", "")
			p.raw("\n")
			p.blocks(b.Children)
			p.raw("</blockquote>\n")
		case model.Bullet:
			p.list("ul", "", b.Children, false)
		case model.Task:
			p.list("ul", ` class="tasks"`, b.Children, true)
		case model.Ordered:
			attrs := ""
			if b.Start != 1 {
				attrs = ` start="` + strconv.Itoa(b.Start) + `"`
			}
			p.list("ol", attrs, b.Children, false)
		}
	}
}

// textblock writes a paragraph or a heading on one line, because the style keeps spaces.
func (p *page) textblock(tag string, inlines []model.Inline) {
	p.open(tag, "")
	if len(inlines) == 0 {
		p.raw("<br>")
	}
	p.inlines(inlines)
	p.raw("</", tag, ">\n")
}

func (p *page) list(tag, attrs string, items []model.Block, tasks bool) {
	p.open(tag, attrs)
	p.raw("\n")
	for _, item := range items {
		p.open("li", "")
		switch {
		case tasks && item.Checked:
			p.raw(`<input type="checkbox" disabled checked>`)
		case tasks:
			p.raw(`<input type="checkbox" disabled>`)
		}
		// A task item keeps its first paragraph next to the box.
		if !tasks && len(item.Children) > 0 {
			p.raw("\n")
		}
		p.blocks(item.Children)
		p.raw("</li>\n")
	}
	p.raw("</", tag, ">\n")
}

// inlines writes the inlines. Inlines of one link go into one element.
func (p *page) inlines(inlines []model.Inline) {
	for i := 0; i < len(inlines); {
		href, end := inlines[i].Href, i+1
		for end < len(inlines) && inlines[end].Href == href {
			end++
		}
		linked := doc.AllowedLink(href)
		if linked {
			p.raw(`<a href="`, escape(href), `">`)
		}
		for _, in := range inlines[i:end] {
			p.inline(in)
		}
		if linked {
			p.raw("</a>")
		}
		i = end
	}
}

var markTags = []struct {
	mark model.Marks
	tag  string
}{{model.Bold, "strong"}, {model.Italic, "em"}, {model.Strike, "s"}, {model.Highlight, "mark"}}

func (p *page) inline(in model.Inline) {
	for _, m := range markTags {
		if in.Marks&m.mark != 0 {
			p.raw("<", m.tag, ">")
		}
	}
	switch in.Kind {
	case model.Text:
		p.raw(escape(in.Text))
	case model.Break:
		p.raw("<br>")
	case model.FootnoteRef:
		n := strconv.Itoa(in.FootnoteNo)
		p.raw(`<sup><a href="#fn`, n, `" id="fnref`, n, `">`, model.Number(in.FootnoteNo, p.lang), `</a></sup>`)
	case model.Isolate:
		p.raw(`<bdi dir="`, in.Dir, `"`)
		if in.Lang != "" {
			p.raw(` lang="`, escape(in.Lang), `"`)
		}
		p.raw(">")
		p.inlines(in.Children)
		p.raw("</bdi>")
	}
	for i := len(markTags) - 1; i >= 0; i-- {
		if in.Marks&markTags[i].mark != 0 {
			p.raw("</", markTags[i].tag, ">")
		}
	}
}

// footnotes writes the list at the end, with a link back to each marker.
func (p *page) footnotes(notes []model.Block) {
	if len(notes) == 0 {
		return
	}
	p.raw("<section class=\"footnotes\">\n")
	p.open("ol", "")
	p.raw("\n")
	for i, note := range notes {
		n := strconv.Itoa(i + 1)
		p.open("li", ` id="fn`+n+`"`)
		p.open("p", "")
		p.inlines(note.Inlines)
		p.raw(` <a class="back" href="#fnref`, n, "\">↩</a></p></li>\n")
	}
	p.raw("</ol>\n</section>\n")
}
