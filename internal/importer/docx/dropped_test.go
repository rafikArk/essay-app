package docx_test

import (
	"slices"
	"testing"
)

func TestDropped(t *testing.T) {
	ins := func(s string) string { return `<w:ins w:id="1">` + s + `</w:ins>` }
	del := func(s string) string { return `<w:del w:id="2">` + s + `</w:del>` }
	drawing := func(s string) string { return `<w:r><w:drawing><wp:inline>` + s + `</wp:inline></w:drawing></w:r>` }
	box := `<w:txbxContent>` + para("in the box") + `</w:txbxContent>`
	cell := func(s string) string { return `<w:tc><w:tcPr/>` + s + `</w:tc>` }
	cases := []struct {
		name, body, want string
		dropped          []string
	}{
		{"tracked changes", p("", r("", "a")+ins(r("", "b"))+del(`<w:r><w:delText>c</w:delText></w:r>`)+
			`<w:moveFrom>`+r("", "d")+`</w:moveFrom><w:moveTo>`+r("", "e")+`</w:moveTo>`),
			`p("abe")`, []string{"tracked_changes"}},
		{"a deleted paragraph mark", p(`<w:rPr><w:del w:id="3"/></w:rPr>`, r("", "one ")) + para("two"),
			`p("one two")`, []string{"tracked_changes"}},
		{"a deleted row", `<w:tbl><w:tr><w:trPr><w:del w:id="4"/></w:trPr>` + cell(p("", del(r("", "x")))) +
			`</w:tr></w:tbl>` + para("a"), `p("a")`, []string{"tables", "tracked_changes"}},
		{"fields", p("", `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r>`+
			`<w:r><w:fldChar w:fldCharType="separate"/></w:r>`+r("", "7")+`<w:r><w:fldChar w:fldCharType="end"/></w:r>`+
			`<w:fldSimple w:instr="DATE">`+r("", " May")+`</w:fldSimple>`), `p("7 May")`, nil},
		{"a table", `<w:tbl><w:tblPr/><w:tr>` + cell(styled("H1", "a")) + cell(num(0, 1, "b")+p("", "")) + `</w:tr>` +
			`<w:tr>` + cell(`<w:tbl><w:tr>`+cell(para("c"))+`</w:tr></w:tbl>`) + `</w:tr></w:tbl>`,
			`p("a") p("b") p("c")`, []string{"tables"}},
		{"a picture", p("", r("", "see ")+drawing(`<wp:docPr descr="a map"/><a:graphic><a:graphicData><pic:pic/>`+
			`</a:graphicData></a:graphic>`)), `p("see a map")`, []string{"images"}},
		// The picture is at an address. The reader reads only the file (FR-034).
		{"a remote picture", p("", r("", "a")+drawing(`<a:blip r:link="far"/>`)+
			`<w:r><w:pict><v:shape><v:imagedata r:id="far"/></v:shape></w:pict></w:r>`), `p("a")`, []string{"images"}},
		{"a comment", p("", `<w:commentRangeStart w:id="0"/>`+r("", "a")+`<w:r><w:commentReference w:id="0"/></w:r>`),
			`p("a")`, []string{"comments"}},
		{"a text box", p("", r("", "anchor ")+drawing(box)+r("", "text")) + para("after"),
			`p("anchor text") p("in the box") p("after")`, []string{"text_boxes"}},
		{"a text box with a fallback", p("", r("", "a")+`<w:r><mc:AlternateContent><mc:Choice Requires="wps">`+
			`<w:drawing>`+box+`</w:drawing></mc:Choice><mc:Fallback><w:pict>`+box+`</w:pict></mc:Fallback>`+
			`</mc:AlternateContent></w:r>`), `p("a") p("in the box")`, []string{"text_boxes"}},
		{"a fallback with the text", p("", `<w:r><mc:AlternateContent><mc:Choice Requires="x"><w:sym/></mc:Choice>`+
			`<mc:Fallback><w:t>smile</w:t></mc:Fallback></mc:AlternateContent></w:r>`), `p("smile")`, nil},
		{"a chart", p("", r("", "a")+drawing(`<wp:docPr descr="sales"/><a:graphic><a:graphicData>`+
			`<c:chart r:id="c"/></a:graphicData></a:graphic>`)), `p("a")`, []string{"charts"}},
		{"equations", p("", r("", "a")+`<m:oMath><m:r><m:t>x=1</m:t></m:r></m:oMath>`) +
			`<m:oMathPara/>`, `p("a")`, []string{"equations"}},
	}
	for _, c := range cases {
		essay, err := read(zipParts(t, parts(c.body)), "en")
		if err != nil {
			t.Errorf("%s: %v", c.name, err)
			continue
		}
		if got := dumpBlocks(essay.Doc); got != c.want || !slices.Equal(essay.Dropped, c.dropped) {
			t.Errorf("%s: %s %v", c.name, got, essay.Dropped)
		}
	}
}
