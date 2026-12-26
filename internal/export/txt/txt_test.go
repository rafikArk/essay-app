package txt

import (
	"bytes"
	"flag"
	"os"
	"strings"
	"testing"

	"essayapp/internal/export/model"
	"essayapp/internal/library"
)

var update = flag.Bool("update", false, "rewrite the golden files")

const testdata = "../../../testdata/export/"

func write(t *testing.T, d model.Document) string {
	t.Helper()
	var out bytes.Buffer
	if err := Write(&out, d); err != nil {
		t.Fatal(err)
	}
	return out.String()
}

func build(t *testing.T, lang, docJSON string) model.Document {
	t.Helper()
	sheet := library.Sheet{DocJSON: docJSON}
	sheet.Lang = lang
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func TestGolden(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar", "empty", "notes-outline-en", "notes-outline-ar",
		"notes-outline-en-all", "notes-outline-ar-all"} {
		t.Run(name, func(t *testing.T) {
			// "-all" is the input with both optional sections.
			input, all := strings.CutSuffix(name, "-all")
			d, err := model.ReadReference(testdata+"input/"+input+".json", model.Options{Outline: all, Notes: all})
			if err != nil {
				t.Fatal(err)
			}
			got, path := write(t, d), testdata+"golden/"+name+".txt"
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

const docJSON = `{"type":"doc","content":[
{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Head # *x*"}]},
{"type":"paragraph","content":[{"type":"text","text":"a "},
 {"type":"text","text":"bo","marks":[{"type":"link","attrs":{"href":"https://x.org"}},{"type":"bold"}]},
 {"type":"text","text":"th","marks":[{"type":"link","attrs":{"href":"https://x.org"}}]},
 {"type":"text","text":" z"},{"type":"footnote","attrs":{"text":"note one"}},{"type":"hardBreak"},{"type":"text","text":"next"}]},
{"type":"paragraph"},
{"type":"orderedList","attrs":{"start":9},"content":[
 {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"b"}]},
  {"type":"taskList","content":[{"type":"taskItem","attrs":{"checked":true},"content":[{"type":"paragraph","content":[{"type":"text","text":"c"}]}]},
   {"type":"taskItem","content":[{"type":"paragraph"}]}]}]},
 {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"d"}]},{"type":"paragraph","content":[{"type":"text","text":"e"}]}]}]},
{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"q"}]},
 {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"r"}]}]}]}]}
]}`

func TestBlocks(t *testing.T) {
	d := build(t, "en", docJSON)
	d.Title = "T"
	want := `T

Head # *x*

a both (https://x.org) z[1]
next

9. b
    [x] c
    [ ]
10. d
    e

    q

    - r

---
[1] note one
`
	if got := write(t, d); got != want {
		t.Errorf("got\n%s", got)
	}
}

func TestArabicNumbers(t *testing.T) {
	d := build(t, "ar", `{"type":"doc","content":[{"type":"orderedList","content":[{"type":"listItem","content":[
{"type":"paragraph","content":[{"type":"text","text":"نص"},{"type":"footnote","attrs":{"text":"see"}}]}]}]}]}`)
	got := write(t, d)
	for _, want := range []string{"١. نص[١]\n", "---\n[١] \u200F\u2066see\u2069\n"} {
		if !strings.Contains(got, want) {
			t.Errorf("no %q in %q", want, got)
		}
	}
}
