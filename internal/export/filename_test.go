package exporter

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestProposeName(t *testing.T) {
	long := strings.Repeat("ك", 200)
	for _, c := range []struct{ name, title, want string }{
		{"plain", "Deep Work", "Deep Work.docx"},
		{"Arabic letters stay", "العمل العميق", "العمل العميق.docx"},
		{"slash, controls, and bidi controls go", "a/b\x00c\nd\u200fe\u2067f\u061c", "abcdef.docx"},
		{"reserved characters", `a\b:c*d?e"f<g>h|i`, "a-b-c-d-e-f-g-h-i.docx"},
		{"spaces and dots at the ends", " .. name. . ", "name.docx"},
		{"empty", "", "Untitled.docx"},
		{"only removed characters", " /./ ", "Untitled.docx"},
		{"Windows device", "CON", "_CON.docx"},
		{"Windows device with an extension", "nul.old", "_nul.old.docx"},
		{"Windows port", "lpt1", "_lpt1.docx"},
		{"a longer word is not a device", "Console", "Console.docx"},
	} {
		t.Run(c.name, func(t *testing.T) {
			if got := ProposeName(c.title, "Untitled", "docx"); got != c.want {
				t.Errorf("ProposeName(%q) = %q, want %q", c.title, got, c.want)
			}
		})
	}
	got := ProposeName(long, "Untitled", "docx")
	if len(got) > 150 || !utf8.ValidString(got) || !strings.HasSuffix(got, "ك.docx") {
		t.Errorf("long name: %d bytes, %q", len(got), got)
	}
	// A cut must not leave a space or a dot before the extension.
	if got := ProposeName(strings.Repeat("a", 144)+" bbbb", "Untitled", "docx"); got != strings.Repeat("a", 144)+".docx" {
		t.Errorf("cut at a space: %q", got)
	}
}
