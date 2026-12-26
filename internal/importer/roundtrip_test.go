package importer_test

import (
	"bytes"
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"testing"

	exportdocx "essayapp/internal/export/docx"
	"essayapp/internal/export/model"
	"essayapp/internal/library"
)

// An essay that goes to DOCX and back keeps its title, body, footnotes, foreign terms, and
// language (SC-003). The files in testdata/import/resaved are LibreOffice re-saves of the
// essayApp output. To make them again:
//
//	go run ./tools/exportref -in testdata/export/input/ref-en.json -format docx -out ref-en.docx
//	soffice --headless --convert-to docx --outdir testdata/import/resaved ref-en.docx
func TestDOCXRoundTrip(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar"} {
		sheet, err := model.ReadSheet("../../testdata/export/input/" + name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		first := exportDOCX(t, sheet)
		want := normalize(t, sheet.DocJSON)

		for source, path := range map[string]string{
			"essayApp":    write(t, name+".docx", string(first)),
			"LibreOffice": "../../testdata/import/resaved/" + name + ".docx",
		} {
			f := newFixture(t)
			report, err := f.service.ImportPaths([]string{path}, nil, "en")
			if err != nil {
				t.Fatal(err)
			}
			r := report.Files[0]
			if !r.OK || r.Title != sheet.Title || r.Lang != sheet.Lang || len(r.Dropped) != 0 {
				t.Errorf("%s from %s: %+v", name, source, r)
				continue
			}
			var docJSON string
			if err := f.store.DB.QueryRow(`SELECT doc_json FROM sheets WHERE id = ?`,
				r.SheetID).Scan(&docJSON); err != nil {
				t.Fatal(err)
			}
			// The export of the imported essay gives the same file as the first export.
			again := sheet
			again.Title, again.Lang, again.DocJSON = r.Title, r.Lang, docJSON
			if !bytes.Equal(exportDOCX(t, again), first) {
				t.Errorf("%s from %s: the second export differs", name, source)
			}
			if got := normalize(t, docJSON); !reflect.DeepEqual(got, want) {
				t.Errorf("%s from %s:\ngot  %s\nwant %s", name, source, mustJSON(t, got), mustJSON(t, want))
			}
		}
	}
}

func exportDOCX(t *testing.T, sheet library.Sheet) []byte {
	t.Helper()
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	if err := exportdocx.Write(&out, d); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

// normalize removes what a round trip does not keep: the ids and the order of the marks.
func normalize(t *testing.T, docJSON string) any {
	t.Helper()
	var v any
	if err := json.Unmarshal([]byte(docJSON), &v); err != nil {
		t.Fatal(err)
	}
	removeIDs(v)
	var sortMarks func(any)
	sortMarks = func(v any) {
		switch v := v.(type) {
		case []any:
			for _, c := range v {
				sortMarks(c)
			}
		case map[string]any:
			if marks, ok := v["marks"].([]any); ok {
				slices.SortFunc(marks, func(a, b any) int {
					return strings.Compare(mustJSON(t, a), mustJSON(t, b))
				})
			}
			for _, c := range v {
				sortMarks(c)
			}
		}
	}
	sortMarks(v)
	return v
}

func mustJSON(t *testing.T, v any) string {
	t.Helper()
	data, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}
