package pdf

import (
	"os"
	"slices"
	"strings"
	"testing"
	"testing/fstest"

	"essayapp/internal/export/model"
)

const testdata = "../../../testdata/export/"

var fonts = os.DirFS("../../../frontend/src/assets/fonts")

func build(t *testing.T, name string) model.Document {
	t.Helper()
	sheet, err := model.ReadSheet(testdata + "input/" + name + ".json")
	if err != nil {
		t.Fatal(err)
	}
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func TestPrintHTML(t *testing.T) {
	got, err := PrintHTML(build(t, "ref-ar"), "letter", fonts)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{
		`content="default-src 'none'; style-src 'unsafe-inline'; font-src data:"`,
		`@page { size: letter; margin: 20mm; }`,
		`html, body { color: #000; background: #fff; }`,
		`font-family: "Noto Naskh Arabic"; font-weight: 700; font-style: normal; src: url(data:font/ttf;base64,`,
		`<html lang="ar" dir="rtl">`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("no %q", want)
		}
	}
	if got, err := PrintHTML(build(t, "empty"), "", fonts); err != nil || !strings.Contains(got, "size: A4;") {
		t.Error("the default paper is not A4", err)
	}
}

func TestFaces(t *testing.T) {
	word := func(s string, marks model.Marks) model.Document {
		return model.Document{Lang: "en", Blocks: []model.Block{{Kind: model.Quote, Children: []model.Block{
			{Kind: model.Paragraph, Inlines: []model.Inline{{Kind: model.Isolate, Children: []model.Inline{
				{Kind: model.Text, Text: s, Marks: marks}}}}}}}}}
	}
	arabicNote := word("a", model.Italic)
	arabicNote.Footnotes = []model.Block{{Kind: model.Paragraph, Inlines: []model.Inline{{Kind: model.Text, Text: "كتاب", Marks: model.Bold}}}}
	heading := model.Document{Lang: "en", Blocks: []model.Block{{Kind: model.Heading, Level: 1,
		Inlines: []model.Inline{{Kind: model.Text, Text: "a", Marks: model.Italic}}}}}

	for name, c := range map[string]struct {
		d    model.Document
		want []string
	}{
		"plain":       {word("a", 0), []string{"NotoSerif-Regular"}},
		"bold italic": {word("a", model.Bold|model.Italic), []string{"NotoSerif-BoldItalic", "NotoSerif-Regular"}},
		"heading":     {heading, []string{"NotoSerif-Bold", "NotoSerif-BoldItalic", "NotoSerif-Regular"}},
		"arabic": {arabicNote, []string{"NotoNaskhArabic-Bold", "NotoNaskhArabic-Regular",
			"NotoSerif-Bold", "NotoSerif-Italic", "NotoSerif-Regular"}},
		"arabic essay": {model.Document{Lang: "ar", Title: "a"}, []string{"NotoNaskhArabic-Bold",
			"NotoNaskhArabic-Regular", "NotoSerif-Bold", "NotoSerif-Regular"}},
	} {
		got := faces(c.d)
		slices.Sort(got)
		if !slices.Equal(got, c.want) {
			t.Errorf("%s: %v, want %v", name, got, c.want)
		}
	}
}

func TestPrintHTMLNeedsTheFont(t *testing.T) {
	if _, err := PrintHTML(build(t, "empty"), "a4", fstest.MapFS{}); err == nil {
		t.Error("no error with no font file")
	}
}
