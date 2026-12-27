package doc

import "strings"

// PlainText returns the body text, one line for each paragraph or heading.
// It does not include the footnote text.
func PlainText(docJSON string) (string, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return "", err
	}
	return NodeText(root), nil
}

// NodeText returns the text of n, one line for each paragraph or heading in it.
// It does not include the footnote text.
func NodeText(n *Node) string {
	var lines []string
	Walk(n, func(n *Node) bool {
		if n.Type != "paragraph" && n.Type != "heading" {
			return true
		}
		var line strings.Builder
		for _, child := range n.Content {
			switch {
			case child == nil:
			case child.Type == "text":
				line.WriteString(child.Text)
			case child.Type == "hardBreak":
				line.WriteByte('\n')
			}
		}
		if line.Len() > 0 {
			lines = append(lines, line.String())
		}
		return false
	})
	return strings.Join(lines, "\n")
}
