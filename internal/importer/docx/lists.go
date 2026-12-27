package docx

import (
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"essayapp/internal/doc"
	"essayapp/internal/importer/build"
)

const (
	step     = 720 // one indent step, in twentieths of a point
	maxLevel = 8   // OOXML has nine list levels
)

// listRef is the list of a paragraph.
type listRef struct {
	id      string
	level   int
	ordered bool
	start   int // the number of this item
}

// listLevel is one level of a list definition.
type listLevel struct {
	format  string
	start   int
	restart bool // the list number starts the count again
}

// listDef is one list number (w:num) of numbering.xml.
type listDef struct {
	abstract string
	levels   map[int]listLevel
}

// listState is the count of one abstract list definition.
type listState struct {
	next    [maxLevel + 1]int
	counted [maxLevel + 1]bool
	current [maxLevel + 1]string // the list number that started the list of this level
	seen    map[string]bool      // the restarts that were done
}

// readNumbering gives the levels of each list number of numbering.xml.
func readNumbering(root *element) map[string]listDef {
	out := map[string]listDef{}
	if root == nil {
		return out
	}
	read := func(levels map[int]listLevel, lvl *element) {
		levels[number(lvl.attr("ilvl"), 0)] = listLevel{format: lvl.val("w:numFmt"), start: number(lvl.val("w:start"), 1)}
	}
	abstracts, styled := map[string]*element{}, map[string]*element{}
	for _, e := range root.kids {
		if e.name == "w:abstractNum" {
			abstracts[e.attr("abstractNumId")] = e
			if name := e.val("w:styleLink"); name != "" {
				styled[name] = e
			}
		}
	}
	for _, e := range root.kids {
		if e.name != "w:num" {
			continue
		}
		abstract := abstracts[e.val("w:abstractNumId")]
		if linked := styled[abstract.val("w:numStyleLink")]; linked != nil {
			abstract = linked
		}
		if abstract == nil {
			continue
		}
		levels := map[int]listLevel{}
		for _, lvl := range abstract.kids {
			if lvl.name == "w:lvl" {
				read(levels, lvl)
			}
		}
		for _, override := range e.kids {
			if override.name != "w:lvlOverride" {
				continue
			}
			if lvl := override.child("w:lvl"); lvl != nil {
				read(levels, lvl)
			}
			if start := override.val("w:startOverride"); start != "" {
				i := number(override.attr("ilvl"), 0)
				level := levels[i]
				level.start, level.restart = number(start, level.start), true
				levels[i] = level
			}
		}
		out[e.attr("numId")] = listDef{abstract: e.val("w:abstractNumId"), levels: levels}
	}
	return out
}

// list gives the list of a paragraph from its w:numPr, and counts its items.
// The values of the paragraph come before the values of its style.
func (r *reader) list(direct, style *element) *listRef {
	id := direct.val("w:numId")
	if id == "" {
		id = style.val("w:numId")
	}
	levelText := direct.val("w:ilvl")
	if levelText == "" {
		levelText = style.val("w:ilvl")
	}
	level := max(0, min(maxLevel, number(levelText, 0)))
	list := r.numbering[id]
	def, ok := list.levels[level]
	// The format "none" shows no mark. LibreOffice gives it to the headings.
	if !ok || def.format == "none" {
		return nil
	}
	if def.format == "bullet" {
		return &listRef{id: id, level: level}
	}
	state := r.lists[list.abstract]
	if state == nil {
		state = &listState{seen: map[string]bool{}}
		r.lists[list.abstract] = state
	}
	// List numbers of one definition continue one count, until a number starts it again.
	// LibreOffice writes one list with two such numbers.
	restart := def.restart && !state.seen[id+"/"+strconv.Itoa(level)]
	if restart || !state.counted[level] {
		state.next[level], state.current[level] = max(0, def.start), id
		state.counted[level] = true
		state.seen[id+"/"+strconv.Itoa(level)] = true
	}
	out := &listRef{id: state.current[level], level: level, ordered: true, start: state.next[level]}
	state.next[level]++
	// A deeper level starts again after this item.
	clear(state.counted[level+1:])
	return out
}

// checklist makes a paragraph that starts with a check box into a checklist item.
// One space after the box goes away with it.
func (p *paragraph) checklist() {
	if len(p.inline) == 0 || p.inline[0].Type != "text" {
		return
	}
	first := p.inline[0]
	box, size := utf8.DecodeRuneInString(first.Text)
	if box != '☐' && box != '☑' && box != '☒' {
		return
	}
	checked := box != '☐'
	p.box = &checked
	first.Text = first.Text[size:]
	if first.Text == "" {
		p.inline = p.inline[1:]
		if len(p.inline) == 0 || p.inline[0].Type != "text" {
			return
		}
		first = p.inline[0]
	}
	for _, space := range []string{" ", "\t", "\u00a0"} {
		if rest, found := strings.CutPrefix(first.Text, space); found {
			first.Text = rest
			break
		}
	}
	if first.Text == "" {
		p.inline = p.inline[1:]
	}
}

