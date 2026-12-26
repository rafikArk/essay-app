package app

import (
	"errors"

	"essayapp/internal/platform/lock"
)

// StartErrorText gives the dialog text for a library that does not open.
// The library holds the language setting, so lang comes from the system locale.
func StartErrorText(err error, lang string) (title, message string) {
	locked := errors.Is(err, lock.ErrLocked)
	switch {
	case lang == "ar" && locked:
		return "essayApp", "المكتبة مفتوحة في نسخة أخرى من essayApp. أغلق تلك النسخة، ثم ابدأ من جديد."
	case lang == "ar":
		return "essayApp", "تعذّر فتح المكتبة.\n" + err.Error()
	case locked:
		return "essayApp", "Another copy of essayApp has the library open. Close that copy, then start again."
	default:
		return "essayApp", "essayApp cannot open the library.\n" + err.Error()
	}
}
