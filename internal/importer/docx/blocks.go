package docx

import (
	"essayapp/internal/doc"
)

// paragraph is one paragraph of the file, before the reader gives it a place in the tree.
type paragraph struct {
	inline       []*doc.Node
	title, quote bool
	plain        bool // in a table or a text box: a plain paragraph
	heading      int  // the source level, 0 for no heading
	list         *listRef
	box          *bool // a checklist item
	left         int   // the direct left indent
}

// reader reads the paragraphs of a file.
type reader struct {
	styles              map[string]*element
	numbering           map[string]listDef
	lists               map[string]*listState
	footnotes, endnotes map[string]*element
	noteText            map[*element]string
	notes               int
	links               map[string]string
	document            *element
	dropped             droppedSet
	err                 error
}

func newReader(p *pack) *reader {
	r := &reader{
		styles: map[string]*element{}, numbering: readNumbering(p.numbering),
		lists: map[string]*listState{}, noteText: map[*element]string{},
		links: p.links, document: p.document, dropped: droppedSet{},
	}
	if p.styles != nil {
		for _, s := range p.styles.kids {
			if s.name == "w:style" {
				r.styles[s.attr("styleId")] = s
			}
		}
	}
	notes := func(root *element) map[string]*element {
		out := map[string]*element{}
		if root != nil {
			for _, n := range root.kids {
				// A note with a type is a separator line, not a note.
				if t := n.attr("type"); t == "" || t == "normal" {
					out[n.attr("id")] = n
				}
			}
		}
		return out
	}
	r.footnotes, r.endnotes = notes(p.footnotes), notes(p.endnotes)
	return r
}

func (r *reader) body() []*paragraph {
	body := r.document.child("w:body")
	if body == nil {
		return nil
	}
	return r.blocks(body, false)
}

// blockWalk collects the paragraphs of the body or of a footnote.
type blockWalk struct {
	r    *reader
	out  []*paragraph
	note bool
	// carry holds the text of a paragraph whose paragraph mark is deleted.
	carry []*doc.Node
}

// blocks gives the paragraphs in e, with tracked changes accepted.
func (r *reader) blocks(e *element, note bool) []*paragraph {
	w := &blockWalk{r: r, note: note}
	w.walk(e, false)
	w.flush()
	return w.out
}

func (w *blockWalk) flush() {
	if len(w.carry) > 0 {
		w.out = append(w.out, &paragraph{inline: w.carry, plain: true})
		w.carry = nil
	}
}

func (w *blockWalk) walk(e *element, plain bool) {
	for _, k := range e.kids {
		switch k.name {
		case "w:p":
			w.paragraph(k, plain)
		case "w:tbl":
			w.r.dropped.add(tables)
			w.walk(k, true)
		case "w:tr":
			if k.child("w:trPr", "w:del") != nil {
				w.r.dropped.add(trackedChanges)
				continue
			}
			if k.child("w:trPr", "w:ins") != nil {
				w.r.dropped.add(trackedChanges)
			}
			w.walk(k, plain)
		case "w:del", "w:moveFrom":
			w.r.dropped.add(trackedChanges)
		case "w:ins", "w:moveTo":
			w.r.dropped.add(trackedChanges)
			w.walk(k, plain)
		case "mc:AlternateContent":
			if content := choose(k); content != nil {
				w.walk(content, plain)
			}
		case "m:oMath", "m:oMathPara":
			w.r.dropped.add(equations)
		case "w:sdtPr", "w:sectPr", "w:tblPr", "w:tcPr":
		default:
			w.walk(k, plain)
		}
	}
}

// merged tells if the paragraph mark is deleted, so that the next paragraph joins this one.
func (w *blockWalk) merged(pPr *element) bool {
	rPr := pPr.child("w:rPr")
	if pPr.child("w:pPrChange") != nil || rPr.child("w:rPrChange") != nil ||
		rPr.child("w:ins") != nil || rPr.child("w:moveTo") != nil {
		w.r.dropped.add(trackedChanges)
	}
	if rPr.child("w:del") != nil || rPr.child("w:moveFrom") != nil {
		w.r.dropped.add(trackedChanges)
		return true
	}
	return false
}

func (w *blockWalk) paragraph(e *element, plain bool) {
	pPr := e.child("w:pPr")
	inline := &inlineWalk{r: w.r, nodes: w.carry, note: w.note}
	w.carry = nil
	inline.walk(e, "")
	if w.merged(pPr) {
		w.carry = inline.nodes
	} else {
		w.out = append(w.out, w.properties(pPr, inline.nodes, plain))
	}
	for _, box := range inline.boxes {
		w.walk(box, true)
	}
}

// properties gives the paragraph its kind from its style and its direct properties.
func (w *blockWalk) properties(pPr *element, inline []*doc.Node, plain bool) *paragraph {
	p := &paragraph{inline: inline, plain: plain}
	// A table cell, a text box, and a footnote keep the text only.
	if plain || w.note {
		return p
	}
	style := w.r.style(pPr.val("w:pStyle"))
	p.title, p.quote, p.heading = style.title, style.quote, style.heading
	if level := number(pPr.val("w:outlineLvl"), 9); level >= 0 && level < 9 && !p.title {
		p.heading, p.quote = level+1, false
	}
	ind := pPr.child("w:ind")
	p.left = number(ind.attr("left"), number(ind.attr("start"), 0))
	p.left = max(0, p.left)
	if p.title || p.heading > 0 {
		return p
	}
	p.list = w.r.list(pPr.child("w:numPr"), style.numPr)
	p.checklist()
	return p
}
