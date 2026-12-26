package library

import (
	"slices"
	"testing"

	"essayapp/internal/apperr"
)

func titled(t *testing.T, s *Sheets, title string) int64 {
	t.Helper()
	sheet := create(t, s, "en")
	if _, err := s.UpdateMeta(sheet.ID, MetaPatch{Title: &title}); err != nil {
		t.Fatal(err)
	}
	return sheet.ID
}

func list(t *testing.T, s *Sheets, q SheetQuery) []int64 {
	t.Helper()
	got, err := s.List(q)
	if err != nil {
		t.Fatal(err)
	}
	if got == nil {
		t.Fatal("list is nil")
	}
	ids := []int64{}
	for _, row := range got {
		if row.Trashed != (q.Scope == "trash") {
			t.Errorf("row %d trashed = %v", row.ID, row.Trashed)
		}
		ids = append(ids, row.ID)
	}
	return ids
}

func TestListScopes(t *testing.T) {
	g, s, _ := newLibrary(t)
	all := SheetQuery{Scope: "all", Sort: "created", Order: "asc"}
	if got := list(t, s, all); len(got) != 0 {
		t.Fatalf("empty list = %v", got)
	}
	a := group(t, g, nil, "a")
	child := group(t, g, &a.ID, "child")
	in, deep, top, gone := titled(t, s, "in"), titled(t, s, "deep"), titled(t, s, "top"), titled(t, s, "gone")
	for id, to := range map[int64]int64{in: a.ID, deep: child.ID, gone: a.ID} {
		if _, err := s.Move(id, &to); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []int64{deep, gone} {
		if _, err := s.SetStarred(id, true); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.Trash(gone); err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		query SheetQuery
		want  []int64
	}{
		{all, []int64{in, deep, top}},
		{SheetQuery{Scope: "group", GroupID: &a.ID}, []int64{in}},
		{SheetQuery{Scope: "starred"}, []int64{deep}},
		{SheetQuery{Scope: "trash"}, []int64{gone}},
	}
	for _, c := range cases {
		c.query.Sort, c.query.Order = "created", "asc"
		if got := list(t, s, c.query); !slices.Equal(got, c.want) {
			t.Errorf("%s = %v, want %v", c.query.Scope, got, c.want)
		}
	}
	for _, bad := range []SheetQuery{
		{Scope: "group", Sort: "name", Order: "asc"},
		{Scope: "none", Sort: "name", Order: "asc"},
		{Scope: "all", Sort: "id", Order: "asc"},
		{Scope: "all", Sort: "name", Order: "up"},
	} {
		_, err := s.List(bad)
		wantCode(t, err, apperr.InvalidInput)
	}
}

func TestListFilter(t *testing.T) {
	s, _ := newSheets(t)
	arabic, percent := titled(t, s, "مَقَـالة أولى"), titled(t, s, "100% sure")
	under, plain := titled(t, s, "a_b"), titled(t, s, `AXB \ 1000`)
	cases := map[string][]int64{
		"مقالة":   {arabic},
		"مَقالَة": {arabic},
		"0%":      {percent},
		"a_b":     {under},
		"axb":     {plain},
		`\`:       {plain},
		"nothing": {},
	}
	for filter, want := range cases {
		q := SheetQuery{Scope: "all", Filter: filter, Sort: "created", Order: "asc"}
		if got := list(t, s, q); !slices.Equal(got, want) {
			t.Errorf("filter %q = %v, want %v", filter, got, want)
		}
	}
}

func TestListSort(t *testing.T) {
	s, st := newSheets(t)
	b, c, a := titled(t, s, "Bravo"), titled(t, s, "charlie"), titled(t, s, "alpha")
	for id, times := range map[int64][2]int{b: {1, 2}, c: {2, 3}, a: {3, 1}} {
		if _, err := st.DB.Exec(`UPDATE sheets SET created_at = ?, updated_at = ? WHERE id = ?`,
			times[0], times[1], id); err != nil {
			t.Fatal(err)
		}
	}
	for field, want := range map[string][]int64{"created": {b, c, a}, "updated": {a, b, c}, "name": {a, b, c}} {
		q := SheetQuery{Scope: "all", Sort: field, Order: "asc"}
		if got := list(t, s, q); !slices.Equal(got, want) {
			t.Errorf("%s asc = %v, want %v", field, got, want)
		}
		q.Order = "desc"
		reversed := slices.Clone(want)
		slices.Reverse(reversed)
		if got := list(t, s, q); !slices.Equal(got, reversed) {
			t.Errorf("%s desc = %v, want %v", field, got, reversed)
		}
	}
}
