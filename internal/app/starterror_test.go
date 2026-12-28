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
