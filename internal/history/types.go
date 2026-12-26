// Package history holds the saved versions of an essay
// (specs/003-history-search/contracts/go-bindings.md "history.Service").
package history

import "essayapp/internal/library"

// The origins of a version.
const (
	originWriter           = "writer"
	originBeforeRestore    = "before_restore"
	originBeforeReplaceAll = "before_replace_all"
)

// VersionSummary is a version with no document.
type VersionSummary struct {
	ID        int64   `json:"id"`
	SheetID   int64   `json:"sheetId"`
	CreatedAt int64   `json:"createdAt"`
	Name      *string `json:"name"`   // nil: no name; the list shows date and time
	Origin    string  `json:"origin"` // "writer" | "before_restore" | "before_replace_all"
	WordCount int     `json:"wordCount"`
	Lang      string  `json:"lang"` // "en" | "ar"
}

// VersionNote is one note of a version. Its JSON is also the form in the database.
type VersionNote struct {
	TargetKind string  `json:"targetKind"` // "essay" | "item" | "sentence"
	TargetRef  *string `json:"targetRef"`
	DocJSON    string  `json:"docJson"`
	CreatedAt  int64   `json:"createdAt"`
	UpdatedAt  int64   `json:"updatedAt"`
}

// EssayVersion is the full data of a version.
type EssayVersion struct {
	VersionSummary
	Format     int           `json:"format"`
	Title      string        `json:"title"`
	Topic      string        `json:"topic"`
	DocJSON    string        `json:"docJson"`
	WordTarget *int          `json:"wordTarget"`
	CharCount  int           `json:"charCount"`
	Notes      []VersionNote `json:"notes"`
}

// SaveVersionRequest is one save of a version. BaseRevision is the revision that the editor has.
type SaveVersionRequest struct {
	SheetID      int64  `json:"sheetId"`
	BaseRevision int64  `json:"baseRevision"`
	Name         string `json:"name"`   // "" means no name
	Origin       string `json:"origin"` // "writer" | "before_replace_all"
}

// RestoreRequest asks for the data of a version in its essay.
type RestoreRequest struct {
	VersionID    int64 `json:"versionId"`
	BaseRevision int64 `json:"baseRevision"`
}

// RestoreResult is the state after a restore.
type RestoreResult struct {
	Sheet  library.Sheet  `json:"sheet"`  // the sheet after the restore, new revision
	Before VersionSummary `json:"before"` // the automatic "before_restore" version
}
