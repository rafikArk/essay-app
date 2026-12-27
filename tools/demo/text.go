package main

import (
	"strings"

	"essayapp/internal/doc"
)

// bodyBlocks gives the top-level blocks that are not headings.
func bodyBlocks(root *doc.Node) []*doc.Node {
	var out []*doc.Node
	for _, n := range root.Content {
		if n.Type != "heading" {
			out = append(out, n)
		}
	}
	return out
}

// match is a text in one textblock. start and end are byte offsets in the text of the block.
type match struct {
	block      *doc.Node
	start, end int
}

// inlineText gives the text that a node adds to its textblock. A footnote adds nothing.
func inlineText(n *doc.Node) string {
	switch n.Type {
	case "text":
		return n.Text
	case "hardBreak":
		return " "
	}
	return ""
}

// findText gives each place of text in the textblocks of the body.
func findText(root *doc.Node, text string) []match {
	var out []match
	if text == "" {
		return nil
	}
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type != "paragraph" && n.Type != "heading" {
			return true
		}
		var b strings.Builder
		for _, c := range n.Content {
			b.WriteString(inlineText(c))
		}
		block := b.String()
		for from := 0; ; {
			i := strings.Index(block[from:], text)
			if i < 0 {
				return false
			}
			out = append(out, match{n, from + i, from + i + len(text)})
			from += i + 1
		}
	})
	return out
}
