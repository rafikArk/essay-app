// Package md reads a Markdown file into an essay (004 research R9).
// It reads CommonMark, with task lists, tables, strikethrough, footnotes, and ==text==.
// It reads no other file and no address.
package md

import (
	"bufio"
	"bytes"
	"slices"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	east "github.com/yuin/goldmark/extension/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/renderer/html"
	"github.com/yuin/goldmark/text"
	"github.com/yuin/goldmark/util"
	xhtml "golang.org/x/net/html"

	"essayapp/internal/doc"
	"essayapp/internal/importer/build"
)

var markdown = goldmark.New(
	goldmark.WithExtensions(extension.Strikethrough, extension.TaskList, extension.Table, extension.Footnote),
	goldmark.WithParserOptions(parser.WithInlineParsers(util.Prioritized(highlightParser{}, 500))),
)

// The codes of dropped content, in the order of the 004 data-model.
var codes = []string{"images", "tables", "html", "code"}

type reader struct {
	src     []byte
	notes   map[int]string // footnote texts by goldmark index
	dropped map[string]bool
}

// Read builds an essay from decoded text. The title is the first "#" heading,
// or the name of the file.
func Read(source, path string) build.Essay {
	r := &reader{src: []byte(source), notes: map[int]string{}, dropped: map[string]bool{}}
	root := markdown.Parser().Parse(text.NewReader(r.src))
	r.readNotes(root)

	var essay build.Essay
	titleBase := 0
	for n := root.FirstChild(); n != nil; n = n.NextSibling() {
		if h, ok := n.(*ast.Heading); ok && h.Level == 1 {
			essay.Title = flatten(r.inline(h, nil))
			titleBase = 2
			root.RemoveChild(root, h)
			break
		}
	}
	essay.Doc = build.Doc(r.blocks(root)...)
	build.HeadingLevels(essay.Doc, titleBase)

	essay.Text = essay.Title + " " + flatten([]*doc.Node{essay.Doc})
	doc.Walk(essay.Doc, func(n *doc.Node) bool {
		if note, ok := n.Attrs["text"].(string); ok && n.Type == "footnote" {
			essay.Text += " " + note
		}
		return true
	})
	if essay.Title == "" {
		essay.Title = build.FileTitle(path)
	}
	for _, code := range codes {
		if r.dropped[code] {
			essay.Dropped = append(essay.Dropped, code)
		}
	}
	return essay
}

// readNotes reads the footnote definitions before the body, which refers to them.
func (r *reader) readNotes(root ast.Node) {
	for n := root.FirstChild(); n != nil; n = n.NextSibling() {
		if list, ok := n.(*east.FootnoteList); ok {
			for c := list.FirstChild(); c != nil; c = c.NextSibling() {
				if note, ok := c.(*east.Footnote); ok {
					r.notes[note.Index] = flatten(r.blocks(note))
				}
			}
		}
	}
}

// flatten gives the text of nodes in one line. A footnote has one plain text.
func flatten(nodes []*doc.Node) string {
	var b strings.Builder
	var add func(n *doc.Node)
	add = func(n *doc.Node) {
		switch n.Type {
		case "text":
			b.WriteString(n.Text)
		case "hardBreak":
			b.WriteByte(' ')
		}
		for _, c := range n.Content {
			add(c)
		}
		if n.Type == "paragraph" || n.Type == "heading" {
			b.WriteByte(' ')
		}
	}
	for _, n := range nodes {
		add(n)
	}
	return strings.TrimSpace(b.String())
}

func (r *reader) blocks(parent ast.Node) []*doc.Node {
	var out []*doc.Node
	for c := parent.FirstChild(); c != nil; c = c.NextSibling() {
		switch n := c.(type) {
		case *ast.Heading:
			if inline := trim(r.inline(n, nil)); len(inline) > 0 {
				out = append(out, build.Heading(n.Level, inline...))
			}
		case *ast.Paragraph, *ast.TextBlock, *east.TableCell:
			if inline := trim(r.inline(n, nil)); len(inline) > 0 {
				out = append(out, build.Paragraph(inline...))
			}
		case *ast.Blockquote:
			if inner := r.blocks(n); len(inner) > 0 {
				out = append(out, build.Blockquote(inner...))
			}
		case *ast.List:
			out = append(out, r.list(n)...)
		case *ast.FencedCodeBlock, *ast.CodeBlock:
			r.dropped["code"] = true
			out = append(out, r.code(n)...)
		case *ast.HTMLBlock:
			r.dropped["html"] = true
			out = append(out, r.htmlBlock(n)...)
		case *east.Table:
			r.dropped["tables"] = true
			out = append(out, r.blocks(n)...)
		case *ast.ThematicBreak, *east.FootnoteList:
		default:
			out = append(out, r.blocks(n)...)
		}
	}
	return out
}

