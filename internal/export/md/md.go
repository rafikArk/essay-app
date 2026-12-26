// Package md writes the export model as a Markdown file (contracts/formats.md "MD",
// research R6 and R9). The same model always gives the same bytes. It uses pure Go only (D86).
package md

import (
	"cmp"
	"io"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"

	"essayapp/internal/bidi"
	"essayapp/internal/doc"
	"essayapp/internal/export/model"
)

// Write writes d as a Markdown file with LF line ends.
func Write(w io.Writer, d model.Document) error {
	p := &page{dir: d.Dir}
	var parts []string
	if d.Title != "" {
		title := []model.Inline{{Kind: model.Text, Text: d.Title}}
		parts = append(parts, "# "+model.LeadMark(bidi.FirstStrong(d.Title), d.Dir)+p.heading(title))
	}
	if body := p.blocks(d.Blocks, false); body != "" {
		parts = append(parts, body)
	}
	var notes []string
	for i, note := range d.Footnotes {
		def := "[^" + strconv.Itoa(i+1) + "]:"
		if line := p.inlines(note.Inlines); line != "" {
			def += " " + model.LeadMark(note.LeadDir, d.Dir) + line
		}
		notes = append(notes, def)
	}
	if len(notes) > 0 {
		parts = append(parts, strings.Join(notes, "\n"))
	}
	if len(parts) == 0 {
		return nil
	}
	_, err := io.WriteString(w, strings.Join(parts, "\n\n")+"\n")
	return err
}

type page struct{ dir string }

// blocks gives the blocks with a blank line between them. In a list item, a nested list
// follows the text with no blank line.
func (p *page) blocks(blocks []model.Block, inItem bool) string {
	var out strings.Builder
	// CommonMark joins two lists of one type that touch. The second one gets another marker.
	lastOrdered, lastOther := false, false
	var before string // the kind of the block before
	for _, b := range blocks {
		var chunk string
		gap := "\n\n"
		switch b.Kind {
		case model.Paragraph:
			if line := p.inlines(b.Inlines); line != "" {
				chunk = model.LeadMark(b.LeadDir, p.dir) + line
			}
		case model.Heading:
			level := min(max(b.Level, 1), 3) + 1
			chunk = strings.Repeat("#", level) + " " + model.LeadMark(b.LeadDir, p.dir) + p.heading(b.Inlines)
		case model.Quote:
			chunk = quote(p.blocks(b.Children, false))
		case model.Bullet, model.Task, model.Ordered:
			// The other marker is for the second of two lists that touch.
			other := false
			isList := before == model.Bullet || before == model.Task || before == model.Ordered
			if isList && (before == model.Ordered) == (b.Kind == model.Ordered) {
				if b.Kind == model.Ordered {
					other = !lastOrdered
				} else {
					other = !lastOther
				}
			}
			if b.Kind == model.Ordered {
				lastOrdered = other
			} else {
				lastOther = other
			}
			chunk = p.list(b, other)
			// Some lists cannot interrupt a paragraph.
			if inItem && !(b.Kind == model.Ordered && b.Start != 1) && !emptyFirst(b) {
				gap = "\n"
			}
		}
		if chunk == "" {
			continue // Markdown cannot hold an empty paragraph.
		}
		if out.Len() > 0 {
			out.WriteString(gap)
		}
		out.WriteString(chunk)
		before = b.Kind
	}
	return out.String()
}

func emptyFirst(list model.Block) bool {
	if len(list.Children) == 0 {
		return true
	}
	first := list.Children[0].Children
	return len(first) == 0 || len(first[0].Inlines) == 0
}

func quote(body string) string {
	lines := strings.Split(body, "\n")
	for i, line := range lines {
		if line == "" {
			lines[i] = ">"
		} else {
			lines[i] = "> " + line
		}
	}
	return strings.Join(lines, "\n")
}

func (p *page) list(list model.Block, other bool) string {
	var items []string
	for i, item := range list.Children {
		marker, box := "-", ""
		switch {
		case list.Kind == model.Ordered:
			marker = strconv.Itoa(list.Start+i) + "."
			if other {
				marker = strconv.Itoa(list.Start+i) + ")"
			}
		case other:
			marker = "*"
		}
		if list.Kind == model.Task {
			box = " [ ]"
			if item.Checked {
				box = " [x]"
			}
		}
		indent := strings.Repeat(" ", len(marker)+1)
		body := p.blocks(item.Children, true)
		// An item with no text in its first paragraph starts on the next line.
		if len(item.Children) > 0 && len(item.Children[0].Inlines) == 0 && body != "" {
			body = "\n" + body
		}
		lines := strings.Split(body, "\n")
		first := marker + box
		if lines[0] != "" {
			first += " " + lines[0]
		}
		for n, line := range lines[1:] {
			if line != "" {
				lines[n+1] = indent + line
			}
		}
		lines[0] = first
		items = append(items, strings.Join(lines, "\n"))
	}
	return strings.Join(items, "\n")
}

// heading gives the text of a heading, which is one line.
func (p *page) heading(inlines []model.Inline) string {
	row := slices.Clone(model.Flatten(inlines))
	for i := range row {
		if row[i].Kind == model.Break {
			row[i] = model.Inline{Kind: model.Text, Text: " "}
		}
	}
	line := p.row(row)
	// A "#" at the end of an ATX heading closes the heading.
	if strings.HasSuffix(line, "#") && !strings.HasSuffix(line, `\#`) {
		line = line[:len(line)-1] + `\#`
	}
	return line
}

func (p *page) inlines(inlines []model.Inline) string { return p.row(model.Flatten(inlines)) }

