package doc

import (
	"slices"
	"strings"

	"essayapp/internal/apperr"
)

// MaxSize is the size limit of a stored document, in bytes.
const MaxSize = 20 << 20

// The limits of the footnote text and of an outline item, in characters.
const (
	maxFootnote = 2000
	maxItem     = 1000
)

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
	root.Attrs = methodAttrs(root.Attrs)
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
		if n != nil {
			cleanOutlineItem(n)
		}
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
		case "sentenceRef":
			if id, _ := m.Attrs["id"].(string); ValidID(id) {
				out = append(out, m)
			}
		case "link":
			href, _ := m.Attrs["href"].(string)
			href = StripBidi(href)
			if AllowedLink(href) {
				m.Attrs["href"] = href
				out = append(out, m)
			}
		}
	}
	return out
}

// AllowedLink tells if a link address has a scheme that the app keeps (001 FR-036).
func AllowedLink(href string) bool {
	scheme, _, found := strings.Cut(href, ":")
	switch strings.ToLower(scheme) {
	case "http", "https", "mailto":
		return found
	}
	return false
}

// cleanOutlineItem sets a bad item link of a block to null.
func cleanOutlineItem(n *Node) {
	if v, ok := n.Attrs["outlineItem"]; ok {
		if id, _ := v.(string); !ValidID(id) {
			n.Attrs["outlineItem"] = nil
		}
	}
}

// methodAttrs keeps the clean method data of the document. An empty part goes away,
// so a document of 001 stays unchanged.
func methodAttrs(attrs map[string]any) map[string]any {
	out := map[string]any{}
	if list := outline(attrs["outline"]); len(list) > 0 {
		out["outline"] = list
	}
	if m := versions(attrs["versions"]); len(m) > 0 {
		out["versions"] = m
	}
	if list := setAside(attrs["setAside"]); len(list) > 0 {
		out["setAside"] = list
	}
	return out
}

type outlineEntry struct {
	ID        string  `json:"id"`
	Text      string  `json:"text"`
	Level     int     `json:"level"`
	Color     *string `json:"color"`
	Collapsed bool    `json:"collapsed"`
}

var sectionColors = map[string]bool{
	"red": true, "orange": true, "yellow": true, "green": true,
	"teal": true, "blue": true, "purple": true, "gray": true,
}

var oneLine = strings.NewReplacer("\r\n", " ", "\n", " ", "\r", " ", "\u2028", " ", "\u2029", " ")

// outline drops the bad items and repairs the levels.
func outline(v any) []outlineEntry {
	list, _ := v.([]any)
	var out []outlineEntry
	seen := map[string]bool{}
	level := 0
	for _, v := range list {
		m, _ := v.(map[string]any)
		id, _ := m["id"].(string)
		want, _ := m["level"].(float64)
		if !ValidID(id) || seen[id] || (want != 1 && want != 2 && want != 3) {
			continue
		}
		seen[id] = true
		level = min(int(want), level+1)
		text, _ := m["text"].(string)
		e := outlineEntry{ID: id, Level: level, Text: cut(strings.TrimSpace(oneLine.Replace(StripBidi(text))), maxItem)}
		if color, _ := m["color"].(string); level == 1 && sectionColors[color] {
			e.Color = &color
		}
		e.Collapsed, _ = m["collapsed"].(bool)
		out = append(out, e)
	}
	return out
}

type versionEntry struct {
	List    []*[]*Node `json:"list"` // the nil slot is the chosen version
	Aliases []string   `json:"aliases"`
}

