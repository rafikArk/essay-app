//go:build !race

// The race detector makes the query many times slower, so it does not measure the speed.

package search

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"testing"
	"time"
)

const (
	// queryLimit is the limit of one query with 1,000 essays (SC-006).
	queryLimit = time.Second
	essayCount = 1000
)

// fill makes essays of 1,000 words. Half of them are Arabic with diacritics.
func (f *fixture) fill() {
	f.t.Helper()
	body := func(sentence string) string {
		paragraph := strings.TrimSpace(strings.Repeat(sentence+" ", 10))
		texts := make([]string, 10)
		for i := range texts {
			texts[i] = paragraph
		}
		return paragraphs(texts...)
	}
	en := body("the writer keeps one clear argument of the essay here.")
	ar := body("يَكْتُبُ الكَاتِبُ حُجَّةً وَاضِحَةً فِي كُلِّ مَقَالٍ مِنَ المَقَالَاتِ.")
	for range essayCount {
		_, err := f.sheets.Create(nil, "en")
		f.ok(err)
	}
	f.ok(f.st.Tx(context.Background(), func(tx *sql.Tx) error {
		for i := 1; i <= essayCount; i++ {
			lang, doc := "en", en
			if i%2 == 0 {
				lang, doc = "ar", ar
			}
			_, err := tx.Exec(`UPDATE sheets SET lang = ?, title = ?, doc_json = ? WHERE id = ?`,
				lang, fmt.Sprintf("Essay %04d", i), doc, i)
			if err != nil {
				return err
			}
		}
		return nil
	}))
}

func indexed(tb testing.TB) (*fixture, *Service) {
	f := newFixture(tb)
	f.fill()
	start := time.Now()
	f.ok(reindexStale(f.st))
	tb.Logf("index of %d essays: %v", essayCount, time.Since(start))
	return f, f.service()
}

// Queries with long terms use MATCH. Queries with short terms only read all rows.
var speedQueries = []struct {
	text  string
	total int
}{
	{"argument", 500},
	{"الكاتب", 500},
	{`"clear argument" مقال`, 0},
	{"of", 500},
	{"في", 500},
	{"of he", 500},
	{"qz", 0},
}

func TestSpeed(t *testing.T) {
	f, s := indexed(t)
	for _, q := range speedQueries {
		start := time.Now()
		got, err := s.Query(SearchQuery{Text: q.text})
		took := time.Since(start)
		f.ok(err)
		if got.Total != q.total {
			t.Errorf("%q: %d essays, want %d", q.text, got.Total, q.total)
		}
		if took >= queryLimit {
			t.Errorf("%q took %v, limit %v", q.text, took, queryLimit)
		}
		t.Logf("%q: %v", q.text, took)
	}
}

func BenchmarkQuery(b *testing.B) {
	f, s := indexed(b)
	for _, q := range speedQueries {
		b.Run(q.text, func(b *testing.B) {
			for range b.N {
				_, err := s.Query(SearchQuery{Text: q.text})
				f.ok(err)
			}
		})
	}
}
