package doc

import "encoding/json"

// RefSet holds the ids that a note can point to. Its fields are never nil.
type RefSet struct {
	Items     map[string]bool // outline items
	Sentences map[string]bool // sentenceRef marks in the body and in the set-aside slices
	Aliases   map[string]bool // ids that a join merged into another sentence
}

// Refs reads the ids of a stored document.
func Refs(docJSON string) (RefSet, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return RefSet{}, err
	}
	out := RefSet{Items: map[string]bool{}, Sentences: map[string]bool{}, Aliases: map[string]bool{}}
	add := func(set map[string]bool, id any) {
		if s, ok := id.(string); ok && ValidID(s) {
			set[s] = true
		}
	}
	marked := func(n *Node) bool {
		for _, m := range n.Marks {
			if m.Type == "sentenceRef" {
				add(out.Sentences, m.Attrs["id"])
			}
		}
		return true
	}
	Walk(root, marked)

	list, _ := root.Attrs["outline"].([]any)
	for _, v := range list {
		item, _ := v.(map[string]any)
		add(out.Items, item["id"])
	}
	versions, _ := root.Attrs["versions"].(map[string]any)
	for _, v := range versions {
		entry, _ := v.(map[string]any)
		aliases, _ := entry["aliases"].([]any)
		for _, id := range aliases {
			add(out.Aliases, id)
		}
	}
	for _, slice := range asideSlices(root) {
		for _, n := range nodesOf(slice["content"]) {
			Walk(n, marked)
		}
	}
	return out, nil
}

// asideSlices gives the slice object of each set-aside entry.
func asideSlices(root *Node) []map[string]any {
	var out []map[string]any
	list, _ := root.Attrs["setAside"].([]any)
	for _, v := range list {
		entry, _ := v.(map[string]any)
		if slice, ok := entry["slice"].(map[string]any); ok {
			out = append(out, slice)
		}
	}
	return out
}

// nodesOf reads a list of nodes from an attribute value. A bad value gives no nodes.
func nodesOf(v any) []*Node {
	data, err := json.Marshal(v)
	if err != nil {
		return nil
	}
	var out []*Node
	if json.Unmarshal(data, &out) != nil {
		return nil
	}
	return out
}
