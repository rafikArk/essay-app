package importer

import "essayapp/internal/bidi"

// Language gives the essay language of a text: the script of most letters (research R11).
// A tie, or no letters, gives the interface language.
func Language(text, uiLang string) string {
	more := 0
	for _, r := range text {
		switch {
		case bidi.IsRTL(r):
			more++
		case bidi.IsLTR(r):
			more--
		}
	}
	switch {
	case more > 0:
		return "ar"
	case more < 0:
		return "en"
	}
	return uiLang
}
