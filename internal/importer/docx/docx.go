// Package docx reads a DOCX file into an essay (004 research R8).
// It reads only the file. It opens no address, and it runs no macro and no field.
// The package uses pure Go only (D86).
package docx

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"errors"
	"io"
	"path"
	"strconv"
	"strings"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/importer/build"
)

// MaxSize is the size limit of a DOCX file on disk, in bytes.
const MaxSize = 50 << 20

// The limits of the zip file and of its XML.
const (
	maxEntries  = 2000
	maxPart     = 64 << 20 // one XML part, after decompression
	maxTotal    = 256 << 20
	maxElements = 2_000_000 // all parts together, which bounds the memory
	maxDepth    = 200
)

// oleHeader starts a protected DOCX file and a .doc file.
var oleHeader = []byte{0xd0, 0xcf, 0x11, 0xe0}

// Read builds an essay from the bytes of a DOCX file. language gives the essay language of a
// text. The reader needs it, because a term in the essay language is not a foreign term.
func Read(data []byte, file string, language func(text string) string) (build.Essay, error) {
	var none build.Essay
	switch {
	case len(data) == 0:
		return none, apperr.New(apperr.Empty, "no bytes")
	case bytes.HasPrefix(data, oleHeader):
		return none, apperr.New(apperr.ProtectedOrOld, "OLE file")
	case !bytes.HasPrefix(data, []byte("PK")):
		return none, apperr.New(apperr.NotDOCX, "not a zip file")
	case len(data) > MaxSize:
		return none, apperr.New(apperr.TooLarge, "file")
	}
	pkg, err := open(data)
	if err != nil {
		return none, err
	}
	return newReader(pkg).essay(file, pkg.title, language)
}

// pack holds the parsed parts of a file.
type pack struct {
	document, styles, numbering, footnotes, endnotes *element
	links                                            map[string]string // external targets by id
	title                                            string            // dc:title
}

type opener struct {
	files    map[string]*zip.File
	elements int
}

func damaged(err error) error { return apperr.New(apperr.Damaged, err.Error()) }

func open(data []byte) (*pack, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, damaged(err)
	}
	if len(zr.File) > maxEntries {
		return nil, apperr.New(apperr.TooLarge, "zip entries")
	}
	o := &opener{files: map[string]*zip.File{}}
	total := uint64(0)
	for _, f := range zr.File {
		// The zip package fails a read that gives more bytes than this size.
		size := f.UncompressedSize64
		ext := strings.ToLower(path.Ext(f.Name))
		if (ext == ".xml" || ext == ".rels") && size > maxPart {
			return nil, apperr.New(apperr.TooLarge, f.Name)
		}
		if size > maxTotal || total+size > maxTotal {
			return nil, apperr.New(apperr.TooLarge, "zip content")
		}
		total += size
		if o.files[f.Name] == nil {
			o.files[f.Name] = f
		}
	}
	return o.pack()
}

func (o *opener) pack() (*pack, error) {
	p := &pack{links: map[string]string{}}
	root, err := o.part("_rels/.rels")
	if err != nil {
		return nil, err
	}
	main := "word/document.xml"
	for _, rel := range relations(root) {
		if rel.kind == "officeDocument" {
			main = resolve("", rel.target)
		}
	}
	if p.document, err = o.part(main); err != nil {
		return nil, err
	}
	if p.document == nil {
		return nil, apperr.New(apperr.Damaged, "no document part")
	}
	dir := path.Dir(main)
	if root, err = o.part(dir + "/_rels/" + path.Base(main) + ".rels"); err != nil {
		return nil, err
	}
	parts := map[string]**element{"styles": &p.styles, "numbering": &p.numbering,
		"footnotes": &p.footnotes, "endnotes": &p.endnotes}
	for _, rel := range relations(root) {
		switch {
		case rel.external:
			if rel.kind == "hyperlink" {
				p.links[rel.id] = rel.target
			}
		case parts[rel.kind] != nil:
			if *parts[rel.kind], err = o.part(resolve(dir, rel.target)); err != nil {
				return nil, err
			}
		}
	}
	core, err := o.part("docProps/core.xml")
	if err != nil {
		return nil, err
	}
	if title := core.child("title"); title != nil {
		p.title = strings.TrimSpace(doc.StripBidi(string(title.text)))
	}
	return p, nil
}

// resolve gives the zip name of a relationship target.
func resolve(dir, target string) string {
	if strings.HasPrefix(target, "/") {
		return strings.TrimPrefix(target, "/")
	}
	return path.Join(dir, target)
}

type relation struct {
	id, kind, target string
	external         bool
}

func relations(root *element) []relation {
	var out []relation
	if root != nil {
		for _, e := range root.kids {
			kind := e.attr("Type")
			out = append(out, relation{id: e.attr("Id"), kind: kind[strings.LastIndexByte(kind, '/')+1:],
				target: e.attr("Target"), external: e.attr("TargetMode") == "External"})
		}
	}
	return out
}

// element is one XML element. name has a prefix for the namespaces that the reader knows.
type element struct {
	name  string
	attrs []xml.Attr
	kids  []*element
	text  []byte
}

var prefixes = map[string]string{
	"http://schemas.openxmlformats.org/wordprocessingml/2006/main": "w:",
	"http://purl.oclc.org/ooxml/wordprocessingml/main":             "w:",
	"http://schemas.microsoft.com/office/word/2010/wordml":         "w14:",
	"http://schemas.openxmlformats.org/officeDocument/2006/math":   "m:",
	"http://purl.oclc.org/ooxml/officeDocument/math":               "m:",
	"http://schemas.openxmlformats.org/markup-compatibility/2006":  "mc:",
}

