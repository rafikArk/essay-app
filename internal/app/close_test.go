package app

import (
	"context"
	"slices"
	"testing"
	"time"
)

// closeRecorder records the calls of the close flow. Its timers run only on demand.
type closeRecorder struct {
	events []string
	quits  int
	timers []*fakeTimer
}

type fakeTimer struct {
	after   time.Duration
	run     func()
	stopped bool
}

func newClosing(t *testing.T) (*App, *closeRecorder) {
	t.Helper()
	a, r := New("/data/essayapp"), &closeRecorder{}
	a.emit = func(_ context.Context, name string, _ ...interface{}) { r.events = append(r.events, name) }
	a.quit = func(context.Context) {
		r.quits++
		// runtime.Quit runs the close hook again.
		if BeforeClose(a, true) {
			t.Error("the close hook stops the quit of the app")
		}
	}
	a.after = func(d time.Duration, f func()) func() {
		timer := &fakeTimer{after: d, run: f}
		r.timers = append(r.timers, timer)
		return func() { timer.stopped = true }
	}
	Startup(a, context.Background())
	return a, r
}

func TestBeforeCloseAsksTheFrontend(t *testing.T) {
	a, r := newClosing(t)
	if !BeforeClose(a, true) {
		t.Fatal("the first close must stop")
	}
	// A second click during the flush sends no second request.
	if !BeforeClose(a, true) {
		t.Fatal("the second close must stop")
	}
	if !slices.Equal(r.events, []string{"app:flush-request"}) || r.quits != 0 {
		t.Fatalf("events = %q, quits = %d", r.events, r.quits)
	}
	if len(r.timers) != 1 || r.timers[0].after != 5*time.Second {
		t.Fatalf("timers = %d", len(r.timers))
	}
}

func TestBeforeCloseWithNoLibrary(t *testing.T) {
	a, r := newClosing(t)
	if BeforeClose(a, false) || len(r.events) != 0 || len(r.timers) != 0 {
		t.Fatalf("events = %q", r.events)
	}
	if BeforeClose(New("/data/essayapp"), true) {
		t.Fatal("with no window, the close must go on")
	}
}

func TestCloseNow(t *testing.T) {
	a, r := newClosing(t)
	BeforeClose(a, true)
	a.CloseNow()
	if r.quits != 1 || !r.timers[0].stopped {
		t.Fatalf("quits = %d", r.quits)
	}
	// A timer that fired at the same time does not quit again.
	r.timers[0].run()
	if r.quits != 1 {
		t.Fatalf("quits = %d", r.quits)
	}
}

func TestCloseTimeout(t *testing.T) {
	a, r := newClosing(t)
	BeforeClose(a, true)
	r.timers[0].run()
	if r.quits != 1 {
		t.Fatalf("quits = %d", r.quits)
	}
}

func TestCancelClose(t *testing.T) {
	a, r := newClosing(t)
	BeforeClose(a, true)
	a.CancelClose()
	if !r.timers[0].stopped {
		t.Fatal("the timer still runs")
	}
	// A timer that fired at the same time does not quit.
	r.timers[0].run()
	if r.quits != 0 {
		t.Fatalf("quits = %d", r.quits)
	}
	// The next close asks again. An old timer does not end it.
	if !BeforeClose(a, true) || len(r.events) != 2 || len(r.timers) != 2 {
		t.Fatalf("events = %q", r.events)
	}
	r.timers[0].run()
	if r.quits != 0 {
		t.Fatalf("quits = %d", r.quits)
	}
}

func TestCloseNowAfterCancelClose(t *testing.T) {
	a, r := newClosing(t)
	BeforeClose(a, true)
	a.CancelClose()
	a.CloseNow()
	if r.quits != 1 {
		t.Fatalf("quits = %d", r.quits)
	}
}
