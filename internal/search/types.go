// Package search indexes and searches the library
// (specs/003-history-search/contracts/go-bindings.md "search.Service").
package search

import "essayapp/internal/library"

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

// SearchQuery is one search of the library.
type SearchQuery struct {
	Text string `json:"text"`
}

// Place is one place of a result, with the text around the match.
type Place struct {
	Kind   string  `json:"kind"`   // "title" | "topic" | "block" | "footnote" | "outline" | "note" | "setAside"
	Ref    *string `json:"ref"`    // nil for title and topic
	Term   string  `json:"term"`   // the term that matched, as the writer typed it
	Before string  `json:"before"` // original text before the match, at most about 40 characters
	Match  string  `json:"match"`  // original text of the match, with its diacritics
	After  string  `json:"after"`
}

// SearchResult is one essay that matches.
type SearchResult struct {
	Sheet      library.SheetSummary `json:"sheet"`
	GroupName  string               `json:"groupName"` // "" at the top level
	TitleMatch bool                 `json:"titleMatch"`
	Places     []Place              `json:"places"`     // at most 3
	MorePlaces int                  `json:"morePlaces"` // other matching places
}

// SearchResponse is the answer to one query.
type SearchResponse struct {
	Results []SearchResult `json:"results"` // at most 200
	Total   int            `json:"total"`   // essays that match
}
