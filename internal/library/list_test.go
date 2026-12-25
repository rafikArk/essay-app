package library

import (
	"testing"

	"essayapp/internal/apperr"
)

func TestListActiveSheets(t *testing.T) {
	s, st := newSheets(t)
	query := SheetQuery{Scope: "all", Sort: "updated", Order: "desc"}
	if got, err := s.List(query); err != nil || got == nil || len(got) != 0 {
		t.Fatalf("empty list = %v, %v", got, err)
	}
	old, edited, trashed := create(t, s, "en"), create(t, s, "ar"), create(t, s, "en")
	if _, err := st.DB.Exec(`UPDATE sheets SET updated_at = id`); err != nil {
		t.Fatal(err)
	}
	if _, err := st.DB.Exec(`UPDATE sheets SET trashed_at = 1 WHERE id = ?`, trashed.ID); err != nil {
		t.Fatal(err)
	}
	got, err := s.List(query)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].ID != edited.ID || got[1].ID != old.ID || got[0].Lang != "ar" {
		t.Errorf("list = %+v", got)
	}
	_, err = s.List(SheetQuery{Scope: "trash", Sort: "updated", Order: "desc"})
	wantCode(t, err, apperr.InvalidInput)
}
