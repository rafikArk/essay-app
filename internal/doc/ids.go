package doc

import (
	"crypto/rand"
	"math/big"
)

const (
	idLength   = 12
	idAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
)

// ReassignIDs gives new block ids to a copy of a document.
// Each top-level block gets an id. A nested block gets one only when it has one.
// Footnote ids stay.
func ReassignIDs(docJSON string) (string, error) {
	root, err := Parse(docJSON)
	if err != nil {
		return "", err
	}
	for _, top := range root.Content {
		Walk(top, func(n *Node) bool {
			_, hasID := n.Attrs["id"]
			if n == top || (hasID && !isInline(n.Type)) {
				if n.Attrs == nil {
					n.Attrs = map[string]any{}
				}
				n.Attrs["id"] = newID()
			}
			return true
		})
	}
	return encode(root)
}

func newID() string {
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