// versions cleans the entries of the sentences. Each entry gets one nil slot.
func versions(v any) map[string]versionEntry {
	m, _ := v.(map[string]any)
	out := map[string]versionEntry{}
	for id, v := range m {
		entry, ok := v.(map[string]any)
		if !ok || !ValidID(id) {
			continue
		}
		e := versionEntry{Aliases: []string{}}
		chosen := false
		list, _ := entry["list"].([]any)
		for _, slot := range list {
			switch slot.(type) {
			case nil:
				if !chosen {
					chosen = true
					e.List = append(e.List, nil)
				}
			case []any:
				content := versionInlines(nodesOf(slot))
				e.List = append(e.List, &content)
			}
		}
		if !chosen {
			e.List = append([]*[]*Node{nil}, e.List...)
		}
		aliases, _ := entry["aliases"].([]any)
		for _, a := range aliases {
			if alias, _ := a.(string); ValidID(alias) && !slices.Contains(e.Aliases, alias) {
				e.Aliases = append(e.Aliases, alias)
			}
		}
		out[id] = e
	}
	return out
}

// versionInlines cleans one version. A version has no footnote and no sentenceRef.
// The result is not nil, so an empty version stays a list.
func versionInlines(nodes []*Node) []*Node {
	out := []*Node{}
	for _, n := range inlines(nodes) {
		if n.Type == "footnote" {
			continue
		}
		n.Marks = slices.DeleteFunc(n.Marks, func(m Mark) bool { return m.Type == "sentenceRef" })
		out = append(out, n)
	}
	return out
}

type asideEntry struct {
	ID      string  `json:"id"`
	SavedAt float64 `json:"savedAt"`
	Slice   struct {
		Content   []*Node `json:"content"`
		OpenStart int     `json:"openStart"`
		OpenEnd   int     `json:"openEnd"`
	} `json:"slice"`
	Origin struct {
		BlockID     *string `json:"blockId"`
		Offset      *int    `json:"offset"`
		PrevBlockID *string `json:"prevBlockId"`
		NextBlockID *string `json:"nextBlockId"`
		OutlineItem *string `json:"outlineItem"`
	} `json:"origin"`
}

// setAside cleans the slices and drops the empty ones.
// An entry with a bad id gets a new one, because it holds text of the writer.
func setAside(v any) []asideEntry {
	list, _ := v.([]any)
	var out []asideEntry
	for _, v := range list {
		m, _ := v.(map[string]any)
		slice, _ := m["slice"].(map[string]any)
		var e asideEntry
		if e.Slice.Content = sliceContent(nodesOf(slice["content"])); len(e.Slice.Content) == 0 {
			continue
		}
		if e.ID, _ = m["id"].(string); !ValidID(e.ID) {
			e.ID = newID()
		}
		e.SavedAt, _ = m["savedAt"].(float64)
		e.Slice.OpenStart = count(slice["openStart"])
		e.Slice.OpenEnd = count(slice["openEnd"])
		origin, _ := m["origin"].(map[string]any)
		str := func(key string) *string {
			if s, ok := origin[key].(string); ok {
				s = StripBidi(s)
				return &s
			}
			return nil
		}
		o := &e.Origin
		o.BlockID, o.PrevBlockID, o.NextBlockID = str("blockId"), str("prevBlockId"), str("nextBlockId")
		if n, ok := origin["offset"].(float64); ok && n >= 0 {
			offset := int(n)
			o.Offset = &offset
		}
		if id := str("outlineItem"); id != nil && ValidID(*id) {
			o.OutlineItem = id
		}
		out = append(out, e)
	}
	return out
}

// sliceContent cleans inline nodes, list items, or blocks. It keeps the depth of the slice.
func sliceContent(nodes []*Node) []*Node {
	nodes = slices.DeleteFunc(nodes, func(n *Node) bool { return n == nil })
	if len(nodes) == 0 {
		return nil
	}
	if allInline(nodes) {
		return inlines(nodes)
	}
	for _, itemType := range []string{"listItem", "taskItem"} {
		if !slices.ContainsFunc(nodes, func(n *Node) bool { return n.Type != itemType }) {
			return items(nodes, itemType)
		}
	}
	return blocks(nodes)
}

// count reads a whole number that is not negative.
func count(v any) int {
	n, _ := v.(float64)
	return max(int(n), 0)
}