// list splits a list at each change between checklist items and other items,
// because a checklist of the essay holds only checklist items.
func (r *reader) list(list *ast.List) []*doc.Node {
	var out, items []*doc.Node
	task, start, number := false, list.Start, list.Start
	flush := func() {
		switch {
		case len(items) == 0:
			return
		case task:
			out = append(out, build.TaskList(items...))
		case list.IsOrdered():
			out = append(out, build.OrderedList(start, items...))
		default:
			out = append(out, build.BulletList(items...))
		}
		items, start = nil, number
	}
	for c := list.FirstChild(); c != nil; c = c.NextSibling() {
		var box *east.TaskCheckBox
		if first := c.FirstChild(); first != nil {
			box, _ = first.FirstChild().(*east.TaskCheckBox)
		}
		if (box != nil) != task {
			flush()
			task, start = box != nil, number
		}
		content := r.blocks(c)
		// An item starts with a paragraph.
		if len(content) == 0 || content[0].Type != "paragraph" {
			content = append([]*doc.Node{build.Paragraph()}, content...)
		}
		if box != nil {
			items = append(items, build.TaskItem(box.IsChecked, content...))
		} else {
			items = append(items, build.ListItem(content...))
		}
		number++
	}
	flush()
	return out
}

// code gives a code block as one paragraph.
func (r *reader) code(n ast.Node) []*doc.Node {
	lines := n.Lines()
	source := strings.Trim(string(lines.Value(r.src)), "\n")
	if source == "" {
		return nil
	}
	var inline []*doc.Node
	for i, line := range strings.Split(source, "\n") {
		if i > 0 {
			inline = append(inline, build.HardBreak())
		}
		inline = append(inline, build.Text(line))
	}
	return []*doc.Node{build.Paragraph(inline...)}
}

// htmlBlock keeps the text of an HTML block. A block tag starts a new paragraph.
func (r *reader) htmlBlock(n *ast.HTMLBlock) []*doc.Node {
	lines := n.Lines()
	source := lines.Value(r.src)
	if n.HasClosure() {
		source = append(slices.Clip(source), n.ClosureLine.Value(r.src)...)
	}
	var out, inline []*doc.Node
	flush := func() {
		if inline = trim(inline); len(inline) > 0 {
			out = append(out, build.Paragraph(inline...))
		}
		inline = nil
	}
	tokens := xhtml.NewTokenizer(bytes.NewReader(source))
	skip := false // inside a script or a style
	for {
		kind := tokens.Next()
		if kind == xhtml.ErrorToken {
			break
		}
		switch kind {
		case xhtml.TextToken:
			if !skip {
				value := string(tokens.Text())
				words := strings.Join(strings.Fields(value), " ")
				if words != value && value != "" {
					// Keep one space where the source has white space at an end.
					if strings.TrimLeft(value, " \t\r\n\f") != value {
						words = " " + words
					}
					if words != " " && strings.TrimRight(value, " \t\r\n\f") != value {
						words += " "
					}
				}
				inline = add(inline, build.Text(words))
			}
		case xhtml.StartTagToken, xhtml.EndTagToken, xhtml.SelfClosingTagToken:
			raw, _ := tokens.TagName()
			switch name := string(raw); name {
			case "script", "style":
				skip = kind == xhtml.StartTagToken
			case "br":
				inline = append(inline, build.HardBreak())
			case "address", "article", "aside", "blockquote", "body", "caption", "dd", "details", "dialog",
				"div", "dl", "dt", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6",
				"head", "header", "hr", "html", "li", "main", "nav", "ol", "p", "pre", "section",
				"summary", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul":
				flush()
			}
		}
	}
	flush()
	return out
}

// add appends a text node, and joins it to the node before it when the marks are equal.
func add(nodes []*doc.Node, n *doc.Node) []*doc.Node {
	if n == nil {
		return nodes
	}
	if len(nodes) > 0 && n.Type == "text" {
		last := nodes[len(nodes)-1]
		same := func(a, b doc.Mark) bool { return a.Type == b.Type && a.Attrs["href"] == b.Attrs["href"] }
		if last.Type == "text" && slices.EqualFunc(last.Marks, n.Marks, same) {
			last.Text += n.Text
			return nodes
		}
	}
	return append(nodes, n)
}

