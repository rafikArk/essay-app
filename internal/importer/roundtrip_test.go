package importer_test

import (
	"bytes"
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"testing"

	exportdocx "essayapp/internal/export/docx"
	"essayapp/internal/export/md"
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

// An essay that goes to MD and back keeps its title, body, footnotes, and language
// (SC-003). MD does not record a foreign term, and it cannot hold an empty paragraph.
func TestMDRoundTrip(t *testing.T) {
	for _, name := range []string{"ref-en", "ref-ar"} {
		sheet, err := model.ReadSheet("../../testdata/export/input/" + name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		first := exportMD(t, sheet)

		f := newFixture(t)
		report, err := f.service.ImportPaths([]string{write(t, name+".md", first)}, nil, "en")
		if err != nil {
			t.Fatal(err)
		}
		r := report.Files[0]
		if !r.OK || r.Title != sheet.Title || r.Lang != sheet.Lang || len(r.Dropped) != 0 {
			t.Errorf("%s: %+v", name, r)
			continue
		}
		var docJSON string
		if err := f.store.DB.QueryRow(`SELECT doc_json FROM sheets WHERE id = ?`,
			r.SheetID).Scan(&docJSON); err != nil {
			t.Fatal(err)
		}
		again := sheet
		again.Title, again.Lang, again.DocJSON = r.Title, r.Lang, docJSON
		if got := exportMD(t, again); got != first {
			t.Errorf("%s: the second export differs:\n%s", name, got)
		}
		got, want := withoutMDLoss(normalize(t, docJSON)), withoutMDLoss(normalize(t, sheet.DocJSON))
		if !reflect.DeepEqual(got, want) {
			t.Errorf("%s:\ngot  %s\nwant %s", name, mustJSON(t, got), mustJSON(t, want))
		}
	}
}

func exportMD(t *testing.T, sheet library.Sheet) string {
	t.Helper()
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	if err := md.Write(&out, d); err != nil {
		t.Fatal(err)
	}
	return out.String()
}

// withoutMDLoss removes the foreign term marks and the empty paragraphs. Then it joins the
// texts that only such a mark divided.
func withoutMDLoss(v any) any {
	switch v := v.(type) {
	case []any:
		out := []any{}
		for _, c := range v {
			if n, ok := c.(map[string]any); ok {
				if n["type"] == "foreignTerm" || n["type"] == "paragraph" && n["content"] == nil {
					continue
				}
			}
			c = withoutMDLoss(c)
			if last := len(out) - 1; last >= 0 {
				if joined, ok := joinText(out[last], c); ok {
					out[last] = joined
					continue
				}
			}
			out = append(out, c)
		}
		return out
	case map[string]any:
		out := map[string]any{}
		for key, c := range v {
			// A text with no mark that stays has no list of marks.
			if c = withoutMDLoss(c); key != "marks" || len(c.([]any)) > 0 {
				out[key] = c
			}
		}
		return out
	}
	return v
}

// joinText joins two text nodes that have the same marks.
func joinText(first, second any) (any, bool) {
	a, aOK := first.(map[string]any)
	b, bOK := second.(map[string]any)
	if !aOK || !bOK || a["type"] != "text" || b["type"] != "text" || !reflect.DeepEqual(a["marks"], b["marks"]) {
		return nil, false
	}
	a["text"] = a["text"].(string) + b["text"].(string)
	return a, true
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
