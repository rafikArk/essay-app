package search

import (
	"testing"
	"time"
)

// attach gives a service that Attach started, with a short idle delay.
func (f *fixture) attach(delay time.Duration) *Service {
	s := New()
	s.delay = delay
	Attach(s, f.st, f.sheets)
	<-s.ready
	return s
}

// waitIndexed waits until no sheet is stale.
func (f *fixture) waitIndexed() {
	f.t.Helper()
	for end := time.Now().Add(10 * time.Second); len(f.stale()) > 0; time.Sleep(10 * time.Millisecond) {
		if time.Now().After(end) {
			f.t.Fatalf("stale: %v", f.stale())
		}
	}
}

// The start-up job indexes all stale sheets, and Query waits for it.
func TestAttachQueryWaitsForTheStartJob(t *testing.T) {
	f := newFixture(t)
	f.create("", "river")
	s := New()
	answered := make(chan error, 1)
	// An empty query reads no row, so only the job can hold it.
	go func() {
		_, err := s.Query(SearchQuery{})
		answered <- err
	}()

	// The open transaction holds the only connection, so the job cannot run.
	tx, err := f.st.DB.Begin()
	f.ok(err)
	Attach(s, f.st, f.sheets)
	select {
	case <-answered:
		t.Fatal("Query did not wait for the start-up job")
	case <-time.After(100 * time.Millisecond):
	}
	f.ok(tx.Rollback())

	f.ok(<-answered)
	if got := f.stale(); len(got) != 0 {
		t.Fatalf("stale after the start-up job: %v", got)
	}
}

func TestAttachReindexesAfterTheLastSave(t *testing.T) {
	if got := New().delay; got != time.Second {
		t.Fatalf("delay: %v", got)
	}
	f := newFixture(t)
	id := f.create("", "first")
	f.attach(500 * time.Millisecond)

	// Each save starts the delay again.
	start := time.Now()
	for time.Since(start) < 800*time.Millisecond {
		f.write(id, "second")
		time.Sleep(50 * time.Millisecond)
		if len(f.stale()) == 0 {
			t.Fatal("indexed while the saves continued")
		}
	}
	f.waitIndexed()

	// A save after the timer ran starts it again.
	f.write(id, "third")
	f.waitIndexed()
	if f.hits("third") != 1 {
		t.Fatalf("rows: %q", f.rows(id))
	}
}

// Queries, saves, and the idle reindex run together. `go test -race` checks this test.
func TestAttachConcurrentUse(t *testing.T) {
	f := newFixture(t)
	id := f.create("", "river")
	s := New()
	s.delay = time.Millisecond
	Attach(s, f.st, f.sheets)

	done := make(chan error)
	go func() {
		var err error
		for range 20 {
			if _, e := s.Query(SearchQuery{Text: "river"}); e != nil {
				err = e
			}
		}
		done <- err
	}()
	for range 20 {
		f.write(id, "river bank")
	}
	f.ok(<-done)
	f.waitIndexed()
}
