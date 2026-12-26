package theme

import "testing"

func TestSchemeIsUnknown(t *testing.T) {
	p := Watch(func(string) { t.Error("unexpected change") })
	if got := p.Scheme(); got != "unknown" {
		t.Errorf("scheme: got %q", got)
	}
}
