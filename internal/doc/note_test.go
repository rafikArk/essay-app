package doc

import (
	"errors"
	"strings"
	"testing"

	"essayapp/internal/apperr"
)

const emptyP = `{"type":"paragraph"}`

func checkNote(t *testing.T, in, want string) {
	t.Helper()
	got, err := SanitizeNote(in)
	if err != nil {
		t.Fatal(err)
	}
	equalJSON(t, got, want)
}

func marked(text, marks string) string {
	return `{"type":"text","text":"` + text + `","marks":[` + marks + `]}`
}

func TestSanitizeNoteKeepsAllowed(t *testing.T) {
	marks := `{"type":"bold"},{"type":"italic"},{"type":"strike"},{"type":"highlight"},
		{"type":"foreignTerm","attrs":{"lang":"ar"}},{"type":"link","attrs":{"href":"https://a.example/"}}`
	item := `{"type":"listItem","content":[` + para(text("a")) + `]}`
	full := wrap(para(marked("x", marks)+`,{"type":"hardBreak"},`+text("y")) + `,
		{"type":"bulletList","content":[` + item + `]},
		{"type":"orderedList","attrs":{"start":3},"content":[` + item + `]},
		{"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":true},"content":[` + emptyP + `]}]}`)
	checkNote(t, full, full)
}

func TestSanitizeNoteRemoves(t *testing.T) {
	tests := []struct{ name, in, want string }{
		{"heading", wrap(`{"type":"heading","attrs":{"level":1},"content":[` + text("h") + `]}`),
			wrap(para(text("h")))},
		{"heading in a list item", wrap(`{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"heading","content":[` + text("h") + `]}]}]}`),
			wrap(`{"type":"bulletList","content":[{"type":"listItem","content":[` + para(text("h")) + `]}]}`)},
		{"blockquote", wrap(`{"type":"blockquote","content":[` + para(text("a")) + `,` + para(text("b")) + `]}`),
			wrap(para(text("a")) + `,` + para(text("b")))},
		{"footnote", wrap(para(text("a") + `,{"type":"footnote","attrs":{"id":"f","text":"note"}}`)),
			wrap(para(text("a")))},
		{"sentenceRef", wrap(para(marked("a", `{"type":"sentenceRef","attrs":{"id":"abc123abc123"}},{"type":"bold"}`))),
			wrap(para(marked("a", `{"type":"bold"}`)))},
		{"unknown mark and bad link", wrap(para(marked("a", `{"type":"underline"},{"type":"link","attrs":{"href":"javascript:x"}}`))),
			wrap(para(text("a")))},
		{"document attributes", `{"type":"doc","attrs":{"outline":[{"id":"abc123abc123","text":"a","level":1}],"versions":{},"other":1},"content":[` + emptyP + `]}`,
			wrap(emptyP)},
		{"block ids", wrap(`{"type":"paragraph","attrs":{"id":"a","outlineItem":"abc123abc123"}},
			{"type":"bulletList","attrs":{"id":"b"},"content":[{"type":"listItem","attrs":{"id":"c"},"content":[{"type":"paragraph","attrs":{"id":"d"}}]}]}`),
			wrap(emptyP + `,{"type":"bulletList","content":[{"type":"listItem","content":[` + emptyP + `]}]}`)},
		{"unknown node", wrap(`{"type":"table","content":[{"type":"row","content":[` + text("a") + `]}]}`),
			wrap(para(text("a")))},
		{"empty", `{"type":"doc"}`, wrap(emptyP)},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) { checkNote(t, tt.in, tt.want) })
	}
}

func TestSanitizeNoteBidi(t *testing.T) {
	controls := "\u200f\u202e\u2066"
	checkNote(t,
		wrap(para(marked("a"+controls+"b", `{"type":"link","attrs":{"href":"https://a.example/`+controls+`p"}}`))),
		wrap(para(marked("ab", `{"type":"link","attrs":{"href":"https://a.example/p"}}`))))
}

func TestSanitizeNoteRejects(t *testing.T) {
	for name, in := range map[string]string{
		"not JSON":  "x",
		"not doc":   `{"type":"paragraph"}`,
		"too large": wrap(para(text(strings.Repeat("a", MaxSize)))),
	} {
		t.Run(name, func(t *testing.T) {
			_, err := SanitizeNote(in)
			var e *apperr.Error
			if !errors.As(err, &e) || e.Code != apperr.InvalidInput {
				t.Fatalf("error = %v, want invalid_input", err)
			}
		})
	}
}
