package exporter

import "testing"

// FR-050: the dialog hides PDF when the build cannot make it.
func TestDefaults(t *testing.T) {
	s := NewService(nil)
	for _, available := range []bool{true, false} {
		s.pdf = available
		if got := s.Defaults(); got.PDFAvailable != available || got.Paper != "a4" {
			t.Errorf("Defaults = %+v", got)
		}
	}
}
