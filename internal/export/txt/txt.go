// Package txt writes the export model as a plain text file (contracts/formats.md "TXT",
// research R10). The same model always gives the same bytes.
package txt

import (
	"io"
	"strings"

	"essayapp/internal/bidi"
	"essayapp/internal/doc"
	"essayapp/internal/export/model"
)

const indent = "    "

// Write writes d as a UTF-8 text file with LF line ends and no byte order mark.
func Write(w io.Writer, d model.Document) error {
	p := page{lang: d.Lang, dir: d.Dir}
	var parts []string
	if d.Title != "" {
		parts = append(parts, model.LeadMark(bidi.FirstStrong(d.Title), d.Dir)+d.Title)
	}
	if body := p.blocks(d.Blocks, "\n\n"); body != "" {
		parts = append(parts, body)
	}
	var notes []string
	for i, note := range d.Footnotes {
		line := "[" + model.Number(i+1, d.Lang) + "]"
		if s := p.inlines(note.Inlines); s != "" {
			line += " " + model.LeadMark(note.LeadDir, d.Dir) + s
		}
		notes = append(notes, line)
	}
	if len(notes) > 0 {
		parts = append(parts, "---\n"+strings.Join(notes, "\n"))
	}
	if len(parts) == 0 {
		return nil
	}
	_, err := io.WriteString(w, strings.Join(parts, "\n\n")+"\n")
	return err
}

type page struct{ lang, dir string }

// blocks gives the blocks with gap between them. An empty paragraph goes away.
func (p page) blocks(blocks []model.Block, gap string) string {
	var out []string
	for _, b := range blocks {
		var chunk string
		switch b.Kind {
		case model.Paragraph:
			if s := p.inlines(b.Inlines); s != "" {
				chunk = model.LeadMark(b.LeadDir, p.dir) + s
			}
		case model.Heading:
			if s := strings.ReplaceAll(p.inlines(b.Inlines), "\n", " "); s != "" {
				chunk = model.LeadMark(b.LeadDir, p.dir) + s
			}
		case model.Quote:
			chunk = shift(p.blocks(b.Children, "\n\n"))
		case model.Bullet, model.Ordered, model.Task:
			chunk = p.list(b)
		}
		if chunk != "" {
			out = append(out, chunk)
		}
	}
	return strings.Join(out, gap)
}

// shift puts the indent before each line that has text.
func shift(s string) string {
	lines := strings.Split(s, "\n")
	for i, line := range lines {
		if line != "" {
			lines[i] = indent + line
		}
	}
	return strings.Join(lines, "\n")
}

// list gives one line for each item. The other lines of an item get one level of indent.
func (p page) list(list model.Block) string {
	var items []string
	for i, item := range list.Children {
		marker := "-"
		switch list.Kind {
		case model.Ordered:
			marker = model.Number(list.Start+i, p.lang) + "."
		case model.Task:
			marker = "[ ]"
			if item.Checked {
				marker = "[x]"
			}
		}
		// An item with no text in its first paragraph starts its blocks on the next line.
		first, rest := "", item.Children
		if len(rest) > 0 && rest[0].Kind == model.Paragraph {
			first, rest = p.blocks(rest[:1], ""), rest[1:]
		}
		head, more, _ := strings.Cut(first, "\n")
		if head != "" {
			marker += " " + head
		}
		for _, tail := range []string{more, p.blocks(rest, "\n")} {
			if tail != "" {
				marker += "\n" + shift(tail)
			}
		}
		items = append(items, marker)
	}
	return strings.Join(items, "\n")
}

// inlines gives the text with no formats. A link address follows the text of the link.
func (p page) inlines(inlines []model.Inline) string {
	row := model.Flatten(inlines)
	var out, label strings.Builder
	for i, in := range row {
		var s string
		switch in.Kind {
		case model.Break:
			s = "\n"
		case model.FootnoteRef:
			s = "[" + model.Number(in.FootnoteNo, p.lang) + "]"
		case model.Text:
			s = strings.ReplaceAll(in.Text, "\n", " ")
		case model.Control:
			s = in.Text
		}
		out.WriteString(s)
		if in.Kind == model.Control || !doc.AllowedLink(in.Href) {
			continue
		}
		label.WriteString(s)
		if nextHref(row[i+1:]) != in.Href {
			if label.String() != in.Href {
				out.WriteString(" (" + in.Href + ")")
			}
			label.Reset()
		}
	}
	return out.String()
}

// nextHref gives the link of the first inline that is not an isolate character.
func nextHref(row []model.Inline) string {
	for _, in := range row {
		if in.Kind != model.Control {
			return in.Href
		}
	}
	return ""
}
