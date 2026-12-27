package model

import (
	"cmp"
	"slices"
	"strings"
	"unicode"

	"essayapp/internal/bidi"
	"essayapp/internal/doc"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

// Build makes the model of a sheet. The options add Outline and Notes (FR-020).
func Build(sheet library.Sheet, list []notes.Note, opts Options) (Document, error) {
	root, err := doc.Parse(sheet.DocJSON)
	if err != nil {
		return Document{}, err
	}
	d := Document{Lang: sheet.Lang, Dir: bidi.LTR, Title: sheet.Title}
	if d.Lang == "ar" {
		d.Dir = bidi.RTL
	}
	b := builder{d: &d}
	d.Blocks = b.blocks(root.Content)
	if err := b.method(root, sheet.Topic, list, opts); err != nil {
		return Document{}, err
	}
	return d, nil
}

type builder struct{ d *Document }

var listKinds = map[string]string{"bulletList": Bullet, "orderedList": Ordered, "taskList": Task}

func (b builder) blocks(nodes []*doc.Node) []Block {
	var out []Block
	for _, n := range nodes {
		switch {
		case n == nil:
		case n.Type == "paragraph":
			out = append(out, b.textblock(Block{Kind: Paragraph}, n))
		case n.Type == "heading":
			level := min(max(number(n.Attrs["level"]), 1), 3)
			out = append(out, b.textblock(Block{Kind: Heading, Level: level}, n))
		case n.Type == "blockquote":
			out = append(out, Block{Kind: Quote, Children: b.blocks(n.Content)})
		case listKinds[n.Type] != "":
			list := Block{Kind: listKinds[n.Type]}
			if list.Kind == Ordered {
				list.Start = 1
				if start, ok := n.Attrs["start"].(float64); ok {
					list.Start = int(start)
				}
			}
			for _, item := range n.Content {
				if item == nil {
					continue
				}
				checked, _ := item.Attrs["checked"].(bool)
				list.Children = append(list.Children,
					Block{Kind: Item, Checked: checked, Children: b.blocks(item.Content)})
			}
			out = append(out, list)
		}
	}
	return out
}

func number(attr any) int {
	n, _ := attr.(float64)
	return int(n)
}

// atom stands for a footnote or a hard break in the flat text, as in the editor.
const atom = "\uFFFC"

// piece is one inline node and its place in the flat text, in byte offsets.
type piece struct {
	from, to int
	inline   Inline
	term     string // the language of a foreignTerm mark
}

func (b builder) textblock(block Block, n *doc.Node) Block {
	var flat strings.Builder
	var pieces []piece
	for _, child := range n.Content {
		if child == nil {
			continue
		}
		p := piece{from: flat.Len()}
		p.inline.Marks, p.inline.Href, p.term = marksOf(child.Marks)
		switch child.Type {
		case "text":
			p.inline.Kind, p.inline.Text = Text, child.Text
			flat.WriteString(child.Text)
		case "hardBreak":
			p.inline.Kind = Break
			flat.WriteString(atom)
		case "footnote":
			text, _ := child.Attrs["text"].(string)
			b.d.Footnotes = append(b.d.Footnotes, b.footnote(text))
			p.inline.Kind, p.inline.FootnoteNo = FootnoteRef, len(b.d.Footnotes)
			flat.WriteString(atom)
		default:
			continue
		}
		p.to = flat.Len()
		pieces = append(pieces, p)
	}
	text := flat.String()
	block.LeadDir = bidi.FirstStrong(text)
	block.Inlines = nest(text, pieces, isolates(text, pieces, b.d.Lang), 0, len(text))
	return block
}

// footnote makes the paragraph of a footnote or of a line of the optional sections. It has the isolation of the text (001 FR-031).
func (b builder) footnote(text string) Block {
	block := Block{Kind: Paragraph, LeadDir: bidi.FirstStrong(text)}
	if text != "" {
		pieces := []piece{{to: len(text), inline: Inline{Kind: Text, Text: text}}}
		block.Inlines = nest(text, pieces, isolates(text, pieces, b.d.Lang), 0, len(text))
	}
	return block
}

var markBits = map[string]Marks{"bold": Bold, "italic": Italic, "strike": Strike, "highlight": Highlight}

func marksOf(marks []doc.Mark) (set Marks, href, term string) {
	for _, m := range marks {
		switch m.Type {
		case "link":
			href, _ = m.Attrs["href"].(string)
		case "foreignTerm":
			term, _ = m.Attrs["lang"].(string)
		default:
			set |= markBits[m.Type]
		}
	}
	return set, href, term
}

// interval is a range of the flat text that needs isolation.
type interval struct {
	from, to  int
	dir, lang string // lang is set for a foreign term
	quote     bool
}

// isolates applies the isolate tree rules (data-model.md). The result has no crossing ranges.
// It is sorted by start and then by length, the longest first.
func isolates(text string, pieces []piece, essayLang string) []interval {
	var terms []interval
	for _, p := range pieces {
		if p.term == "" {
			continue
		}
		if last := len(terms) - 1; last >= 0 && terms[last].to == p.from && terms[last].lang == p.term {
			terms[last].to = p.to
			continue
		}
		dir := bidi.LTR
		if p.term == "ar" {
			dir = bidi.RTL
		}
		terms = append(terms, interval{from: p.from, to: p.to, dir: dir, lang: p.term})
	}

	out := slices.Clone(terms)
	for _, s := range bidi.FindSpans(text, essayLang) {
		span := interval{from: s.From, to: s.To, dir: s.Dir, quote: s.Kind == bidi.Quote}
		for _, part := range cut(text, span, terms) {
			// A term replaces a run inside it, and a quote with the same range.
			replaced := slices.ContainsFunc(terms, func(t interval) bool {
				same := t.from == part.from && t.to == part.to
				within := t.from <= part.from && t.to >= part.to
				return t.dir == part.dir && (same || within && !part.quote)
			})
			// A quote and a run with the same range make one isolate. The quote comes first.
			double := slices.ContainsFunc(out, func(o interval) bool {
				return o.from == part.from && o.to == part.to && o.dir == part.dir
			})
			if !replaced && !double {
				out = append(out, part)
			}
		}
	}
	slices.SortStableFunc(out, func(a, b interval) int {
		return cmp.Or(a.from-b.from, b.to-a.to)
	})
	return out
}

// cut divides a span at each edge of a term that it crosses. A part of a cut span stays
// only when it has a letter of the direction of the span.
func cut(text string, span interval, terms []interval) []interval {
	edges := []int{span.from, span.to}
	for _, t := range terms {
		if t.from < span.from && span.from < t.to && t.to < span.to {
			edges = append(edges, t.to)
		}
		if span.from < t.from && t.from < span.to && span.to < t.to {
			edges = append(edges, t.from)
		}
	}
	if len(edges) == 2 {
		return []interval{span}
	}
	slices.Sort(edges)
	letter := bidi.IsLTR
	if span.dir == bidi.RTL {
		letter = bidi.IsRTL
	}
	var out []interval
	for i := 1; i < len(edges); i++ {
		part := span
		raw := text[edges[i-1]:edges[i]]
		trimmed := strings.TrimLeftFunc(raw, unicode.IsSpace)
		part.from = edges[i] - len(trimmed)
		part.to = part.from + len(strings.TrimRightFunc(trimmed, unicode.IsSpace))
		if strings.IndexFunc(text[part.from:part.to], letter) >= 0 {
			out = append(out, part)
		}
	}
	return out
}

// nest makes the inlines of the range [from, to). ranges are inside this range.
func nest(text string, pieces []piece, ranges []interval, from, to int) []Inline {
	var out []Inline
	at := from
	for i := 0; i < len(ranges); {
		r := ranges[i]
		next := i + 1
		for next < len(ranges) && ranges[next].from < r.to {
			next++
		}
		out = append(out, plain(text, pieces, at, r.from)...)
		out = append(out, Inline{Kind: Isolate, Dir: r.dir, Lang: r.lang,
			Children: nest(text, pieces, ranges[i+1:next], r.from, r.to)})
		at, i = r.to, next
	}
	return append(out, plain(text, pieces, at, to)...)
}

// plain gives the inlines of the range [from, to), which has no isolate.
func plain(text string, pieces []piece, from, to int) []Inline {
	var out []Inline
	for _, p := range pieces {
		start, end := max(p.from, from), min(p.to, to)
		if start >= end {
			continue
		}
		in := p.inline
		if in.Kind == Text {
			in.Text = text[start:end]
			// Two nodes with the same formats differ only in a foreignTerm mark.
			if last := len(out) - 1; last >= 0 && out[last].Kind == Text &&
				out[last].Marks == in.Marks && out[last].Href == in.Href {
				out[last].Text += in.Text
				continue
			}
		}
		out = append(out, in)
	}
	return out
}
