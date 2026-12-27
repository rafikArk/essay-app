package docx

import (
	"strconv"
	"strings"

	"essayapp/internal/export/model"
)

const (
	step      = 720 // one indent step, half an inch
	hanging   = 360
	maxLevel  = 8 // OOXML has nine list levels
	bulletNum = 0 // the abstract numbers of numberingXML
	digitNum  = 1
)

var itoa = strconv.Itoa

// place is where a block is: the number of quotes and of lists around it.
type place struct{ quote, depth int }

func (p place) props() props {
	var out props
	if p.quote > 0 {
		out.style = "Quote"
	}
	// The style Quote has the indent of one quote.
	if p.depth > 0 || p.quote > 1 {
		out.left = step * (p.quote + p.depth)
	}
	return out
}

func (b *builder) blocks(blocks []model.Block, at place) {
	for _, block := range blocks {
		switch block.Kind {
		case model.Paragraph:
			b.paragraph(at.props(), b.runs(block.Inlines))
		case model.Heading:
			p := at.props()
			p.style = "Heading" + itoa(block.Level)
			p.left = step * (at.quote + at.depth)
			b.paragraph(p, b.runs(block.Inlines))
		case model.Quote:
			b.blocks(block.Children, place{at.quote + 1, at.depth})
		case model.Bullet, model.Ordered, model.Task:
			b.list(block, at)
		}
	}
}

// listNum is one w:num of numbering.xml.
type listNum struct {
	abstract, level, start int
}

func (b *builder) list(list model.Block, at place) {
	level, num := min(at.depth, maxLevel), 0
	if list.Kind != model.Task {
		n := listNum{abstract: bulletNum, level: level}
		if list.Kind == model.Ordered {
			n.abstract, n.start = digitNum, list.Start
		}
		b.nums = append(b.nums, n)
		num = len(b.nums)
	}
	for _, item := range list.Children {
		// The first paragraph of an item has the list mark.
		children, first := item.Children, ""
		if len(children) > 0 && children[0].Kind == model.Paragraph {
			first, children = b.runs(children[0].Inlines), children[1:]
		}
		p := at.props()
		if at.quote == 0 {
			p.style = "ListParagraph"
		}
		if num > 0 {
			p.num, p.level, p.left = num, level, 0
			// The numbering level gives the indent. A quote adds to it.
			if at.quote > 0 {
				p.left, p.hanging = step*(at.quote+at.depth+1), hanging
			}
		} else {
			p.left, p.hanging = step*(at.quote+at.depth+1), hanging
			first = checkbox(item.Checked) + first
		}
		b.paragraph(p, first)
		b.blocks(children, place{at.quote, at.depth + 1})
	}
}

// checkbox gives a check box that Word and LibreOffice can toggle, and a space.
func checkbox(checked bool) string {
	value, box := "0", "☐"
	if checked {
		value, box = "1", "☒"
	}
	return `<w:sdt><w:sdtPr><w14:checkbox><w14:checked w14:val="` + value + `"/>` +
		`<w14:checkedState w14:val="2612" w14:font="MS Gothic"/>` +
		`<w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr>` +
		`<w:sdtContent><w:r><w:t>` + box + `</w:t></w:r></w:sdtContent></w:sdt>` +
		`<w:r><w:t xml:space="preserve"> </w:t></w:r>`
}

// link gives the relationship id of an address.
func (b *builder) link(href string) string {
	id := b.links[href]
	if id == "" {
		// rId1 to rId4 are the fixed parts.
		id = "rId" + itoa(len(b.hrefs)+5)
		b.links[href] = id
		b.hrefs = append(b.hrefs, href)
	}
	return id
}

func (b *builder) documentRels() string {
	var out strings.Builder
	out.WriteString(header + `<Relationships xmlns="` + nsRels + `">` + fixedRels)
	for _, href := range b.hrefs {
		// Word does not open a file that has a space in an address.
		target := strings.ReplaceAll(href, " ", "%20")
		out.WriteString(`<Relationship Id="` + b.links[href] + `" Type="` + relType +
			`hyperlink" Target="` + escape(target) + `" TargetMode="External"/>`)
	}
	out.WriteString(`</Relationships>`)
	return out.String()
}

// footnotesXML gives the two separators that Word needs, then the footnotes from 1.
func (b *builder) footnotesXML(notes []model.Block) string {
	b.out.Reset()
	b.out.WriteString(header + `<w:footnotes ` + namespaces + `>` + "\n" +
		`<w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>` + "\n" +
		`<w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>` + "\n")
	for i, note := range notes {
		b.out.WriteString(`<w:footnote w:id="` + itoa(i+1) + `">`)
		b.paragraph(props{style: "FootnoteText"},
			`<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r>`+
				`<w:r><w:t xml:space="preserve"> </w:t></w:r>`+b.runs(note.Inlines))
		b.out.WriteString("</w:footnote>\n")
	}
	b.out.WriteString(`</w:footnotes>`)
	return b.out.String()
}

func (b *builder) numberingXML() string {
	var out strings.Builder
	out.WriteString(header + `<w:numbering ` + namespaces + `>` + "\n")
	bullets := []string{"•", "◦", "▪"}
	for _, abstract := range []int{bulletNum, digitNum} {
		out.WriteString(`<w:abstractNum w:abstractNumId="` + itoa(abstract) + `">` + "\n")
		for level := range maxLevel + 1 {
			// D99: list numbers are 0 to 9 in both essay languages.
			format, mark := "decimal", "%"+itoa(level+1)+"."
			if abstract == bulletNum {
				format, mark = "bullet", bullets[level%len(bullets)]
			}
			out.WriteString(`<w:lvl w:ilvl="` + itoa(level) + `"><w:start w:val="1"/><w:numFmt w:val="` + format +
				`"/><w:lvlText w:val="` + mark + `"/><w:pPr><w:ind w:left="` + itoa(step*(level+1)) +
				`" w:hanging="` + itoa(hanging) + `"/></w:pPr></w:lvl>` + "\n")
		}
		out.WriteString("</w:abstractNum>\n")
	}
	for i, n := range b.nums {
		out.WriteString(`<w:num w:numId="` + itoa(i+1) + `"><w:abstractNumId w:val="` + itoa(n.abstract) + `"/>`)
		if n.abstract == digitNum {
			// With no override, Word continues the count of the list before.
			out.WriteString(`<w:lvlOverride w:ilvl="` + itoa(n.level) + `"><w:startOverride w:val="` +
				itoa(n.start) + `"/></w:lvlOverride>`)
		}
		out.WriteString("</w:num>\n")
	}
	out.WriteString(`</w:numbering>`)
	return out.String()
}
