// Package libraries knows the libraries of the writer: their folders, their names, and the
// app record outside all libraries.
package libraries

import (
	"errors"
	"io/fs"
	"path/filepath"
	"strings"
	"syscall"
	"unicode"
	"unicode/utf8"

	"essayapp/internal/apperr"
)

// maxFolderName is the limit of a folder name, in bytes of UTF-8.
const maxFolderName = 255

// Canonical gives the one path of a library folder: absolute, with no links, and clean
// (009 research R9). For a path that does not exist, it resolves the nearest parent that
// exists and joins the rest.
func Canonical(path string) (string, error) {
	abs, err := filepath.Abs(path)
	if err != nil {
		return "", err
	}
	rest := ""
	for dir := abs; ; dir = filepath.Dir(dir) {
		real, err := filepath.EvalSymlinks(dir)
		if err == nil {
			return filepath.Join(real, rest), nil
		}
		if !errors.Is(err, fs.ErrNotExist) && !errors.Is(err, syscall.ENOTDIR) {
			return "", err
		}
		// No part of the path exists, for example on a drive that is not there.
		if filepath.Dir(dir) == dir {
			return abs, nil
		}
		rest = filepath.Join(filepath.Base(dir), rest)
	}
}

// CheckName checks the name of a new library folder. One rule applies on Linux and on
// Windows, so that a copy keeps a valid name (009 research R17).
func CheckName(name string) error {
	if strings.TrimSpace(name) == "" || name == "." || name == ".." ||
		len(name) > maxFolderName || !utf8.ValidString(name) ||
		strings.ContainsAny(name, `/\:*?"<>|`) || strings.IndexFunc(name, unicode.IsControl) >= 0 ||
		strings.HasSuffix(name, " ") || strings.HasSuffix(name, ".") || windowsDevice(name) {
		return apperr.New(apperr.InvalidInput, "name")
	}
	return nil
}

// windowsDevice tells if Windows reserves the name, with or without an extension.
func windowsDevice(name string) bool {
	stem, _, _ := strings.Cut(name, ".")
	upper := strings.ToUpper(strings.TrimRight(stem, " "))
	switch upper {
	case "CON", "PRN", "AUX", "NUL":
		return true
	}
	return len(upper) == 4 && (upper[:3] == "COM" || upper[:3] == "LPT") &&
		upper[3] >= '1' && upper[3] <= '9'
}
