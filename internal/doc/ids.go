package doc

import (
	"crypto/rand"
	"math/big"
	"strings"
)

const (
	idLength   = 12
	idAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
)

// ReassignIDs gives new block ids to a copy of a document.
// Each top-level block of the body gets an id. A nested block gets one only when it has one.
// A block of a set-aside slice with the id of a body block gets the same new id,
// and the origin ids follow. Footnote ids, item ids, and sentenceRef ids stay.
func ReassignIDs(docJSON string) (string, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return "", err
	}
	renamed := map[string]string{}
	rename := func(n *Node, required, reuse bool) {
		old, hasID := n.Attrs["id"]
		if !required && (!hasID || isInline(n.Type)) {
			return
		}
		key, _ := old.(string)
		id, known := renamed[key]
		if !known || !reuse {
			id = NewID()
		}
		if key != "" && !known {
			renamed[key] = id
		}
		if n.Attrs == nil {
			n.Attrs = map[string]any{}
		}
		n.Attrs["id"] = id
	}
	for _, top := range root.Content {
		Walk(top, func(n *Node) bool {
			rename(n, n == top, false)
			return true
		})
	}
	for _, slice := range asideSlices(root) {
		nodes := nodesOf(slice["content"])
		for _, top := range nodes {
			Walk(top, func(n *Node) bool {
				rename(n, false, true)
				return true
			})
		}
		slice["content"] = nodes
	}
	list, _ := root.Attrs["setAside"].([]any)
	for _, v := range list {
		entry, _ := v.(map[string]any)
		origin, _ := entry["origin"].(map[string]any)
		for _, key := range []string{"blockId", "prevBlockId", "nextBlockId"} {
			if old, _ := origin[key].(string); renamed[old] != "" {
				origin[key] = renamed[old]
			}
		}
	}
	return encode(root)
}

// ValidID reports whether s has the form of an id: 12 characters, base 36.
func ValidID(s string) bool {
	return len(s) == idLength && strings.Trim(s, idAlphabet) == ""
}

// NewID gives a new random id of a block or a footnote.
func NewID() string {
	id := make([]byte, idLength)
	for i := range id {
		// rand.Int fails only when the system random source fails.
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(idAlphabet))))
		if err != nil {
			panic(err)
		}
		id[i] = idAlphabet[n.Int64()]
	}
	return string(id)
}
