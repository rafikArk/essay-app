package textfold

import (
	"encoding/json"
	"os"
	"testing"
)

// The TypeScript fold uses the same vectors.
func TestFold(t *testing.T) {
	data, err := os.ReadFile("../../testdata/text/fold.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct{ Name, In, Out string }
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no vectors")
	}
	for _, c := range cases {
		if got := Fold(c.In); got != c.Out {
			t.Errorf("%s: Fold(%q) = %q, want %q", c.Name, c.In, got, c.Out)
		}
		if got := Fold(c.Out); got != c.Out {
			t.Errorf("%s: Fold is not idempotent for %q: %q", c.Name, c.Out, got)
		}
	}
}
