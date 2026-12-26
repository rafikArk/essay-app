package search

import (
	"strconv"
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/library"
)

// Extract builds the rows of one sheet, in the order of the places in a result (research R19).
// It does not read the unchosen sentence versions. A bad document gives no rows of its own.
func Extract(sheet library.Sheet, notes []NoteText) []Row {
	var out []Row
	add := func(kind, ref, text string) {
		if strings.TrimSpace(text) == "" {
			return
		}
		row := Row{Kind: kind, Pos: len(out), Text: text}
		if ref != "" {
			row.Ref = &ref
		}
		out = append(out, row)
	}
	add(kindTitle, "", sheet.Title)
	add(kindTopic, "", sheet.Topic)

	root, err := doc.Parse(sheet.DocJSON)
	if err != nil {
		root = &doc.Node{}
	}
	for _, block := range root.Content {
		if block != nil {
			add(kindBlock, str(block.Attrs["id"]), doc.NodeText(block))
		}
	}
	doc.Walk(root, func(n *doc.Node) bool {
		if n.Type == "footnote" {
			add(kindFootnote, str(n.Attrs["id"]), str(n.Attrs["text"]))
		}
		return true
	})
	outline, _ := root.Attrs["outline"].([]any)
	for _, v := range outline {
		item, _ := v.(map[string]any)
		add(kindOutline, str(item["id"]), str(item["text"]))
	}
	for _, n := range notes {
		add(kindNote, strconv.FormatInt(n.ID, 10), n.Text)
	}
	aside, _ := root.Attrs["setAside"].([]any)
	for _, v := range aside {
		entry, _ := v.(map[string]any)
		slice, _ := entry["slice"].(map[string]any)
		add(kindSetAside, str(entry["id"]), sliceText(slice["content"]))
	}
	return out
}

func str(v any) string {
	s, _ := v.(string)
	return s
}

// sliceText gives the plain text of the content of a set-aside slice, footnote text included.
// The content is a list of inline nodes, list items, or blocks. It is still in its JSON form.
func sliceText(content any) string {
	var lines, notes []string
	var line strings.Builder
	flush := func() {
		if line.Len() > 0 {
			lines = append(lines, line.String())
			line.Reset()
		}
		// A footnote gets its own line, so the words around its number stay together.
		lines = append(lines, notes...)
		notes = nil
	}
	var visit func(v any)
	visit = func(v any) {
		node, _ := v.(map[string]any)
		attrs, _ := node["attrs"].(map[string]any)
		switch node["type"] {
		case "text":
			line.WriteString(str(node["text"]))
		case "hardBreak":
			line.WriteByte('\n')
		case "footnote":
			if text := str(attrs["text"]); text != "" {
				notes = append(notes, text)
			}
		default:
			children, _ := node["content"].([]any)
			block := node["type"] == "paragraph" || node["type"] == "heading"
			if block {
				flush()
			}
			for _, child := range children {
				visit(child)
			}
			if block {
				flush()
			}
		}
	}
	nodes, _ := content.([]any)
	for _, n := range nodes {
		visit(n)
	}
	flush()
	return strings.Join(lines, "\n")
}
