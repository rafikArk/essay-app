package textfold

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// Options select the steps of the fold. The zero value ignores case and keeps diacritics.
type Options struct {
	MatchCase        bool
	IgnoreDiacritics bool
}

// A base letter and a following madda or hamza give one precomposed letter (003 research R2).
var composed = map[[2]rune]rune{
	{0x0627, 0x0653}: 0x0622,
	{0x0627, 0x0654}: 0x0623,
	{0x0627, 0x0655}: 0x0625,
	{0x0648, 0x0654}: 0x0624,
	{0x064A, 0x0654}: 0x0626,
	{0x06D5, 0x0654}: 0x06C0,
	{0x06C1, 0x0654}: 0x06C2,
	{0x06D2, 0x0654}: 0x06D3,
}

// removed tells if the rune is a diacritic or tatweel.
// U+0653 to U+0655 are not in the set, because they are part of the letter.
func removed(r rune) bool {
	return r >= 0x064B && r <= 0x0652 || r >= 0x0656 && r <= 0x065F || r == 0x0670 || r == 0x0640
}

// extends tells if the rune stays in the cluster of the letter before it.
func extends(r rune) bool { return removed(r) || r >= 0x0653 && r <= 0x0655 }

// FoldSearch is the rule of the library search: composition, no diacritics, one case.
func FoldSearch(s string) string {
	folded, _, _ := FoldMap(s, Options{IgnoreDiacritics: true})
	return folded
}

// FoldMap folds s. For each folded byte, start and end give the byte range of its source cluster in s.
// A cluster is a letter and its marks. The end also covers the removed text after the cluster.
func FoldMap(s string, o Options) (folded string, start, end []int) {
	var out strings.Builder
	var cluster []rune
	last := 0 // index in out of the last cluster that gave text
	for i := 0; i < len(s); {
		base, size := utf8.DecodeRuneInString(s[i:])
		cluster = append(cluster[:0], base)
		j := i + size
		for j < len(s) {
			r, n := utf8.DecodeRuneInString(s[j:])
			if !extends(r) {
				break
			}
			cluster = append(cluster, r)
			j += n
		}
		for k := 1; k < len(cluster); k++ {
			if c, ok := composed[[2]rune{base, cluster[k]}]; ok {
				cluster[0] = c
				cluster = append(cluster[:k], cluster[k+1:]...)
				break
			}
		}
		from := out.Len()
		for _, r := range cluster {
			if o.IgnoreDiacritics && removed(r) {
				continue
			}
			if !o.MatchCase {
				// The case rule of Fold.
				r = unicode.ToLower(unicode.ToUpper(r))
			}
			out.WriteRune(r)
		}
		if out.Len() == from {
			for k := last; k < len(end); k++ {
				end[k] = j
			}
		} else {
			last = from
			for k := from; k < out.Len(); k++ {
				start = append(start, i)
				end = append(end, j)
			}
		}
		i = j
	}
	return out.String(), start, end
}
