// Package exporter writes a sheet to a file in one of the export formats.
// The folder is internal/export. The package name is not "export", because Wails uses the
// name in the TypeScript bindings, and "export" is a reserved word there.
package exporter

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// maxName is the limit of a proposed file name, in bytes (data-model.md "Limits").
const maxName = 150

// ProposeName gives the file name that the save dialog shows (research R12).
// untitled is the interface word for a title that gives no name. ext has no dot.
func ProposeName(title, untitled, ext string) string {
	name := clean(title)
	if name == "" {
		name = clean(untitled)
	}
	ext = "." + ext
	name = trim(cutBytes(name, maxName-len(ext)))
	stem, _, _ := strings.Cut(name, ".")
	if windowsDevice(strings.TrimSpace(stem)) {
		name = "_" + name
	}
	return name + ext
}

func clean(title string) string {
	return trim(strings.Map(func(r rune) rune {
		switch {
		case r == '/' || unicode.IsControl(r) || unicode.Is(unicode.Bidi_Control, r):
			return -1
		case strings.ContainsRune(`\:*?"<>|`, r):
			return '-'
		}
		return r
	}, title))
}

// trim removes spaces and dots at the ends. Windows does not accept a dot at the end.
func trim(name string) string {
	return strings.TrimFunc(name, func(r rune) bool { return r == '.' || unicode.IsSpace(r) })
}

// cutBytes cuts name to n bytes at a character edge.
func cutBytes(name string, n int) string {
	if len(name) <= n {
		return name
	}
	for !utf8.RuneStart(name[n]) {
		n--
	}
	return name[:n]
}

// windowsDevice tells if Windows reserves the name, with or without an extension.
func windowsDevice(stem string) bool {
	upper := strings.ToUpper(stem)
	switch upper {
	case "CON", "PRN", "AUX", "NUL":
		return true
	}
	return len(upper) == 4 && (upper[:3] == "COM" || upper[:3] == "LPT") &&
		upper[3] >= '1' && upper[3] <= '9'
}
