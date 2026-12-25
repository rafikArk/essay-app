package app

import (
	"sync"
	"time"
)

// flushEvent asks the frontend to save (contracts/events.md).
const flushEvent = "app:flush-request"

// closeTimeout is the time that the frontend has to answer the flush request.
const closeTimeout = 5 * time.Second

// closeState is the state of the close flow (research R3, step 7).
type closeState struct {
	mu      sync.Mutex
	allowed bool
	// stop is not nil while a flush request waits for an answer.
	stop func()
	// request counts the requests, so that an old timer has no effect.
	request int
}

// BeforeClose is the OnBeforeClose hook. A true result stops the close.
// With no open library there is nothing to save, so the close goes on.
// It is not a method, because Wails binds each exported method.
func BeforeClose(a *App, libraryOpen bool) bool {
	ctx := a.ctx.Load()
	if ctx == nil || !libraryOpen {
		return false
	}
	c := &a.close
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.allowed {
		return false
	}
	if c.stop == nil {
		c.request++
		request := c.request
		c.stop = a.after(closeTimeout, func() { a.timeOut(request) })
		a.emit(*ctx, flushEvent)
	}
	return true
}

// CloseNow allows the close and quits.
func (a *App) CloseNow() {
	a.close.mu.Lock()
	a.endRequest()
	a.close.allowed = true
	a.close.mu.Unlock()
	a.quitNow()
}

// CancelClose keeps the app open. The frontend then asks the writer.
func (a *App) CancelClose() {
	a.close.mu.Lock()
	defer a.close.mu.Unlock()
	a.endRequest()
}

// timeOut quits when the frontend did not answer the request.
func (a *App) timeOut(request int) {
	a.close.mu.Lock()
	expired := a.close.stop != nil && a.close.request == request
	if expired {
		a.endRequest()
		a.close.allowed = true
	}
	a.close.mu.Unlock()
	if expired {
		a.quitNow()
	}
}

// endRequest stops the timer. The caller holds the mutex.
func (a *App) endRequest() {
	if a.close.stop != nil {
		a.close.stop()
		a.close.stop = nil
	}
}

// quitNow runs without the mutex, because the quit calls BeforeClose.
func (a *App) quitNow() {
	if ctx := a.ctx.Load(); ctx != nil {
		a.quit(*ctx)
	}
}
