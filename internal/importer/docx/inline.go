package docx

import (
	"slices"
	"strings"
	"unicode"

	"essayapp/internal/apperr"
	"essayapp/internal/bidi"
	"essayapp/internal/doc"
	"essayapp/internal/importer/build"
)

const (
	maxNote  = 2000 // characters of one footnote (001 doc.Sanitize)
	maxNotes = 10_000
)

// inlineWalk collects the inline nodes of one paragraph.
type inlineWalk struct {
	r     *reader
	nodes []*doc.Node
	boxes []*element // the text boxes, whose paragraphs follow this paragraph
	note  bool       // the paragraph is in a footnote, which holds no footnote
}

// walk reads the content of a paragraph, or of an element in it.
func (w *inlineWalk) walk(e *element, href string) {
	for _, k := range e.kids {
		switch k.name {
		case "w:pPr", "w:rPr", "w:sdtPr", "w:sdtEndPr":
		case "w:r":
			w.run(k, href)
		case "w:hyperlink":
			target := doc.StripBidi(w.r.links[k.attr("id")])
			if !doc.AllowedLink(target) {
				target = href
			}
			w.walk(k, target)
		case "w:del", "w:moveFrom":
			w.r.dropped.add(trackedChanges)
		case "w:ins", "w:moveTo":
			w.r.dropped.add(trackedChanges)
			w.walk(k, href)
		case "w:sdt":
			if box := k.child("w:sdtPr", "w14:checkbox"); box != nil {
				w.add(build.Text(checkboxRune(box), linkMarks(href)...))
			} else {
				w.walk(k, href)
			}
		case "mc:AlternateContent":
			if content := choose(k); content != nil {
				w.walk(content, href)
			}
		case "m:oMath", "m:oMathPara":
			w.r.dropped.add(equations)
		case "w:commentRangeStart":
			w.r.dropped.add(comments)
		default:
			// Fields, smart tags, and other wrappers keep their runs.
			w.walk(k, href)
		}
	}
}

func checkboxRune(box *element) string {
	if v := box.val("w14:checked"); v == "1" || v == "true" {
		return "☒"
	}
	return "☐"
}

func linkMarks(href string) []doc.Mark {
	if href == "" {
		return nil
	}
	return []doc.Mark{build.Link(href)}
}

// on tells if a format element of w:rPr is on.
func on(rPr *element, name string) bool {
	e := rPr.child(name)
	if e == nil {
		return false
	}
	switch e.attr("val") {
	case "0", "false", "off", "none":
		return false
	}
	return true
}

var formats = []struct {
	mark  func() doc.Mark
	names []string
}{
	{build.Bold, []string{"w:b", "w:bCs"}},
	{build.Italic, []string{"w:i", "w:iCs"}},
	{build.Strike, []string{"w:strike", "w:dstrike"}},
	{build.Highlight, []string{"w:highlight"}},
}

// term gives the foreign-term mark of a text, from the w:lang of the run itself (FR-031).
// essay removes the marks that have the essay language.
func term(rPr *element, text string) (doc.Mark, bool) {
	lang := rPr.child("w:lang")
	if lang == nil {
		return doc.Mark{}, false
	}
	attr := ""
	if strings.IndexFunc(text, bidi.IsRTL) >= 0 {
		attr = "bidi"
	} else if strings.IndexFunc(text, bidi.IsLTR) >= 0 {
		attr = "val"
	}
	primary, _, _ := strings.Cut(strings.ToLower(lang.attr(attr)), "-")
	if attr == "" || primary != "en" && primary != "ar" {
		return doc.Mark{}, false
	}
	return build.ForeignTerm(primary), true
}

func (w *inlineWalk) run(run *element, href string) {
	rPr := run.child("w:rPr")
	if rPr.child("w:rPrChange") != nil {
		w.r.dropped.add(trackedChanges)
	}
	var marks []doc.Mark
	for _, f := range formats {
		if slices.ContainsFunc(f.names, func(name string) bool { return on(rPr, name) }) {
			marks = append(marks, f.mark())
		}
	}
	marks = append(marks, linkMarks(href)...)
	w.content(run, rPr, marks)
}

