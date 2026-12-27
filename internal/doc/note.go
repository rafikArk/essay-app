package doc

import (
	"slices"

	"essayapp/internal/apperr"
)

// SanitizeNote applies the note schema of data-model.md "Note document" and returns the clean document.
// It keeps the size limit, the bidi rule, and the cleaners of Sanitize.
func SanitizeNote(docJSON string) (string, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return "", err
	}
	root.Attrs, root.Marks, root.Text = nil, nil, ""
	root.Content = blocks(noteNodes(root.Content))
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

// noteAttrs names the one attribute that a node type keeps in a note.
var noteAttrs = map[string]string{"orderedList": "start", "taskItem": "checked"}

// noteNodes changes a tree to the node types of a note, before the cleaners run.
// A heading becomes a paragraph, a quote gives its content, and a footnote goes away.
// Block ids, item links, and sentenceRef marks go away.
func noteNodes(nodes []*Node) []*Node {
	var out []*Node
	for _, n := range nodes {
		if n == nil || n.Type == "footnote" {
			continue
		}
		switch n.Type {
		case "heading":
			n.Type = "paragraph"
		case "blockquote":
			n.Type = "" // blocks unwraps an unknown node
		}
		key := noteAttrs[n.Type]
		value, ok := n.Attrs[key]
		n.Attrs = nil
		if ok {
			n.Attrs = map[string]any{key: value}
		}
		n.Marks = slices.DeleteFunc(n.Marks, func(m Mark) bool { return m.Type == "sentenceRef" })
		n.Content = noteNodes(n.Content)
		out = append(out, n)
	}
	return out
}
