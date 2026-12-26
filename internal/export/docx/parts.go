package docx

import "essayapp/internal/export/model"

const (
	header     = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` + "\n"
	nsRels     = "http://schemas.openxmlformats.org/package/2006/relationships"
	relType    = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/"
	namespaces = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
		`xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
		`xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ` +
		`xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="w14"`
	wml = "application/vnd.openxmlformats-officedocument.wordprocessingml."
)

const contentTypes = header + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
	`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
	`<Default Extension="xml" ContentType="application/xml"/>` +
	`<Override PartName="/word/document.xml" ContentType="` + wml + `document.main+xml"/>` +
	`<Override PartName="/word/styles.xml" ContentType="` + wml + `styles+xml"/>` +
	`<Override PartName="/word/numbering.xml" ContentType="` + wml + `numbering+xml"/>` +
	`<Override PartName="/word/footnotes.xml" ContentType="` + wml + `footnotes+xml"/>` +
	`<Override PartName="/word/settings.xml" ContentType="` + wml + `settings+xml"/>` +
	`<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
	`<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
	`</Types>`

const packageRels = header + `<Relationships xmlns="` + nsRels + `">` +
	`<Relationship Id="rId1" Type="` + relType + `officeDocument" Target="word/document.xml"/>` +
	`<Relationship Id="rId2" Type="` + nsRels + `/metadata/core-properties" Target="docProps/core.xml"/>` +
	`<Relationship Id="rId3" Type="` + relType + `extended-properties" Target="docProps/app.xml"/>` +
	`</Relationships>`

// fixedRels are the relationships of document.xml that every file has. Links come after them.
const fixedRels = `<Relationship Id="rId1" Type="` + relType + `styles" Target="styles.xml"/>` +
	`<Relationship Id="rId2" Type="` + relType + `numbering" Target="numbering.xml"/>` +
	`<Relationship Id="rId3" Type="` + relType + `footnotes" Target="footnotes.xml"/>` +
	`<Relationship Id="rId4" Type="` + relType + `settings" Target="settings.xml"/>`

const appXML = header + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">` +
	`<Application>essayApp</Application></Properties>`

const settingsXML = header + `<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
	`<w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr>` +
	`<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>` +
	`</w:settings>`

// coreXML has no dates, so that two runs give the same bytes.
func coreXML(d model.Document) string {
	lang := "en-US"
	if d.Lang == "ar" {
		lang = "ar-SA"
	}
	return header + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
		`xmlns:dc="http://purl.org/dc/elements/1.1/">` +
		`<dc:title>` + escape(d.Title) + `</dc:title><dc:language>` + lang + `</dc:language></cp:coreProperties>`
}

// document gives word/document.xml.
func (b *builder) document(d model.Document) string {
	b.out.WriteString(header + `<w:document ` + namespaces + `><w:body>` + "\n")
	start := b.out.Len()
	if d.Title != "" {
		b.paragraph(props{style: "Title"}, b.runs([]model.Inline{{Kind: model.Text, Text: d.Title}}))
	}
	b.blocks(d.Blocks, place{})
	if b.out.Len() == start {
		b.paragraph(props{}, "")
	}
	// A4 with 20 mm margins. D99: footnote numbers are 0 to 9 in both essay languages.
	b.out.WriteString(`<w:sectPr><w:footnotePr><w:numFmt w:val="decimal"/></w:footnotePr>` +
		`<w:pgSz w:w="11906" w:h="16838"/>` +
		`<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>`)
	if b.rtl {
		b.out.WriteString(`<w:bidi/>`)
	}
	b.out.WriteString(`</w:sectPr></w:body></w:document>`)
	return b.out.String()
}
