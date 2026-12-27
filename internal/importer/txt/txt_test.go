package txt_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/doc"
	"essayapp/internal/importer"
	"essayapp/internal/importer/txt"
)

// The expected files of testdata/import.
type expected struct {
	Title   string
	Lang    string
	Dropped []string
	Doc     any
}

func TestReadFiles(t *testing.T) {
	paths, err := filepath.Glob("../../../testdata/import/*.txt")
	if err != nil {
		t.Fatal(err)
	}
	read := 0
	for _, path := range paths {
		data, err := os.ReadFile(strings.TrimSuffix(path, ".txt") + ".json")
		if os.IsNotExist(err) {
			continue // a file that fails to decode
		}
		var want expected
		if err == nil {
			err = json.Unmarshal(data, &want)
		}
		if err != nil {
			t.Fatal(err)
		}
		raw, err := importer.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		text, err := importer.Decode(raw)
		if err != nil {
			t.Errorf("%s: %v", path, err)
			continue
		}
		essay := txt.Read(text, path)
		if essay.Title != want.Title || len(essay.Dropped) != 0 {
			t.Errorf("%s: title %q, dropped %v", path, essay.Title, essay.Dropped)
		}
		if lang := importer.Language(text, "ar"); lang != want.Lang {
			t.Errorf("%s: language %s", path, lang)
		}
		if got := asAny(t, essay.Doc); !reflect.DeepEqual(got, want.Doc) {
			out, _ := json.Marshal(got)
			t.Errorf("%s: document %s", path, out)
		}
		read++
	}
	if read < 5 {
		t.Fatalf("%d files", read)
	}
}

func asAny(t *testing.T, root *doc.Node) any {
	t.Helper()
	data, err := json.Marshal(root)
	var out any
	if err == nil {
		err = json.Unmarshal(data, &out)
	}
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func TestReadKeepsSymbols(t *testing.T) {
	const line = "# *a* **b** _c_ ==d== ~~e~~ [f](https://x.y) <g> `h` > i"
	essay := txt.Read("\n\n"+line+"\n\n", "/x/My.essay.TXT")
	if essay.Title != "My.essay" {
		t.Errorf("title %q", essay.Title)
	}
	p := essay.Doc.Content
	if len(p) != 1 || p[0].Type != "paragraph" || len(p[0].Content) != 1 ||
		p[0].Content[0].Text != line || p[0].Content[0].Marks != nil {
		out, _ := json.Marshal(essay.Doc)
		t.Errorf("document %s", out)
	}
}

func TestReadTitleWithoutControls(t *testing.T) {
	if got := txt.Read("a", "\u200fمقال\u200f\xff.txt").Title; got != "مقال" {
		t.Errorf("title %q", got)
	}
}
