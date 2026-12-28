package app

import (
	"fmt"
	"strings"
	"syscall"
	"testing"

	"essayapp/internal/platform/lock"
)

// A drive that cannot lock files has its own text (009 research R12).
func TestStartErrorTextUnsupported(t *testing.T) {
	err := fmt.Errorf("%w: %w", lock.ErrUnsupported, syscall.ENOSYS)
	_, en := StartErrorText(err, "en")
	_, ar := StartErrorText(err, "ar")
	if !strings.Contains(en, "cannot lock files") || strings.Contains(en, syscall.ENOSYS.Error()) {
		t.Errorf("en = %q", en)
	}
	if !strings.Contains(ar, "قفل الملفات") || strings.Contains(ar, syscall.ENOSYS.Error()) {
		t.Errorf("ar = %q", ar)
	}
}

// The question before the app makes a library shows the folder (009 research R13).
func TestCreateQuestionText(t *testing.T) {
	folder := "/media/usb/Novel"
	_, en := CreateQuestionText(folder, "en")
	_, ar := CreateQuestionText(folder, "ar")
	for _, text := range []string{en, ar} {
		if !strings.Contains(text, "\u2068"+folder+"\u2069") {
			t.Errorf("no isolated folder: %q", text)
		}
	}
	if !strings.Contains(en, "Make a new library") || !strings.Contains(ar, "مكتبة جديدة") {
		t.Errorf("en = %q, ar = %q", en, ar)
	}
}
