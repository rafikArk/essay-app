package doc

import (
	"strings"

	"essayapp/internal/apperr"
)

// MaxSize is the size limit of a stored document, in bytes.
const MaxSize = 20 << 20

// maxFootnote is the limit of the footnote text, in characters.
const maxFootnote = 2000

// StripBidi removes the bidi control characters.
func StripBidi(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r == 0x061C, r == 0x200E, r == 0x200F,
			r >= 0x202A && r <= 0x202E, r >= 0x2066 && r <= 0x2069:
			return -1
		}
		return r
	}, s)
}

// Sanitize applies the rules of data-model.md "Go validation" and returns the clean document.
// It also repairs the structure, so that the editor can load the result.
func Sanitize(docJSON string) (string, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return "", err
	}
	root.Marks, root.Text = nil, ""
	root.Content = blocks(root.Content)
	if len(root.Content) == 0 {
		root.Content = []*Node{{Type: "paragraph"}}
	}
	out, err := encode(root)
	if err != nil {
		return "", err
	}
	if len(out) > MaxSize {
		return "", apperr.New(apperr.InvalidInput, "document: larger than 20 MB")
	}
	return out, nil
}

// listItems gives the item type of each list type.
var listItems = map[string]string{
	"bulletList":  "listItem",
	"orderedList": "listItem",
	"taskList":    "taskItem",
}

func isInline(t string) bool { return t == "text" || t == "hardBreak" || t == "footnote" }

// blocks cleans the children of a node that holds blocks.
// Loose inline nodes go into a paragraph. Unknown nodes and stray items give their content.
func blocks(nodes []*Node) []*Node {
	var out []*Node
	var loose []*Node
	flush := func() {
		if len(loose) > 0 {
			out = append(out, &Node{Type: "paragraph", Content: loose})
			loose = nil
		}
	}
	for _, n := range nodes {
		switch {
		case n == nil:
		case isInline(n.Type):
			loose = append(loose, inlines([]*Node{n})...)
		case n.Type == "paragraph" || n.Type == "heading":
			flush()
			n.Content, n.Marks, n.Text = inlines(n.Content), nil, ""
			out = append(out, n)
		case n.Type == "blockquote":
			flush()
			n.Content, n.Marks, n.Text = blocks(n.Content), nil, ""
			if len(n.Content) > 0 {
				out = append(out, n)
			}
		case listItems[n.Type] != "":
			flush()
			n.Content, n.Marks, n.Text = items(n.Content, listItems[n.Type]), nil, ""
			if len(n.Content) > 0 {
				out = append(out, n)
			}
		case len(n.Content) == 0:
			// An unknown node with no children keeps its text, if it has text.
			loose = append(loose, textNode(n.Text)...)
		case allInline(n.Content):
			flush()
			out = append(out, &Node{Type: "paragraph", Content: inlines(n.Content)})
		default:
			flush()
			out = append(out, blocks(n.Content)...)
		}
	}
	flush()
	return out
}

// items cleans the children of a list. Each result has the type itemType.
func items(nodes []*Node, itemType string) []*Node {
	var out, stray []*Node
	add := func(n *Node, content []*Node) {
		content = blocks(content)
		// An item starts with a paragraph.
		if len(content) == 0 || content[0].Type != "paragraph" {
			content = append([]*Node{{Type: "paragraph"}}, content...)
		}
		n.Content, n.Marks, n.Text = content, nil, ""
		out = append(out, n)
	}
	flush := func() {
		if len(stray) > 0 {
			add(&Node{Type: itemType}, stray)
			stray = nil
		}
	}
	for _, n := range nodes {
		switch {
		case n == nil:
		case n.Type == itemType:
			flush()
			add(n, n.Content)
		default:
			stray = append(stray, n)
		}
	}
	flush()
	return out
}

// inlines cleans the children of a paragraph or a heading.
// A node of another type gives its text content.
func inlines(nodes []*Node) []*Node {
	var out []*Node
	for _, n := range nodes {
		if n == nil {
			continue
		}
		switch n.Type {
		case "text":
			for _, t := range textNode(n.Text) {
				t.Marks = marks(n.Marks)
				out = append(out, t)
			}
		case "hardBreak", "footnote":
			if text, ok := n.Attrs["text"].(string); ok {
				n.Attrs["text"] = cut(StripBidi(text), maxFootnote)
			}
			n.Content, n.Marks, n.Text = nil, marks(n.Marks), ""
			out = append(out, n)
		default:
			if len(n.Content) == 0 {
				out = append(out, textNode(n.Text)...)
			} else {
				out = append(out, inlines(n.Content)...)
			}
		}
	}
	return out
}

// cut returns the first n characters (code points) of s.
func cut(s string, n int) string {
	for i := range s {
		if n == 0 {
			return s[:i]
		}
		n--
	}
	return s
}

// textNode returns a text node, or nothing when the clean text is empty.
func textNode(s string) []*Node {
	if s = StripBidi(s); s == "" {
		return nil
	}
	return []*Node{{Type: "text", Text: s}}
}

func allInline(nodes []*Node) bool {
	for _, n := range nodes {
		if n != nil && !isInline(n.Type) {
			return false
		}
	}
	return true
}

// marks drops the unknown marks and the links with a scheme that is not allowed.
func marks(in []Mark) []Mark {
	var out []Mark
	for _, m := range in {
		switch m.Type {
		case "bold", "italic", "strike", "highlight", "foreignTerm":
			out = append(out, m)
		case "link":
			href, _ := m.Attrs["href"].(string)
			href = StripBidi(href)
			if allowedLink(href) {
				m.Attrs["href"] = href
				out = append(out, m)
			}
		}
	}
	return out
}

func allowedLink(href string) bool {
	scheme, _, found := strings.Cut(href, ":")
	switch strings.ToLower(scheme) {
	case "http", "https", "mailto":
		return found
	}
	return false
}
