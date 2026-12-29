package app

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"syscall"
	"testing"

	"essayapp/internal/apperr"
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

// A storage error shows the text of the interface, then the reason, with no code (009 T063).
func TestStartErrorTextStorage(t *testing.T) {
	for _, lang := range []string{"en", "ar"} {
		data, err := os.ReadFile("../../frontend/src/lib/i18n/" + lang + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var texts map[string]string
		if err := json.Unmarshal(data, &texts); err != nil {
			t.Fatal(err)
		}
		for _, code := range []apperr.Code{apperr.Storage, apperr.StorageFull} {
			cause := fmt.Errorf("open: %w", apperr.New(code, "disk I/O error"))
			_, message := StartErrorText(cause, lang)
			want := texts["error."+string(code)]
			if want == "" || !strings.Contains(message, want) || !strings.Contains(message, "disk I/O error") {
				t.Errorf("%s %s: %q", lang, code, message)
			}
			if strings.Contains(message, "ESSAY:") {
				t.Errorf("%s %s has the code: %q", lang, code, message)
			}
		}
	}
}
