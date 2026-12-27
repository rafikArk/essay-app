package exporter

import "testing"

// FR-017 and FR-050: the dialog gets the paper of the locale, and hides PDF when the
// build cannot make it.
func TestDefaults(t *testing.T) {
	s := NewService(nil, nil)
	s.paper = func() string { return "letter" }
	for _, available := range []bool{true, false} {
		s.pdf = available
		if got := s.Defaults(); got.PDFAvailable != available || got.Paper != "letter" {
			t.Errorf("Defaults = %+v", got)
		}
	}
}
