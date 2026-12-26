// Package bidi finds the parts of a text block that need bidi isolation.
// It is the Go port of frontend/src/lib/text/bidi.ts (001 research R2, 004 research R5).
// The two files follow the same rules and the same test vectors.
package bidi

import (
	"cmp"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Span kinds and directions.
const (
	Run   = "run"
	Quote = "quote"
	LTR   = "ltr"
	RTL   = "rtl"
)

// Span is one part of a text. From and To are byte offsets.
type Span struct {
	From, To  int
	Kind, Dir string
}

// IsRTL tells if r is a right-to-left letter. Tatweel has the Common script.
func IsRTL(r rune) bool {
	return unicode.IsLetter(r) && (unicode.Is(unicode.Arabic, r) || r == 'ـ')
}

// IsLTR tells if r is a left-to-right letter.
func IsLTR(r rune) bool {
	return unicode.IsLetter(r) && unicode.In(r, unicode.Latin, unicode.Greek, unicode.Cyrillic)
}

// FirstStrong gives the direction of the first letter with a direction, or "" with no such letter.
func FirstStrong(text string) string {
	for _, r := range text {
		if IsRTL(r) {
			return RTL
		}
		if IsLTR(r) {
			return LTR
		}
	}
	return ""
}

// FindSpans gives the quoted spans and the runs of the other script, for an essay in lang
// ("en" or "ar"). The result is sorted by start and then by length, the longest first.
func FindSpans(text, lang string) []Span {
	spans := append(findQuotes(text, lang), findRuns(text, lang)...)
	slices.SortStableFunc(spans, func(a, b Span) int {
		// A quote comes before a run that covers the same content.
		return cmp.Or(a.From-b.From, b.To-a.To, strings.Compare(a.Kind, b.Kind))
	})
	return spans
}

// These characters always end a run. U+FFFC stands for an inline node, such as a footnote.
const hardBreaks = "\n\uFFFC()[]{}<>“”«»\""

const apostrophes = "'‘’"

const arabicPunctuation = "،؛؟۔"

// splits tells if the text between two letters cannot belong to one run.
func splits(gap, lang string) bool {
	if strings.ContainsAny(gap, hardBreaks) {
		return true
	}
	// An apostrophe stays only between two letters, so the gap must be that one character.
	if utf8.RuneCountInString(gap) > 1 && strings.ContainsAny(gap, apostrophes) {
		return true
	}
	// Punctuation of the essay language separates two terms.
	if lang == "ar" {
		return strings.ContainsAny(gap, arabicPunctuation)
	}
	return strings.IndexFunc(gap, unicode.IsSpace) >= 0 &&
		strings.IndexFunc(gap, func(r rune) bool {
			return unicode.IsPunct(r) && !strings.ContainsRune(arabicPunctuation, r)
		}) >= 0
}

var (
	digitsBefore = regexp.MustCompile(`[0-9]*$`)
	digitsAfter  = regexp.MustCompile(`^[0-9]*`)
	spacedNumber = regexp.MustCompile(`^ +[0-9]+`)
)

// tail gives the length of the digits after a run that belong to the run.
func tail(rest, lang string) int {
	n := len(digitsAfter.FindString(rest))
	if lang != "ar" {
		return n
	}
	// In an Arabic essay, a number after an English term belongs to the term ("iPhone 15").
	number := spacedNumber.FindString(rest[n:])
	if number == "" {
		return n
	}
	next, _ := utf8.DecodeRuneInString(rest[n+len(number):])
	if next >= '0' && next <= '9' || unicode.IsLetter(next) {
		return n
	}
	return n + len(number)
}

func findRuns(text, lang string) []Span {
	opposite, own, dir := IsRTL, IsLTR, RTL
	if lang == "ar" {
		opposite, own, dir = IsLTR, IsRTL, LTR
	}

	var runs []Span
	open := false
	for offset, r := range text {
		end := offset + utf8.RuneLen(r)
		switch {
		case opposite(r):
			if open && !splits(text[runs[len(runs)-1].To:offset], lang) {
				runs[len(runs)-1].To = end
			} else {
				open = true
				runs = append(runs, Span{From: offset, To: end, Kind: Run, Dir: dir})
			}
		case own(r):
			open = false
		case open && runs[len(runs)-1].To == offset && unicode.IsMark(r):
			runs[len(runs)-1].To = end
		}
	}

	for i := range runs {
		// Digits that touch the term belong to it, for example "3D" and "MP3".
		runs[i].From -= len(digitsBefore.FindString(text[:runs[i].From]))
		runs[i].To += tail(text[runs[i].To:], lang)
	}
	return runs
}

var (
	letterBefore = regexp.MustCompile(`\p{L}\p{M}*$`)
	letterAfter  = regexp.MustCompile(`^\p{L}`)
)

var openers = map[rune]rune{'”': '“', '’': '‘', '»': '«', '"': '"'}

func findQuotes(text, lang string) []Span {
	type quote struct {
		char rune
		from int
	}
	var spans []Span
	var stack []quote
	for i, r := range text {
		after := i + utf8.RuneLen(r)
		// A ’ between two letters is an apostrophe.
		if r == '’' && letterBefore.MatchString(text[:i]) && letterAfter.MatchString(text[after:]) {
			continue
		}
		match := -1
		if opener, ok := openers[r]; ok {
			for j := len(stack) - 1; j >= 0; j-- {
				if stack[j].char == opener {
					match = j
					break
				}
			}
		}
		if match >= 0 {
			from := stack[match].from
			stack = stack[:match]
			if i > from {
				dir := FirstStrong(text[from:i])
				if dir == "" {
					dir = LTR
					if lang == "ar" {
						dir = RTL
					}
				}
				spans = append(spans, Span{From: from, To: i, Kind: Quote, Dir: dir})
			}
		} else if r == '"' || r == '“' || r == '‘' || r == '«' {
			stack = append(stack, quote{r, after})
		}
	}
	return spans
}
