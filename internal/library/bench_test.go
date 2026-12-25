package library

import (
	"fmt"
	"testing"
	"time"
)

// filterLimit is the limit of the name filter with 1,000 essays (SC-006).
const filterLimit = 500 * time.Millisecond

func fill(tb testing.TB, s *Sheets, n int) {
	tb.Helper()
	for i := range n {
		sheet, err := s.Create(nil, "en")
		if err != nil {
			tb.Fatal(err)
		}
		title := fmt.Sprintf("Essay %04d مقال", i)
		if _, err := s.UpdateMeta(sheet.ID, MetaPatch{Title: &title}); err != nil {
			tb.Fatal(err)
		}
	}
}

func TestFilterSpeed(t *testing.T) {
	s, _ := newSheets(t)
	fill(t, s, 1000)
	cases := []struct {
		filter string
		want   int
	}{{"", 1000}, {"essay", 1000}, {"مقال", 1000}, {"0999", 1}, {"no such name", 0}}
	for _, c := range cases {
		start := time.Now()
		got, err := s.List(SheetQuery{Scope: "all", Filter: c.filter, Sort: "name", Order: "asc"})
		took := time.Since(start)
		if err != nil {
			t.Fatal(err)
		}
		if len(got) != c.want {
			t.Errorf("filter %q: %d rows, want %d", c.filter, len(got), c.want)
		}
		if took >= filterLimit {
			t.Errorf("filter %q took %v, limit %v", c.filter, took, filterLimit)
		}
		t.Logf("filter %q: %v", c.filter, took)
	}
}

func BenchmarkFilter(b *testing.B) {
	s, _ := newSheets(b)
	fill(b, s, 1000)
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if _, err := s.List(SheetQuery{Scope: "all", Filter: "essay", Sort: "updated", Order: "desc"}); err != nil {
			b.Fatal(err)
		}
	}
}
