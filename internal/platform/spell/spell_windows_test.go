package spell

import (
	"testing"

	"essayapp/internal/apperr"
)

// FR-048: each essay language is available, so no banner shows.
func TestStatusOnWindows(t *testing.T) {
	s := NewService(func(string) string { return "" })
	for _, want := range []SpellStatus{{"en", "en_US", true}, {"ar", "ar", true}} {
		if got, err := s.SetLanguage(want.Lang); err != nil || got != want {
			t.Errorf("%s: got %+v, %v", want.Lang, got, err)
		}
	}
	_, err := s.SetLanguage("fr")
	if e := apperr.From(err); e == nil || e.(*apperr.Error).Code != apperr.InvalidInput {
		t.Errorf("SetLanguage(fr): %v", err)
	}
}
