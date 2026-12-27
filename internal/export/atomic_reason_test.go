package exporter_test

import (
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	exporter "essayapp/internal/export"
	"essayapp/internal/export/model"
)

// The error dialog shows the reason. The reason must not name the temporary file.
func TestWriteFileReasonHidesTemporaryName(t *testing.T) {
	missing := filepath.Join(t.TempDir(), "missing", "essay.docx")
	folder := filepath.Join(t.TempDir(), "essay.docx") // A folder: the rename fails.
	if err := os.Mkdir(folder, 0o700); err != nil {
		t.Fatal(err)
	}
	paths := []string{missing}
	if runtime.GOOS != "windows" {
		paths = append(paths, folder)
	}
	for _, path := range paths {
		err := exporter.WriteFile(path, func(io.Writer) error { return nil })
		if err == nil {
			t.Fatalf("%s: no error", path)
		}
		if strings.Contains(err.Error(), "essayapp-tmp") {
			t.Errorf("the reason names the temporary file: %v", err)
		}
	}
}

// The PDF export prints to a temporary file first. The reason must not name it.
func TestPDFReasonHidesTemporaryName(t *testing.T) {
	missing := filepath.Join(t.TempDir(), "missing")
	_, err := exporter.PDF(model.Document{}, "a4", appFonts, missing, nil)
	if err == nil {
		t.Fatal("no error")
	}
	if strings.Contains(err.Error(), "essayapp-print") {
		t.Errorf("the reason names the temporary file: %v", err)
	}
}