// trim removes the spaces and line breaks at the ends of a paragraph.
func trim(nodes []*doc.Node) []*doc.Node {
	const space = " \t\n"
	for len(nodes) > 0 {
		n := nodes[0]
		if n.Type == "text" {
			n.Text = strings.TrimLeft(n.Text, space)
		}
		if n.Type != "hardBreak" && !(n.Type == "text" && n.Text == "") {
			break
		}
		nodes = nodes[1:]
	}
	for len(nodes) > 0 {
		n := nodes[len(nodes)-1]
		if n.Type == "text" {
			n.Text = strings.TrimRight(n.Text, space)
		}
		if n.Type != "hardBreak" && !(n.Type == "text" && n.Text == "") {
			break
		}
		nodes = nodes[:len(nodes)-1]
	}
	return nodes
}

// with adds a mark, one time for each type.
func with(marks []doc.Mark, m doc.Mark) []doc.Mark {
	if slices.ContainsFunc(marks, func(old doc.Mark) bool { return old.Type == m.Type }) {
		return marks
	}
	return append(slices.Clip(marks), m)
}

// unescape applies the backslash escapes and the character references of a source text.
func unescape(source []byte) string {
	var b bytes.Buffer
	w := bufio.NewWriter(&b)
	// The writer of goldmark gives HTML, and UnescapeString reverses its escapes.
	html.DefaultWriter.Write(w, source)
	w.Flush()
	return xhtml.UnescapeString(b.String())
}

func link(marks []doc.Mark, href string) []doc.Mark {
	if !doc.AllowedLink(href) {
		return marks
	}
	return with(marks, build.Link(href))
}

func (r *reader) inline(parent ast.Node, marks []doc.Mark) []*doc.Node {
	var out []*doc.Node
	text := func(s string, m []doc.Mark) { out = add(out, build.Text(s, m...)) }
	children := func(n ast.Node, m []doc.Mark) {
		for _, c := range r.inline(n, m) {
			out = add(out, c)
		}
	}
	for c := parent.FirstChild(); c != nil; c = c.NextSibling() {
		switch n := c.(type) {
		case *ast.Text:
			value := n.Segment.Value(r.src)
			if n.IsRaw() {
				text(string(value), marks)
			} else {
				text(unescape(value), marks)
			}
			switch {
			case n.HardLineBreak():
				out = append(out, build.HardBreak())
			case n.SoftLineBreak():
				text(" ", marks)
			}
		case *ast.String:
			text(string(n.Value), marks)
		case *ast.CodeSpan:
			r.dropped["code"] = true
			var b strings.Builder
			for s := n.FirstChild(); s != nil; s = s.NextSibling() {
				if t, ok := s.(*ast.Text); ok {
					b.Write(t.Segment.Value(r.src))
				}
			}
			text(strings.ReplaceAll(b.String(), "\n", " "), marks)
		case *ast.Emphasis:
			mark := build.Italic()
			if n.Level == 2 {
				mark = build.Bold()
			}
			children(n, with(marks, mark))
		case *east.Strikethrough:
			children(n, with(marks, build.Strike()))
		case *highlightNode:
			children(n, with(marks, build.Highlight()))
		case *ast.Link:
			children(n, link(marks, unescape(n.Destination)))
		case *ast.AutoLink:
			href := string(n.URL(r.src))
			if n.AutoLinkType == ast.AutoLinkEmail && !strings.HasPrefix(strings.ToLower(href), "mailto:") {
				href = "mailto:" + href
			}
			text(string(n.Label(r.src)), link(marks, href))
		case *ast.Image:
			r.dropped["images"] = true
			children(n, marks) // the alternative text
		case *ast.RawHTML:
			r.dropped["html"] = true
			// An inline HTML part is one tag or one comment. It has no text to keep.
			tag := strings.ToLower(string(n.Segments.Value(r.src)))
			if strings.HasPrefix(tag, "<br") {
				out = append(out, build.HardBreak())
			}
		case *east.FootnoteLink:
			out = append(out, build.Footnote(r.notes[n.Index]))
		case *east.FootnoteBacklink, *east.TaskCheckBox:
		default:
			children(n, marks)
		}
	}
	return out
}
