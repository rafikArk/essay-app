package app

import (
	"errors"

	"essayapp/internal/apperr"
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
		return "essayApp", "تعذّر فتح المكتبة.\n" + reason(err, lang)
	case locked:
		return "essayApp", "Another copy of essayApp has the library open. Close that copy, then start again."
	case unsupported:
		return "essayApp", "essayApp cannot open the library. The drive cannot lock files. Move the library folder to another drive, then start again."
	default:
		return "essayApp", "essayApp cannot open the library.\n" + reason(err, lang)
	}
}

// The texts of error.storage and error.storage_full in frontend/src/lib/i18n. The page is not
// loaded when a start fails, so Go holds a copy. starterror_test.go compares them.
var storageTexts = map[apperr.Code]struct{ en, ar string }{
	apperr.Storage: {
		"The app cannot read or write the library file.",
		"يتعذّر على التطبيق قراءة ملف المكتبة أو الكتابة فيه.",
	},
	apperr.StorageFull: {
		"The disk is full. Free some space, then try again.",
		"القرص ممتلئ. أفرغ بعض المساحة ثم حاول مرة أخرى.",
	},
}

// reason gives the cause for the dialog, with no code for the frontend.
func reason(err error, lang string) string {
	var coded *apperr.Error
	if !errors.As(err, &coded) {
		return err.Error()
	}
	text, known := storageTexts[coded.Code]
	switch {
	case !known:
		return isolate(coded.Detail)
	case lang == "ar":
		return text.ar + "\n" + isolate(coded.Detail)
	}
	return text.en + "\n" + isolate(coded.Detail)
}

// CreateQuestionText gives the dialog text before the app makes a library in folder
// (009 research R13).
func CreateQuestionText(folder, lang string) (title, message string) {
	if lang == "ar" {
		return "essayApp", "لا توجد مكتبة في هذا المجلد. هل تريد إنشاء مكتبة جديدة فيه؟\n" + isolate(folder)
	}
	return "essayApp", "This folder has no library. Make a new library in it?\n" + isolate(folder)
}
