package app

import (
	"errors"

	"essayapp/internal/platform/lock"
)

// StartErrorText gives the dialog text for a library that does not open.
// lang comes from the app record, or from the system locale.
func StartErrorText(err error, lang string) (title, message string) {
	locked := errors.Is(err, lock.ErrLocked)
	unsupported := errors.Is(err, lock.ErrUnsupported)
	switch {
	case lang == "ar" && locked:
		return "essayApp", "المكتبة مفتوحة في نسخة أخرى من essayApp. أغلق تلك النسخة، ثم ابدأ من جديد."
	case lang == "ar" && unsupported:
		return "essayApp", "تعذّر فتح المكتبة. لا يدعم هذا القرص قفل الملفات. انقل مجلد المكتبة إلى قرص آخر، ثم ابدأ من جديد."
	case lang == "ar":
		return "essayApp", "تعذّر فتح المكتبة.\n" + err.Error()
	case locked:
		return "essayApp", "Another copy of essayApp has the library open. Close that copy, then start again."
	case unsupported:
		return "essayApp", "essayApp cannot open the library. The drive cannot lock files. Move the library folder to another drive, then start again."
	default:
		return "essayApp", "essayApp cannot open the library.\n" + err.Error()
	}
}

// CreateQuestionText gives the dialog text before the app makes a library in folder
// (009 research R13).
func CreateQuestionText(folder, lang string) (title, message string) {
	if lang == "ar" {
		return "essayApp", "لا توجد مكتبة في هذا المجلد. هل تريد إنشاء مكتبة جديدة فيه؟\n" + isolate(folder)
	}
	return "essayApp", "This folder has no library. Make a new library in it?\n" + isolate(folder)
}
