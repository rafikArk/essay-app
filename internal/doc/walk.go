// Package doc reads and cleans the ProseMirror JSON of a sheet (data-model.md "Document tree").
package doc

import (
	"bytes"
	"encoding/json"
	"strings"

	"essayapp/internal/apperr"
)

// Node is one node of the document tree.
type Node struct {
	Type    string         `json:"type"`
	Attrs   map[string]any `json:"attrs,omitempty"`
	Content []*Node        `json:"content,omitempty"`
	Marks   []Mark         `json:"marks,omitempty"`
	Text    string         `json:"text,omitempty"`
}

// Mark is a format on an inline node.
type Mark struct {
	Type  string         `json:"type"`
	Attrs map[string]any `json:"attrs,omitempty"`
}

// Parse reads a document. The root type must be "doc".
func Parse(docJSON string) (*Node, error) {
	var root Node
	if err := json.Unmarshal([]byte(docJSON), &root); err != nil {
		return nil, apperr.New(apperr.InvalidInput, "document: "+err.Error())
	}
	if root.Type != "doc" {
		return nil, apperr.New(apperr.InvalidInput, "document: the root type is not doc")
	}
	return &root, nil
}

// Walk calls visit for n and then for its descendants, in document order.
// When visit returns false, Walk skips the descendants of that node.
func Walk(n *Node, visit func(*Node) bool) {
	if n == nil || !visit(n) {
		return
	}
	for _, child := range n.Content {
		Walk(child, visit)
	}
}

func encode(root *Node) (string, error) {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	// The frontend does not escape "<", ">", and "&". Keep the same size.
	enc.SetEscapeHTML(false)
	if err := enc.Encode(root); err != nil {
		return "", apperr.From(err)
	}
	return strings.TrimSuffix(b.String(), "\n"), nil
}
