// Package model turns a sheet into one tree that each export writer reads
// (data-model.md "Export model", research R5). A writer does not call the bidi code.
package model

import (
	"strconv"
	"strings"
)

// Block kinds. A list block holds Item blocks.
const (
	Paragraph = "paragraph"
	Heading   = "heading"
	Bullet    = "bullet"
	Ordered   = "ordered"
	Task      = "task"
	Item      = "item"
	Quote     = "quote"
)

// Inline kinds.
const (
	Text        = "text"
	Break       = "break"
	FootnoteRef = "footnoteRef"
	Isolate     = "isolate"
)

// Marks is the set of formats of an inline. A link is the Href field.
type Marks uint8

// The formats.
const (
	Bold Marks = 1 << iota
	Italic
	Strike
	Highlight
)

// Document is one essay, ready to write.
type Document struct {
	Lang, Dir string
	Title     string
	Blocks    []Block
	// Footnotes are paragraphs in document order. The number is the index + 1.
	Footnotes []Block
	Outline   *Outline
	Notes     []Note
}

// Block is a block of the essay.
type Block struct {
	Kind    string
	Level   int  // heading: 1 to 3
	Start   int  // ordered list: the first number
	Checked bool // item of a task list
	Inlines []Inline
	// Children are the items of a list, or the blocks of an item or a quote.
	Children []Block
	// LeadDir is the direction of the first strong letter of a paragraph or a heading.
	LeadDir string
}

// Inline is a part of a paragraph. An isolate holds other inlines.
type Inline struct {
	Kind       string
	Text       string
	Marks      Marks
	Href       string
	FootnoteNo int
	Dir, Lang  string // isolate only. Lang is set for a foreign term.
	Children   []Inline
}

// Outline is the topic and the outline of the essay.
type Outline struct {
	Topic string
	Items []OutlineItem
}

// OutlineItem is one line of the outline. Level is 1 to 3.
type OutlineItem struct {
	Text  string
	Level int
}

// Note is one note of the method material. Label is in the essay language.
type Note struct {
	Label  string
	Blocks []Block
}

// Options selects the optional sections.
type Options struct {
	Outline, Notes bool
}

// Number gives a generated number (list, footnote, page) in the digits of the essay language
// (plan D9). The MD and DOCX writers do not use it, because they keep 0 to 9.
func Number(n int, lang string) string {
	digits := strconv.Itoa(n)
	if lang != "ar" {
		return digits
	}
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r - '0' + '٠'
		}
		return r
	}, digits)
}
