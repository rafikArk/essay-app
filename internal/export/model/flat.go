package model

import "essayapp/internal/bidi"

// Control is the kind of an isolate character in the result of Flatten.
const Control = "control"

// The direction characters of the MD and TXT files (contracts/formats.md).
const (
	lri = "\u2066"
	rli = "\u2067"
	pdi = "\u2069"
	lrm = "\u200E"
	rlm = "\u200F"
)

// Flatten gives the inlines in one row, for the MD and TXT writers. An isolate becomes
// a Control inline with its start character, its inlines, and a Control with its end.
func Flatten(inlines []Inline) []Inline {
	var out []Inline
	for _, in := range inlines {
		if in.Kind != Isolate {
			out = append(out, in)
			continue
		}
		start := lri
		if in.Dir == bidi.RTL {
			start = rli
		}
		out = append(out, Inline{Kind: Control, Text: start})
		out = append(out, Flatten(in.Children)...)
		out = append(out, Inline{Kind: Control, Text: pdi})
	}
	return out
}

// LeadMark gives the mark at the start of a block whose first strong letter has the direction
// lead, in an essay of the direction essay. The mark has the essay direction, so that a viewer
// keeps it for the block. It is empty when the two agree.
func LeadMark(lead, essay string) string {
	switch {
	case lead == "" || lead == essay:
		return ""
	case essay == bidi.RTL:
		return rlm
	}
	return lrm
}
