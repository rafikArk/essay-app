package html

import (
	"bytes"
	"flag"
	"os"
	"regexp"
	"strings"
	"testing"

	"essayapp/internal/export/model"
)

var update = flag.Bool("update", false, "rewrite the golden files")

const testdata = "../../../testdata/export/"

// network finds a reference that makes a viewer fetch a file.
var network = regexp.MustCompile(`(?i)<script|\ssrc=|url\(|@import|<link|<iframe`)

func write(t *testing.T, d model.Document) string {
	t.Helper()
	var out bytes.Buffer
	if err := Write(&out, d); err != nil {
		t.Fatal(err)
	}
	return out.String()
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
			got := write(t, d)
			if !strings.Contains(got, `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`) {
				t.Error("no Content-Security-Policy")
			}
			if found := network.FindString(got); found != "" {
				t.Errorf("the file has %q", found)
			}
			path := testdata + "golden/" + name + ".html"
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

func text(s string) model.Inline { return model.Inline{Kind: model.Text, Text: s} }

func TestContent(t *testing.T) {
	linked := text("go")
	linked.Href = `https://example.org/?a=1&b="2"`
	linked.Marks = model.Bold | model.Italic | model.Strike | model.Highlight
	unsafe := text("bad")
	unsafe.Href = "javascript:alert(1)"
	d := model.Document{Lang: "ar", Dir: "rtl", Title: "a<b & c",
		Blocks: []model.Block{
			{Kind: model.Heading, Level: 3, Inlines: []model.Inline{text("h")}},
			{Kind: model.Paragraph},
			{Kind: model.Ordered, Start: 3, Children: []model.Block{{Kind: model.Item, Children: []model.Block{
				{Kind: model.Paragraph, Inlines: []model.Inline{linked, unsafe, {Kind: model.Break},
					{Kind: model.FootnoteRef, FootnoteNo: 1},
					{Kind: model.Isolate, Dir: "ltr", Lang: "en", Children: []model.Inline{text("x")}}}},
			}}}},
			{Kind: model.Task, Children: []model.Block{
				{Kind: model.Item, Checked: true, Children: []model.Block{{Kind: model.Paragraph, Inlines: []model.Inline{text("done")}}}},
				{Kind: model.Item},
			}},
		},
		Footnotes: []model.Block{{Kind: model.Paragraph, Inlines: []model.Inline{text("note")}}},
	}
	got := write(t, d)
	for _, want := range []string{
		`<html lang="ar" dir="rtl">`,
		`<title>a&lt;b &amp; c</title>`,
		`<h1 class="title" dir="rtl">a&lt;b &amp; c</h1>`,
		`<h4 dir="rtl">h</h4>`,
		`<p dir="rtl"><br></p>`,
		`<ol start="3" dir="rtl">`,
		`<a href="https://example.org/?a=1&amp;b=&#34;2&#34;"><strong><em><s><mark>go</mark></s></em></strong></a>bad<br>`,
		`<sup><a href="#fn1" id="fnref1">١</a></sup>`,
		`<bdi dir="ltr" lang="en">x</bdi>`,
		`<ul class="tasks" dir="rtl">`,
		`<li dir="rtl"><input type="checkbox" disabled checked><p dir="rtl">done</p>`,
		`<li dir="rtl"><input type="checkbox" disabled></li>`,
		`<li id="fn1" dir="rtl"><p dir="rtl">note <a class="back" href="#fnref1">↩</a></p></li>`,
		`list-style-type: arabic-indic`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("no %q in\n%s", want, got)
		}
	}
	if strings.Contains(got, "javascript:") {
		t.Error("the file has an unsafe link")
	}
	d.Lang, d.Dir = "en", "ltr"
	if got := write(t, d); strings.Contains(got, "arabic-indic") || !strings.Contains(got, `id="fnref1">1</a>`) {
		t.Errorf("an English essay uses 0 to 9:\n%s", got)
	}
}
