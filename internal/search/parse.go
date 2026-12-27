package search

import (
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/textfold"
)

// Term is one part of a query.
type Term struct {
	Text string // as the writer typed it
	Fold string // textfold.FoldSearch of Text
}

// ParseQuery splits the text on white space. Text in double quotes is one term.
// A quote with no end holds the rest of the text. ParseQuery drops the empty terms.
func ParseQuery(text string) []Term {
	var out []Term
	add := func(s string) {
		s = strings.TrimSpace(s)
		if fold := textfold.FoldSearch(s); strings.TrimSpace(fold) != "" {
			out = append(out, Term{Text: s, Fold: fold})
		}
	}
	for i, part := range strings.Split(doc.StripBidi(text), `"`) {
		if i%2 == 1 {
			add(part)
			continue
		}
		for _, word := range strings.Fields(part) {
			add(word)
		}
	}
	return out
}