// part parses one XML part. It gives nil for a part that the file does not have.
// The XML package expands no external entity.
func (o *opener) part(name string) (*element, error) {
	f := o.files[name]
	if f == nil {
		return nil, nil
	}
	rc, err := f.Open()
	if err != nil {
		return nil, damaged(err)
	}
	defer rc.Close()
	d := xml.NewDecoder(io.LimitReader(rc, maxPart+1))
	top := &element{}
	stack := []*element{top}
	for {
		token, err := d.Token()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, damaged(err)
		}
		switch t := token.(type) {
		case xml.StartElement:
			if o.elements++; o.elements > maxElements {
				return nil, apperr.New(apperr.TooLarge, "XML elements")
			}
			if len(stack) > maxDepth {
				return nil, apperr.New(apperr.Damaged, "XML depth")
			}
			e := &element{name: prefixes[t.Name.Space] + t.Name.Local, attrs: t.Copy().Attr}
			parent := stack[len(stack)-1]
			parent.kids = append(parent.kids, e)
			stack = append(stack, e)
		case xml.EndElement:
			stack = stack[:len(stack)-1]
		case xml.CharData:
			e := stack[len(stack)-1]
			e.text = append(e.text, t...)
		}
	}
	if len(top.kids) == 0 {
		return nil, apperr.New(apperr.Damaged, name+" is empty")
	}
	return top.kids[0], nil
}

// attr gives the value of the attribute with this local name.
func (e *element) attr(name string) string {
	if e != nil {
		for _, a := range e.attrs {
			if a.Name.Local == name && a.Name.Space != "xmlns" {
				return a.Value
			}
		}
	}
	return ""
}

// child gives the first child with this name. A nil element has no child.
func (e *element) child(names ...string) *element {
	for _, name := range names {
		if e == nil {
			return nil
		}
		var found *element
		for _, k := range e.kids {
			if k.name == name {
				found = k
				break
			}
		}
		e = found
	}
	return e
}

// val gives w:val of the child at the path.
func (e *element) val(names ...string) string { return e.child(names...).attr("val") }

// has tells if e or a descendant has one of the names.
func (e *element) has(names ...string) bool {
	for _, name := range names {
		if e.name == name {
			return true
		}
	}
	for _, k := range e.kids {
		if k.has(names...) {
			return true
		}
	}
	return false
}

// number gives the value of a whole number, or fallback.
func number(s string, fallback int) int {
	n, err := strconv.Atoi(s)
	if err != nil {
		return fallback
	}
	return n
}

// styleInfo is what a paragraph style says.
type styleInfo struct {
	title, quote bool
	heading      int // the source level, 0 for no heading
	numPr        *element
}

// The names of the quote styles of Word and of LibreOffice, in lower case.
var quoteNames = map[string]bool{
	"quote": true, "intense quote": true, "block text": true,
	"block quotation": true, "quotations": true,
}

// style follows w:basedOn from a style to the styles that it takes its properties from.
// The first style that has a known name or an outline level gives the kind.
func (r *reader) style(id string) styleInfo {
	var out styleInfo
	known := false
	for seen := map[string]bool{}; id != "" && !seen[id]; {
		seen[id] = true
		s := r.styles[id]
		if s == nil {
			break
		}
		if out.numPr == nil {
			out.numPr = s.child("w:pPr", "w:numPr")
		}
		if !known {
			name := strings.ToLower(s.val("w:name"))
			level, found := strings.CutPrefix(name, "heading ")
			outline := number(s.val("w:pPr", "w:outlineLvl"), 9)
			switch {
			case name == "title":
				out.title, known = true, true
			case quoteNames[name]:
				out.quote, known = true, true
			case found && number(level, 0) > 0:
				out.heading, known = number(level, 0), true
			case outline >= 0 && outline < 9:
				out.heading, known = outline+1, true
			}
		}
		id = s.val("w:basedOn")
	}
	return out
}

// titleOf finds the paragraph that gives the title: the first Title paragraph,
// else the first top-level heading (research R8). It gives -1 when there is none.
func titleOf(paragraphs []*paragraph) int {
	for i, p := range paragraphs {
		if p.title && p.plainText() != "" {
			return i
		}
	}
	for i, p := range paragraphs {
		if p.heading == 1 && !p.plain && !p.quote && p.left == 0 && p.plainText() != "" {
			return i
		}
	}
	return -1
}

func (r *reader) essay(file, coreTitle string, language func(string) string) (build.Essay, error) {
	var none build.Essay
	paragraphs := r.body()
	if r.err != nil {
		return none, r.err
	}
	var essay build.Essay
	titleBase := 0
	if i := titleOf(paragraphs); i >= 0 {
		if paragraphs[i].title {
			titleBase = 1
		}
		essay.Title = paragraphs[i].plainText()
		paragraphs = append(paragraphs[:i], paragraphs[i+1:]...)
	} else {
		essay.Title = coreTitle
	}
	essay.Doc = tree(paragraphs)
	build.HeadingLevels(essay.Doc, titleBase)

	text := []string{essay.Title}
	doc.Walk(essay.Doc, func(n *doc.Node) bool {
		switch n.Type {
		case "text":
			text = append(text, n.Text)
		case "footnote":
			note, _ := n.Attrs["text"].(string)
			text = append(text, note)
		}
		return true
	})
	essay.Text = strings.Join(text, " ")
	if strings.TrimSpace(essay.Text) == "" {
		return none, apperr.New(apperr.Empty, "no text")
	}
	removeTerms(essay.Doc, language(essay.Text))
	if essay.Title == "" {
		essay.Title = build.FileTitle(file)
	}
	essay.Dropped = r.dropped.codes()
	return essay, nil
}