// frame is a quote or a list item that is open.
type frame struct {
	quote bool
	node  *doc.Node
}

// treeBuilder makes the nesting of the document from the flat list of paragraphs.
// Word has no quote or list elements, so the style and the indent give the nesting.
type treeBuilder struct {
	root  *doc.Node
	stack []frame
	lists map[*doc.Node]string // the list number of each list
}

func (t *treeBuilder) container() *doc.Node {
	if len(t.stack) == 0 {
		return t.root
	}
	return t.stack[len(t.stack)-1].node
}

func (t *treeBuilder) append(n *doc.Node) {
	c := t.container()
	c.Content = append(c.Content, n)
}

func (t *treeBuilder) quotes(n int) int {
	count := 0
	for _, f := range t.stack[:min(n, len(t.stack))] {
		if f.quote {
			count++
		}
	}
	return count
}

func (t *treeBuilder) openQuote() {
	quote := build.Blockquote()
	t.append(quote)
	t.stack = append(t.stack, frame{quote: true, node: quote})
}

// item adds a list item: it keeps the open quotes and items that the item is in.
func (t *treeBuilder) item(p *paragraph) {
	indent := p.left / step
	q, d := 0, 0
	switch {
	case p.list != nil:
		d = p.list.level
		if p.quote {
			q = max(1, indent-1-d)
		}
	case p.quote:
		n := max(0, indent-1)
		q = max(1, t.quotes(n))
		d = max(0, n-q)
	default:
		d = max(0, indent-1)
	}
	keep, quotes, items := 0, 0, 0
	for _, f := range t.stack {
		if f.quote && quotes < q {
			quotes++
		} else if !f.quote && items < d {
			items++
		} else {
			break
		}
		keep++
	}
	t.stack = t.stack[:keep]
	for ; quotes < q; quotes++ {
		t.openQuote()
	}

	typ, id := "taskList", ""
	if p.box == nil {
		typ, id = "bulletList", p.list.id
		if p.list.ordered {
			typ = "orderedList"
		}
	}
	var list *doc.Node
	if c := t.container(); len(c.Content) > 0 {
		if last := c.Content[len(c.Content)-1]; last.Type == typ && t.lists[last] == id {
			list = last
		}
	}
	if list == nil {
		switch typ {
		case "taskList":
			list = build.TaskList()
		case "orderedList":
			list = build.OrderedList(p.list.start)
		default:
			list = build.BulletList()
		}
		t.lists[list] = id
		t.append(list)
	}
	var item *doc.Node
	if p.box != nil {
		item = build.TaskItem(*p.box, build.Paragraph(p.inline...))
	} else {
		item = build.ListItem(build.Paragraph(p.inline...))
	}
	list.Content = append(list.Content, item)
	t.stack = append(t.stack, frame{node: item})
}

// block adds a paragraph or a heading. next is the paragraph after it, or nil.
func (t *treeBuilder) block(p, next *paragraph) {
	indent := p.left / step
	switch {
	case p.quote:
		indent = max(1, indent)
		t.stack = t.stack[:min(indent, len(t.stack))]
		if len(t.stack) == indent && t.quotes(indent) == 0 {
			t.stack = t.stack[:indent-1]
		}
		for len(t.stack) < indent && len(t.stack) <= maxLevel {
			t.openQuote()
		}
	case p.heading > 0:
		t.stack = t.stack[:min(indent, len(t.stack))]
		// A quote can start with a heading, which has no quote style.
		if len(t.stack) < indent && next != nil && next.quote {
			for len(t.stack) < indent && len(t.stack) <= maxLevel {
				t.openQuote()
			}
		}
	default:
		// An indented paragraph can continue a list item. It is not in a quote.
		keep := slices.IndexFunc(t.stack, func(f frame) bool { return f.quote })
		if keep < 0 {
			keep = len(t.stack)
		}
		t.stack = t.stack[:min(indent, keep)]
	}
	if p.heading > 0 {
		t.append(build.Heading(p.heading, p.inline...))
	} else {
		t.append(build.Paragraph(p.inline...))
	}
}

// tree builds the document of the paragraphs.
func tree(paragraphs []*paragraph) *doc.Node {
	t := &treeBuilder{root: build.Doc(), lists: map[*doc.Node]string{}}
	for i, p := range paragraphs {
		if p.title {
			// A second title is a heading.
			p.heading = 1
		}
		switch {
		case p.plain:
			t.stack = nil
			if len(p.inline) > 0 {
				t.append(build.Paragraph(p.inline...))
			}
		case p.heading > 0:
			if p.plainText() != "" {
				var next *paragraph
				if i+1 < len(paragraphs) {
					next = paragraphs[i+1]
				}
				t.block(p, next)
			}
		case p.list != nil || p.box != nil:
			t.item(p)
		default:
			t.block(p, nil)
		}
	}
	return t.root
}