// The formats and their delimiters. A link is the key "[" with its address after it.
var formats = []struct {
	mark       model.Marks
	key, delim string
}{{model.Bold, "b", "**"}, {model.Italic, "i", "*"}, {model.Strike, "s", "~~"}, {model.Highlight, "h", "=="}}

func keys(in model.Inline) []string {
	var out []string
	if doc.AllowedLink(in.Href) {
		out = append(out, "["+in.Href)
	}
	for _, f := range formats {
		if in.Marks&f.mark != 0 {
			out = append(out, f.key)
		}
	}
	return out
}

// reach counts the inlines from the start of row that keep the format k.
func reach(row []model.Inline, k string) int {
	n := 0
	for _, in := range row {
		if in.Kind != model.Control && !slices.Contains(keys(in), k) {
			break
		}
		n++
	}
	return n
}

// line builds one paragraph. A delimiter must touch a letter, so spaces and isolate
// characters wait in pending until the formats before them are closed.
type line struct {
	out             strings.Builder
	open            []string
	pending, breaks string
	start           bool // no text is on the line yet
}

// closeOthers closes each format from the first one that want does not have.
func (l *line) closeOthers(want []string) {
	keep := 0
	for keep < len(l.open) && slices.Contains(want, l.open[keep]) {
		keep++
	}
	for i := len(l.open) - 1; i >= keep; i-- {
		if href, ok := strings.CutPrefix(l.open[i], "["); ok {
			l.out.WriteString("](" + address(href) + ")")
			continue
		}
		for _, f := range formats {
			if f.key == l.open[i] {
				l.out.WriteString(f.delim)
			}
		}
	}
	l.open = l.open[:keep]
}

// begin writes what comes before the next text: line breaks, pending characters, and
// the lead spaces of that text.
func (l *line) begin(lead string) {
	l.out.WriteString(l.breaks)
	l.breaks = ""
	l.out.WriteString(l.pending)
	l.pending = ""
	// Spaces at the start of a line go away, or make a code block.
	if l.start && lead != "" {
		first := []rune(lead)[0]
		lead = "&#" + strconv.Itoa(int(first)) + ";" + lead[len(string(first)):]
	}
	l.out.WriteString(lead)
}

// bracket keeps a "!" before a "[" from making an image.
func (l *line) bracket() {
	s := l.out.String()
	if strings.HasSuffix(s, "!") && !strings.HasSuffix(s, `\!`) {
		l.out.Reset()
		l.out.WriteString(s[:len(s)-1] + `\!`)
	}
}

func (p *page) row(row []model.Inline) string {
	l := &line{start: true}
	for i, in := range row {
		switch in.Kind {
		case model.Control:
			l.pending += in.Text
		case model.Break:
			l.closeOthers(keys(in))
			if l.out.Len() == 0 {
				continue
			}
			if l.breaks == "" {
				l.out.WriteString(l.pending)
			} else {
				l.breaks += l.pending
			}
			l.pending, l.breaks, l.start = "", l.breaks+"\\\n", true
		case model.FootnoteRef:
			l.closeOthers(keys(in))
			l.begin("")
			l.bracket()
			l.out.WriteString("[^" + strconv.Itoa(in.FootnoteNo) + "]")
			l.start = false
		case model.Text:
			value := strings.ReplaceAll(in.Text, "\n", " ")
			rest := strings.TrimLeftFunc(value, unicode.IsSpace)
			core := strings.TrimRightFunc(rest, unicode.IsSpace)
			if core == "" {
				l.pending += value
				continue
			}
			want := keys(in)
			l.closeOthers(want)
			l.begin(value[:len(value)-len(rest)])
			// The format that stays longest opens first, so it is the outer one.
			add := slices.DeleteFunc(slices.Clone(want), func(k string) bool { return slices.Contains(l.open, k) })
			slices.SortStableFunc(add, func(a, b string) int { return cmp.Compare(reach(row[i:], b), reach(row[i:], a)) })
			for _, k := range add {
				if strings.HasPrefix(k, "[") {
					l.bracket()
					l.out.WriteString("[")
				}
				for _, f := range formats {
					if f.key == k {
						l.out.WriteString(f.delim)
					}
				}
				l.open = append(l.open, k)
			}
			l.out.WriteString(escape(core, l.start))
			l.start = false
			l.pending = rest[len(core):]
		}
	}
	l.closeOthers(nil)
	l.out.WriteString(l.pending)
	return l.out.String()
}

var (
	entity = regexp.MustCompile(`^&(#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);`)
	number = regexp.MustCompile(`^([0-9]{1,9})[.)](\s|$)`)
)

// escape puts a backslash before each character that Markdown can read as syntax
// in its place. lineStart is true for the first text of a line.
func escape(s string, lineStart bool) string {
	dot := -1
	if lineStart {
		if m := number.FindStringSubmatch(s); m != nil {
			dot = len(m[1])
		}
	}
	var b strings.Builder
	for i, r := range s {
		var syntax bool
		switch r {
		case '\\', '*', '_', '[', ']', '`', '<', '|', '~':
			syntax = true
		case '=':
			syntax = i > 0 && s[i-1] == '=' || i+1 < len(s) && s[i+1] == '='
		case '&':
			syntax = entity.MatchString(s[i:])
		}
		if lineStart && i == 0 && strings.ContainsRune("#+->=", r) {
			syntax = true
		}
		if syntax || i == dot {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	return b.String()
}

// address gives a link address. Angle brackets hold spaces and parentheses.
func address(href string) string {
	var b strings.Builder
	for i, r := range href {
		if r == '&' && entity.MatchString(href[i:]) {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	out := b.String()
	if !strings.ContainsAny(out, " ()<>") {
		return out
	}
	return "<" + strings.NewReplacer("<", "%3C", ">", "%3E").Replace(out) + ">"
}
