package model

// The words of the optional sections (research R13). They follow the essay language,
// not the interface language.
type labelSet struct{ outline, notes, essay, noText string }

func labelsFor(lang string) labelSet {
	if lang == "ar" {
		return labelSet{"الموضوع والمخطط", "ملاحظات", "المقال", "(بلا نص)"}
	}
	return labelSet{"Topic and outline", "Notes", "Essay", "(no text)"}
}
