package docx_test

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func link(id, text string) string {
	return `<w:hyperlink r:id="` + id + `">` + r("", text) + `</w:hyperlink>`
}

func TestMarks(t *testing.T) {
	body := p("", r("<w:b/>", "a")+r("<w:bCs/>", "b")+r(`<w:b w:val="0"/><w:iCs/>`, "c")+r("<w:dstrike/>", "d")+
		r(`<w:highlight w:val="yellow"/>`, "e")+r(`<w:highlight w:val="none"/><w:u w:val="single"/>`, "f")+r("", "g"))
	check(t, body, `p("ab"{bold} "c"{italic} "d"{strike} "e"{highlight} "fg")`)
	// Tabs, breaks, and special hyphens. A page break is not a line break.
	check(t, p("", `<w:r><w:t>a</w:t><w:tab/><w:t>b</w:t><w:br/><w:t>c</w:t><w:br w:type="page"/><w:noBreakHyphen/></w:r>`),
		"p(\"a\\tb\" br \"c\u2011\")")
	// The bidi controls go, and the two texts join.
	check(t, p("", r("", "a\u2067")+r("", "\u2069b\u200f")), `p("ab")`)
}

func TestLinks(t *testing.T) {
	check(t, p("", link("web", "one")+link("file", "two")+link("none", "three")),
		`p("one"{link=https://example.org/a} "twothree")`)
}

func TestForeignTerms(t *testing.T) {
	ar, en := `<w:lang w:val="en-US" w:bidi="ar-SA"/>`, `<w:lang w:val="en-GB"/>`
	body := p("", r("", "This is an English essay with ")+r(ar, "قلم")+r("", " and ")+r(en, "words")+
		r(ar, " 12 ")+r(`<w:lang w:val="fr-FR"/>`, "mot"))
	// The essay language is English: only the Arabic term has a mark.
	check(t, body, `p("This is an English essay with " "قلم"{foreignTerm=ar} " and words 12 mot")`)
	// In an Arabic essay, the English term has the mark. A style gives no mark.
	check(t, p("", r("", "هذا مقال باللغة العربية مع ")+r(ar, "مكتبة")+r("", " و ")+r(en, "pen")),
		`p("هذا مقال باللغة العربية مع مكتبة و " "pen"{foreignTerm=en})`)
}

func TestFootnotes(t *testing.T) {
	ref := func(kind, id string) string { return `<w:r><w:` + kind + `Reference w:id="` + id + `"/></w:r>` }
	all := parts(p("", r("", "a")+ref("footnote", "2")+ref("endnote", "1")+ref("footnote", "9")))
	all["word/footnotes.xml"] = `<w:footnotes ` + wNS + `><w:footnote w:type="separator" w:id="-1">` + para("line") + `</w:footnote>` +
		`<w:footnote w:id="2">` + p("", `<w:r><w:footnoteRef/></w:r>`+r("", " First ")+r("<w:b/>", "part.")+ref("footnote", "2")) +
		para("Second part.") + `</w:footnote></w:footnotes>`
	all["word/endnotes.xml"] = `<w:endnotes ` + wNS + `><w:endnote w:id="1">` + para(strings.Repeat("ع", 2001)) + `</w:endnote></w:endnotes>`
	essay, err := read(zipParts(t, all), "en")
	if err != nil {
		t.Fatal(err)
	}
	got := dumpBlocks(essay.Doc)
	if !strings.HasPrefix(got, `p("a" fn"First part. Second part." fn"ع`) || strings.Count(got, "fn") != 2 {
		t.Errorf("%.200s", got)
	}
	if n := utf8.RuneCountInString(essay.Doc.Content[0].Content[2].Attrs["text"].(string)); n != 2000 {
		t.Errorf("%d characters", n)
	}
}

func TestLists(t *testing.T) {
	check(t, num(0, 1, "a")+num(1, 2, "b")+num(1, 2, "c")+num(0, 1, "d")+num(0, 3, "e")+para("f")+num(0, 3, "g")+
		num(0, 4, "h")+styled("LB", "i"),
		`bulletList(listItem(p("a") ol1(listItem(p("b")) listItem(p("c")))) listItem(p("d"))) `+
			`ol5(listItem(p("e"))) p("f") ol6(listItem(p("g"))) p("h") bulletList(listItem(p("i")))`)
	// A deeper level starts again after an item of a higher level.
	check(t, num(0, 2, "a")+num(1, 2, "b")+num(0, 2, "c")+num(1, 2, "d"),
		`ol1(listItem(p("a") ol1(listItem(p("b")))) listItem(p("c") ol1(listItem(p("d")))))`)
	// LibreOffice writes one numbered list with two list numbers of one definition.
	restarted := parts(num(0, 3, "a") + num(0, 2, "b") + para("c") + num(0, 2, "d"))
	essay, err := read(zipParts(t, restarted), "en")
	if err != nil {
		t.Fatal(err)
	}
	if got, want := dumpBlocks(essay.Doc), `ol5(listItem(p("a")) listItem(p("b"))) p("c") ol7(listItem(p("d")))`; got != want {
		t.Errorf("got %s", got)
	}
	// An indented paragraph continues an item. A quote can be in an item.
	indented := p(`<w:ind w:left="720"/>`, r("", "more"))
	quoted := p(`<w:pStyle w:val="Q"/><w:ind w:left="1440"/>`, r("", "said"))
	check(t, num(0, 1, "a")+indented+quoted+num(0, 1, "b")+para("end"),
		`bulletList(listItem(p("a") p("more") blockquote(p("said"))) listItem(p("b"))) p("end")`)
	// A list in a quote.
	quotedItem := func(left string, level, text string) string {
		return p(`<w:pStyle w:val="Q"/><w:numPr><w:ilvl w:val="`+level+`"/><w:numId w:val="1"/></w:numPr>`+
			`<w:ind w:left="`+left+`"/>`, r("", text))
	}
	check(t, styled("Q", "a")+quotedItem("1440", "0", "b")+quotedItem("2160", "1", "c")+styled("Q", "d"),
		`blockquote(p("a") bulletList(listItem(p("b") bulletList(listItem(p("c"))))) p("d"))`)
}

func TestChecklists(t *testing.T) {
	box := func(checked, shown string) string {
		return `<w:sdt><w:sdtPr><w14:checkbox><w14:checked w14:val="` + checked + `"/></w14:checkbox></w:sdtPr>` +
			`<w:sdtContent>` + r("", shown) + `</w:sdtContent></w:sdt>`
	}
	item := func(left, content string) string { return p(`<w:ind w:left="`+left+`"/>`, content) }
	// The control gives the state. One space after the box goes away.
	check(t, item("720", box("1", "☐")+r("", " ")+r("<w:b/>", "done"))+item("1440", box("0", "?")+r("", "  two"))+
		item("720", r("", "☑ typed"))+para("☐ plain"),
		`taskList(tasktrue(p("done"{bold}) taskList(taskfalse(p(" two")))) tasktrue(p("typed")) taskfalse(p("plain")))`)
	// A checklist with the numbering of a list.
	check(t, num(0, 1, "☒ a")+num(1, 1, "☐"), `taskList(tasktrue(p("a") taskList(taskfalse(p()))))`)
}
