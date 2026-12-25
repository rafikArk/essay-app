package library

import "essayapp/internal/store"

// The library:changed event (contracts/events.md).
const (
	changedEvent = "library:changed"
	kindGroup    = "group"
	kindSheet    = "sheet"
)

// Change is the payload of the library:changed event.
type Change struct {
	Kind string  `json:"kind"` // "group" | "sheet"
	IDs  []int64 `json:"ids"`
}

// Emitter sends one event to the frontend.
type Emitter func(event string, payload any)

// service is the part that all bound library services share.
type service struct {
	ready chan struct{}
	store *store.Store
	emit  Emitter
}

func newService() service { return service{ready: make(chan struct{})} }

func (s *service) attach(st *store.Store) {
	s.store = st
	close(s.ready)
}

// changed runs after a commit.
func (s *service) changed(kind string, ids ...int64) {
	if s.emit != nil && len(ids) > 0 {
		s.emit(changedEvent, Change{Kind: kind, IDs: ids})
	}
}
