package library

import (
	"strings"
	"unicode"

	"github.com/rivo/uniseg"

	"essayapp/internal/doc"
)

// The Go form of the 001 counting rules (frontend/src/lib/text/counts.ts and stores/stats.ts).
// The editor counter replaces these counts at the first save.

// countText counts the words and the characters of one textblock.
func countText(text string) (words, chars int) {
	// Tatweel stretches a word. It is not a letter.
	text = strings.ReplaceAll(text, "\u0640", "")
	chars = uniseg.GraphemeClusterCount(text)
	for state := -1; text != ""; {
		var segment string
		segment, text, state = uniseg.FirstWordInString(text, state)
		if strings.IndexFunc(segment, isWordRune) >= 0 {
			words++
		}
	}
	return words, chars
}

func isWordRune(r rune) bool { return unicode.IsLetter(r) || unicode.IsNumber(r) }

// countDoc counts the body. A footnote gives no text. A block end is one character.
func countDoc(docJSON string) (words, chars int, err error) {
	root, err := doc.Parse(docJSON)
	if err != nil {
		return 0, 0, err
	}
	blocks := 0
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type != "paragraph" && n.Type != "heading" {
			return true
		}
		var text strings.Builder
		for _, child := range n.Content {
			switch child.Type {
			case "text":
				text.WriteString(child.Text)
			case "hardBreak":
				text.WriteByte(' ')
			}
		}
		if w, c := countText(text.String()); c > 0 {
			words, chars, blocks = words+w, chars+c, blocks+1
		}
		return false
	})
	return words, chars + max(blocks-1, 0), nil
}
