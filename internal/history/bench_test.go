package history_test

import (
	"strings"
	"testing"
	"time"
)

// speedLimit is the limit of list, get, and restore (SC-005).
const speedLimit = 2 * time.Second

// largeDoc has 20,000 words in 200 paragraphs.
func largeDoc(word string) string {
	block := `{"type":"paragraph","content":[{"type":"text","text":"` + strings.Repeat(word+" ", 100) + `"}]}`
	return `{"type":"doc","content":[` + strings.TrimSuffix(strings.Repeat(block+",", 200), ",") + `]}`
}

// TestSpeed lists, reads, and restores with 100 versions of 20,000 words.
func TestSpeed(t *testing.T) {
	for lang, word := range map[string]string{"en": "writing", "ar": "الكِتَابَةُ"} {
		t.Run(lang, func(t *testing.T) {
			f := newFixture(t, lang)
			f.write(largeDoc(word), 20000)
			f.note("essay", nil, paragraph(word))
			for range 100 {
				f.save("")
			}
			timed := func(name string, run func()) {
				t.Helper()
				start := time.Now()
				run()
				took := time.Since(start)
				if took >= speedLimit {
					t.Errorf("%s took %v, limit %v", name, took, speedLimit)
				}
				t.Logf("%s: %v", name, took)
			}
			var id int64
			timed("list", func() {
				list := f.list()
				if len(list) != 100 {
					t.Fatalf("%d versions", len(list))
				}
				id = list[99].ID
			})
			timed("get", func() { f.get(id) })
			timed("restore", func() { f.restore(id) })
		})
	}
}
