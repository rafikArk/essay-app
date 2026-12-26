package library

import (
	"strings"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/textfold"
)

// The limits of data-model.md, in characters.
const (
	maxTitle   = 500
	maxTopic   = 1000
	excerptLen = 120
)

func checkLang(lang string) error {
	if lang != "en" && lang != "ar" {
		return apperr.New(apperr.InvalidInput, "lang")
	}
	return nil
}

// cleanText removes the bidi controls, and then checks the length.
func cleanText(name, value string, limit int) (string, error) {
	value = doc.StripBidi(value)
	if utf8.RuneCountInString(value) > limit {
		return "", apperr.New(apperr.InvalidInput, name)
	}
	return value, nil
}

// excerptOf gives the first characters of the body text.
func excerptOf(plain string) string {
	n := 0
	for i := range plain {
		if n == excerptLen {
			return plain[:i]
		}
		n++
	}
	return plain
}

// nameFold folds the display name: the title, else the topic, else the excerpt.
func nameFold(title, topic, excerpt string) string {
	for _, name := range []string{title, topic} {
		if strings.TrimSpace(name) != "" {
			return textfold.Fold(name)
		}
	}
	return textfold.Fold(excerpt)
}
