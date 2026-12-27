package model

import (
	"fmt"
	"strings"
)

var markNames = []struct {
	bit  Marks
	name string
}{{Bold, "bold"}, {Italic, "italic"}, {Strike, "strike"}, {Highlight, "highlight"}}

// Dump gives the model as text, for the tests and for tools/exportref.
func Dump(d Document) string {
	var b strings.Builder
	fmt.Fprintf(&b, "lang=%s dir=%s\ntitle %q\n\n", d.Lang, d.Dir, d.Title)
	dumpBlocks(&b, d.Blocks, d.Lang, "")
	for i, f := range d.Footnotes {
		fmt.Fprintf(&b, "\nfootnote %s\n", Number(i+1, d.Lang))
		dumpBlocks(&b, []Block{f}, d.Lang, "  ")
	}
	return b.String()
}

func dumpBlocks(b *strings.Builder, blocks []Block, lang, indent string) {
	for _, block := range blocks {
		b.WriteString(indent + block.Kind)
		if block.Level > 0 {
			fmt.Fprintf(b, " %d", block.Level)
		}
		if block.Kind == Ordered {
			fmt.Fprintf(b, " start=%d", block.Start)
		}
		if block.Checked {
			b.WriteString(" checked")
		}
		if block.LeadDir != "" {
			b.WriteString(" lead=" + block.LeadDir)
		}
		b.WriteByte('\n')
		dumpInlines(b, block.Inlines, lang, indent+"  ")
		dumpBlocks(b, block.Children, lang, indent+"  ")
	}
}

func dumpInlines(b *strings.Builder, inlines []Inline, lang, indent string) {
	for _, in := range inlines {
		b.WriteString(indent + in.Kind)
		switch in.Kind {
		case Text:
			fmt.Fprintf(b, " %q", in.Text)
		case FootnoteRef:
			fmt.Fprintf(b, " %d %s", in.FootnoteNo, Number(in.FootnoteNo, lang))
		case Isolate:
			b.WriteString(" " + in.Dir)
			if in.Lang != "" {
				b.WriteString(" lang=" + in.Lang)
			}
		}
		for _, m := range markNames {
			if in.Marks&m.bit != 0 {
				b.WriteString(" [" + m.name + "]")
			}
		}
		if in.Href != "" {
			b.WriteString(" <" + in.Href + ">")
		}
		b.WriteByte('\n')
		dumpInlines(b, in.Children, lang, indent+"  ")
	}
}
