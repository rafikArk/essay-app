// Package build makes the ProseMirror nodes of an imported essay.
// The readers import this package, and package importer imports the readers.
package build

import (
	"math"
	"path/filepath"
	"strings"

	"essayapp/internal/doc"
)

// Essay is the result of a reader.
type Essay struct {
	Title   string
	Doc     *doc.Node
	Dropped []string // codes of dropped content (004 data-model)
	Text    string   // the text that sets the language of the essay
}

// FileTitle is the title of a file that gives no title: its name with no extension.
func FileTitle(path string) string {
	name := filepath.Base(path)
	name = strings.ToValidUTF8(strings.TrimSuffix(name, filepath.Ext(name)), "")
	return doc.StripBidi(name)
}

func node(typ string, content []*doc.Node) *doc.Node {
	return &doc.Node{Type: typ, Content: content}
}

// Doc is the root node.
func Doc(blocks ...*doc.Node) *doc.Node { return node("doc", blocks) }

// Paragraph is a paragraph of inline nodes.
func Paragraph(inline ...*doc.Node) *doc.Node { return node("paragraph", compact(inline)) }

// Heading is a heading. HeadingLevels sets the final level.
func Heading(level int, inline ...*doc.Node) *doc.Node {
	n := node("heading", compact(inline))
	n.Attrs = map[string]any{"level": level}
	return n
}

// Blockquote is a quote.
func Blockquote(blocks ...*doc.Node) *doc.Node { return node("blockquote", blocks) }

// BulletList is a list with bullets.
func BulletList(items ...*doc.Node) *doc.Node { return node("bulletList", items) }

// OrderedList is a numbered list that starts at start.
func OrderedList(start int, items ...*doc.Node) *doc.Node {
	n := node("orderedList", items)
	n.Attrs = map[string]any{"start": start}
	return n
}

// TaskList is a checklist.
func TaskList(items ...*doc.Node) *doc.Node { return node("taskList", items) }

// ListItem is an item of a bullet list or a numbered list.
func ListItem(blocks ...*doc.Node) *doc.Node { return node("listItem", blocks) }

// TaskItem is an item of a checklist.
func TaskItem(checked bool, blocks ...*doc.Node) *doc.Node {
	n := node("taskItem", blocks)
	n.Attrs = map[string]any{"checked": checked}
	return n
}

// Text is a text node. It gives nil for an empty text.
func Text(text string, marks ...doc.Mark) *doc.Node {
	if text == "" {
		return nil
	}
	return &doc.Node{Type: "text", Text: text, Marks: marks}
}

// HardBreak is a line break inside a paragraph.
func HardBreak() *doc.Node { return &doc.Node{Type: "hardBreak"} }

// Footnote is a footnote with a new id.
func Footnote(text string) *doc.Node {
	return &doc.Node{Type: "footnote", Attrs: map[string]any{"id": doc.NewID(), "text": text}}
}

// Bold, Italic, Strike, and Highlight are the format marks.
func Bold() doc.Mark      { return doc.Mark{Type: "bold"} }
func Italic() doc.Mark    { return doc.Mark{Type: "italic"} }
func Strike() doc.Mark    { return doc.Mark{Type: "strike"} }
func Highlight() doc.Mark { return doc.Mark{Type: "highlight"} }

// Link is a link mark.
func Link(href string) doc.Mark {
	return doc.Mark{Type: "link", Attrs: map[string]any{"href": href}}
}

// ForeignTerm marks a term in another language.
func ForeignTerm(lang string) doc.Mark {
	return doc.Mark{Type: "foreignTerm", Attrs: map[string]any{"lang": lang}}
}

// compact removes the nil nodes that Text gives.
func compact(nodes []*doc.Node) []*doc.Node {
	var out []*doc.Node
	for _, n := range nodes {
		if n != nil {
			out = append(out, n)
		}
	}
	return out
}

// HeadingLevels changes the source levels of the headings into essay levels 1 to 3 (plan D13).
// titleBase is the source level that becomes level 1 when the file has a title.
// It is 0 when the file has no title. Then the lowest level becomes level 1.
func HeadingLevels(root *doc.Node, titleBase int) {
	var headings []*doc.Node
	lowest := math.MaxInt
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type == "heading" {
			headings = append(headings, n)
			level, _ := n.Attrs["level"].(int)
			lowest = min(lowest, level)
		}
		return true
	})
	if titleBase > 0 {
		lowest = titleBase
	}
	for _, n := range headings {
		level, _ := n.Attrs["level"].(int)
		n.Attrs["level"] = max(1, min(3, level-lowest+1))
	}
}
