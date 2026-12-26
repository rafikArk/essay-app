// Package search indexes and searches the library
// (specs/003-history-search/contracts/go-bindings.md "search.Service").
package search

// The kinds of a place (data-model.md "What each kind holds").
const (
	kindTitle    = "title"
	kindTopic    = "topic"
	kindBlock    = "block"
	kindFootnote = "footnote"
	kindOutline  = "outline"
	kindNote     = "note"
	kindSetAside = "setAside"
)

// Row is one searchable place of a sheet.
type Row struct {
	Kind string
	Ref  *string // nil for title and topic
	Pos  int     // order of the place in a result
	Text string  // original plain text
}

// NoteText is the plain text of one note.
type NoteText struct {
	ID   int64
	Text string
}
