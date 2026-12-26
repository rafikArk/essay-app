package model

import (
	"flag"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/library"
)

var update = flag.Bool("update", false, "rewrite the dump files")

const inputs = "../../../testdata/export/input"

func build(t *testing.T, lang, docJSON string) Document {
	t.Helper()
	sheet := library.Sheet{DocJSON: docJSON}
	sheet.Lang = lang
	d, err := Build(sheet, nil, Options{})
	if err != nil {
		t.Fatal(err)
	}
	return d
}

// body gives the dump of one paragraph with the given inline JSON, without the header.
func body(t *testing.T, lang, content string) string {
	t.Helper()
	d := build(t, lang, `{"type":"doc","content":[{"type":"paragraph","content":[`+content+`]}]}`)
	_, rest, _ := strings.Cut(Dump(d), "\n\n")
	return rest
}

func TestDumps(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar", "empty"} {
		t.Run(name, func(t *testing.T) {
			sheet, err := ReadSheet(filepath.Join(inputs, name+".json"))
			if err != nil {
				t.Fatal(err)
			}
			d, err := Build(sheet, nil, Options{})
			if err != nil {
				t.Fatal(err)
			}
			got, path := Dump(d), filepath.Join("testdata", name+".dump")
			if *update {
				if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			want, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if got != string(want) {
				t.Errorf("%s differs. Run with -update and read the diff.\n%s", path, got)
			}
		})
	}
}

func TestIsolates(t *testing.T) {
	cases := []struct{ name, lang, content, want string }{
		{"a quote and a run with one range make one isolate", "en",
			`{"type":"text","text":"He wrote “كتاب”."}`,
			`paragraph lead=ltr
  text "He wrote “"
  isolate rtl
    text "كتاب"
  text "”."
`},
		{"a quote holds the runs inside it", "ar",
			`{"type":"text","text":"«كتاب Vim» هنا"}`,
			`paragraph lead=rtl
  text "«"
  isolate rtl
    text "كتاب "
    isolate ltr
      text "Vim"
  text "» هنا"
`},
		{"a foreign term sets the language, and the run of the same range goes", "en",
			`{"type":"text","text":"a "},{"type":"text","text":"قلم","marks":[{"type":"foreignTerm","attrs":{"lang":"ar"}}]}`,
			`paragraph lead=ltr
  text "a "
  isolate rtl lang=ar
    text "قلم"
`},
		{"a run that crosses a foreign term is cut at its edge", "en",
			`{"type":"text","text":"x "},{"type":"text","text":"y دفتر","marks":[{"type":"foreignTerm","attrs":{"lang":"ar"}}]},{"type":"text","text":" كتاب z"}`,
			`paragraph lead=ltr
  text "x "
  isolate rtl lang=ar
    text "y دفتر"
  text " "
  isolate rtl
    text "كتاب"
  text " z"
`},
		{"a run that holds a foreign term keeps it inside", "en",
			`{"type":"text","text":"دفتر","marks":[{"type":"foreignTerm","attrs":{"lang":"ar"}}]},{"type":"text","text":" كتاب"}`,
			`paragraph lead=rtl
  isolate rtl
    isolate rtl lang=ar
      text "دفتر"
    text " كتاب"
`},
		{"marks and links split at isolate edges", "ar",
			`{"type":"text","text":"نص the ","marks":[{"type":"bold"}]},{"type":"text","text":"end نص","marks":[{"type":"bold"},{"type":"link","attrs":{"href":"https://a.example"}}]}`,
			`paragraph lead=rtl
  text "نص " [bold]
  isolate ltr
    text "the " [bold]
    text "end" [bold] <https://a.example>
  text " نص" [bold] <https://a.example>
`},
		{"a footnote and a break stay whole inside a quote", "en",
			`{"type":"text","text":"“a"},{"type":"footnote","attrs":{"id":"f","text":"n"}},{"type":"hardBreak"},{"type":"text","text":"b”"}`,
			`paragraph lead=ltr
  text "“"
  isolate ltr
    text "a"
    footnoteRef 1 1
    break
    text "b"
  text "”"
`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := body(t, c.lang, c.content)
			// The footnote list is not part of these cases.
			got, _, _ = strings.Cut(got, "\nfootnote ")
			if got != c.want {
				t.Errorf("got\n%s\nwant\n%s", got, c.want)
			}
		})
	}
}

func TestLeadDirAndFootnotes(t *testing.T) {
	d := build(t, "ar", `{"type":"doc","content":[
		{"type":"paragraph","content":[{"type":"text","text":"12 iPhone هاتف"},{"type":"footnote","attrs":{"id":"a","text":"أ"}}]},
		{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"footnote","attrs":{"id":"b","text":"كلمة Vim"}}]}]}]}`)
	if got := d.Blocks[0].LeadDir; got != "ltr" {
		t.Errorf("LeadDir = %q, want ltr", got)
	}
	quote := d.Blocks[1].Children[0]
	if quote.LeadDir != "" {
		t.Errorf("LeadDir of a paragraph with no letters = %q", quote.LeadDir)
	}
	if quote.Inlines[0].FootnoteNo != 2 || len(d.Footnotes) != 2 {
		t.Fatalf("footnote %d of %d, want 2 of 2", quote.Inlines[0].FootnoteNo, len(d.Footnotes))
	}
	// A footnote has the isolation of the text (001 FR-031).
	if got := d.Footnotes[1].Inlines; len(got) != 2 || got[1].Kind != Isolate {
		t.Errorf("footnote 2 = %+v, want a text and an isolate", got)
	}
}

func TestNumber(t *testing.T) {
	for _, c := range []struct {
		n    int
		lang string
		want string
	}{{1, "en", "1"}, {42, "en", "42"}, {1, "ar", "١"}, {10, "ar", "١٠"}, {987, "ar", "٩٨٧"}} {
		if got := Number(c.n, c.lang); got != c.want {
			t.Errorf("Number(%d, %s) = %q, want %q", c.n, c.lang, got, c.want)
		}
	}
}

func TestEmpty(t *testing.T) {
	sheet, err := ReadSheet(filepath.Join(inputs, "empty.json"))
	if err != nil {
		t.Fatal(err)
	}
	d, err := Build(sheet, nil, Options{})
	if err != nil {
		t.Fatal(err)
	}
	if d.Title != "Empty essay" || len(d.Blocks) != 1 || d.Blocks[0].Inlines != nil || d.Footnotes != nil {
		t.Errorf("document = %+v", d)
	}
}
