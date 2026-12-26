package search

import (
	"strings"
	"unicode"
	"unicode/utf8"

	"essayapp/internal/textfold"
)

// contextLength is the number of characters on each side of a match.
// The combining marks do not count.
const contextLength = 40

// Snippet gives the first match of the term in the original text, with the text around it.
// It gives three empty strings when the text does not have the term.
func Snippet(text string, term Term) (before, match, after string) {
	folded, start, end := textfold.FoldMap(text, textfold.Options{IgnoreDiacritics: true})
	i := strings.Index(folded, term.Fold)
	if i < 0 || term.Fold == "" {
		return "", "", ""
	}
	from, to := start[i], end[i+len(term.Fold)-1]
	return head(text[:from]), text[from:to], tail(text[to:])
}

// head gives the end of s. A cut moves to the next space, if there is one.
func head(s string) string {
	count := 0
	for i := len(s); i > 0; {
		r, size := utf8.DecodeLastRuneInString(s[:i])
		i -= size
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if count++; count < contextLength || i == 0 {
			continue
		}
		rest := s[i:]
		// A cut that is after a space keeps the first word.
		if prev, _ := utf8.DecodeLastRuneInString(s[:i]); unicode.IsSpace(prev) {
			return rest
		}
		if space := strings.IndexFunc(rest, unicode.IsSpace); space >= 0 {
			return strings.TrimLeftFunc(rest[space:], unicode.IsSpace)
		}
		return rest
	}
	return s
}

// tail gives the start of s. A cut moves to the space before it, if there is one.
func tail(s string) string {
	count := 0
	for i, r := range s {
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if count++; count <= contextLength {
			continue
		}
		cut := s[:i]
		if unicode.IsSpace(r) {
			return strings.TrimRightFunc(cut, unicode.IsSpace)
		}
		if space := strings.LastIndexFunc(cut, unicode.IsSpace); space >= 0 {
			return strings.TrimRightFunc(cut[:space], unicode.IsSpace)
		}
		return cut
	}
	return s
}
