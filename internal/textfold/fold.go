// Package textfold makes text comparable for filters and search (research R9).
package textfold

import (
	"strings"
	"unicode"
)

// Fold applies simple Unicode case folding and removes Arabic tashkeel and tatweel.
func Fold(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r >= 0x064B && r <= 0x065F, r == 0x0670, r == 0x0640:
			return -1
		}
		// Upper case first, so that variants such as the Greek final sigma match.
		return unicode.ToLower(unicode.ToUpper(r))
	}, s)
}