// content reads the children of a run.
func (w *inlineWalk) content(e, rPr *element, marks []doc.Mark) {
	text := func(s string) {
		s = doc.StripBidi(s)
		m := marks
		if mark, ok := term(rPr, s); ok {
			m = append(slices.Clip(marks), mark)
		}
		w.add(build.Text(s, m...))
	}
	for _, k := range e.kids {
		switch k.name {
		case "w:t":
			text(string(k.text))
		case "w:tab":
			text("\t")
		case "w:noBreakHyphen":
			text("\u2011")
		case "w:sym":
			// A symbol font can use private code points, which mean nothing here.
			if code := hex(k.attr("char")); unicode.IsGraphic(code) {
				text(string(code))
			}
		case "w:br", "w:cr":
			if t := k.attr("type"); t != "page" && t != "column" {
				w.add(build.HardBreak())
			}
		case "w:footnoteReference":
			w.footnote(w.r.footnotes, k.attr("id"))
		case "w:endnoteReference":
			w.footnote(w.r.endnotes, k.attr("id"))
		case "w:commentReference":
			w.r.dropped.add(comments)
		case "w:drawing", "w:pict", "w:object":
			w.drawing(k, func(alt string) { text(alt) })
		case "mc:AlternateContent":
			if content := choose(k); content != nil {
				w.content(content, rPr, marks)
			}
		}
	}
}

func hex(s string) rune {
	var out rune
	for _, c := range strings.ToLower(s) {
		digit := strings.IndexRune("0123456789abcdef", c)
		if digit < 0 || out > unicode.MaxRune {
			return 0
		}
		out = out*16 + rune(digit)
	}
	return out
}

// add appends a node, and joins a text node to the one before it when the marks are equal.
func (w *inlineWalk) add(n *doc.Node) {
	if n == nil {
		return
	}
	w.nodes = join(w.nodes, n)
}

func join(nodes []*doc.Node, n *doc.Node) []*doc.Node {
	if len(nodes) > 0 && n.Type == "text" {
		same := func(a, b doc.Mark) bool {
			return a.Type == b.Type && a.Attrs["href"] == b.Attrs["href"] && a.Attrs["lang"] == b.Attrs["lang"]
		}
		if last := nodes[len(nodes)-1]; last.Type == "text" && slices.EqualFunc(last.Marks, n.Marks, same) {
			last.Text += n.Text
			return nodes
		}
	}
	return append(nodes, n)
}

// removeTerms removes the foreign-term marks of the essay language, and joins the texts
// that then have equal marks.
func removeTerms(root *doc.Node, lang string) {
	doc.Walk(root, func(n *doc.Node) bool {
		var out []*doc.Node
		for _, c := range n.Content {
			c.Marks = slices.DeleteFunc(c.Marks, func(m doc.Mark) bool {
				return m.Type == "foreignTerm" && m.Attrs["lang"] == lang
			})
			out = join(out, c)
		}
		n.Content = out
		return true
	})
}

// footnote adds a footnote node with the plain text of the note.
func (w *inlineWalk) footnote(notes map[string]*element, id string) {
	note := notes[id]
	if w.note || note == nil {
		return
	}
	if w.r.notes++; w.r.notes > maxNotes {
		w.r.err = apperr.New(apperr.TooLarge, "footnotes")
		return
	}
	text, ok := w.r.noteText[note]
	if !ok {
		var lines []string
		for _, p := range w.r.blocks(note, true) {
			lines = append(lines, p.plainText())
		}
		text = strings.TrimSpace(strings.Join(lines, " "))
		if runes := []rune(text); len(runes) > maxNote {
			text = string(runes[:maxNote])
		}
		w.r.noteText[note] = text
	}
	w.add(build.Footnote(text))
}

// plainText gives the text of a paragraph in one line.
func (p *paragraph) plainText() string {
	var b strings.Builder
	for _, n := range p.inline {
		switch n.Type {
		case "text":
			b.WriteString(n.Text)
		case "hardBreak":
			b.WriteByte(' ')
		}
	}
	return strings.TrimSpace(b.String())
}
