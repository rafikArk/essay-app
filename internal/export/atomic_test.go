package exporter

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/apperr"
)

func writing(text string, err error) func(io.Writer) error {
	return func(w io.Writer) error {
		io.WriteString(w, text)
		return err
	}
}

// folder gives the names and the content of the files of dir.
func folder(t *testing.T, dir string) map[string]string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]string{}
	for _, e := range entries {
		data, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			t.Fatal(err)
		}
		out[e.Name()] = string(data)
	}
	return out
}

func TestWriteFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "a.txt")
	for _, text := range []string{"first", "second"} {
		if err := WriteFile(path, writing(text, nil)); err != nil {
			t.Fatal(err)
		}
		if got := folder(t, dir); len(got) != 1 || got["a.txt"] != text {
			t.Errorf("folder = %v", got)
		}
	}
}

func TestWriteFileKeepsTheEarlierFile(t *testing.T) {
	for _, c := range []struct {
		name string
		err  error
		code apperr.Code
	}{
		{"write error", errors.New("boom"), apperr.ExportWrite},
		{"full disk", &os.PathError{Op: "write", Err: errDiskFull}, apperr.StorageFull},
		{"application error", apperr.New(apperr.ExportPDF, "no view"), apperr.ExportPDF},
	} {
		t.Run(c.name, func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "a.txt")
			if err := os.WriteFile(path, []byte("old"), 0o600); err != nil {
				t.Fatal(err)
			}
			err := WriteFile(path, writing("half", c.err))
			var app *apperr.Error
			if !errors.As(err, &app) || app.Code != c.code {
				t.Errorf("error = %v, want code %s", err, c.code)
			}
			if got := folder(t, dir); len(got) != 1 || got["a.txt"] != "old" {
				t.Errorf("folder = %v", got)
			}
		})
	}
}

func TestWriteFileWithNoFolder(t *testing.T) {
	err := WriteFile(filepath.Join(t.TempDir(), "none", "a.txt"), writing("x", nil))
	var app *apperr.Error
	if !errors.As(err, &app) || app.Code != apperr.ExportWrite {
		t.Errorf("error = %v", err)
	}
}

func TestWriteFileWithALongName(t *testing.T) {
	// The name of the temporary file must not be longer than the file system allows.
	path := filepath.Join(t.TempDir(), strings.Repeat("ك", 120)+".txt")
	if err := WriteFile(path, writing("x", nil)); err != nil {
		t.Fatal(err)
	}
}
