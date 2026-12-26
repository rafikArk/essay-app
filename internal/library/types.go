// Package library holds the bound services for essays (contracts/go-bindings.md).
package library

// Group is a folder of sheets. Groups can hold other groups.
type Group struct {
	ID        int64  `json:"id"`
	ParentID  *int64 `json:"parentId"`
	Name      string `json:"name"`
	Color     string `json:"color"`
	Icon      string `json:"icon"`
	Position  int    `json:"position"`
	CreatedAt int64  `json:"createdAt"`
	UpdatedAt int64  `json:"updatedAt"`
}

// GroupDeletePreview holds the counts for the delete confirmation.
type GroupDeletePreview struct {
	Subgroups int `json:"subgroups"`
	Sheets    int `json:"sheets"`
}

// SheetSummary is a sheet with no document.
type SheetSummary struct {
	ID        int64  `json:"id"`
	GroupID   *int64 `json:"groupId"`
	Title     string `json:"title"`
	Topic     string `json:"topic"`
	Excerpt   string `json:"excerpt"`
	Lang      string `json:"lang"` // "en" | "ar"
	Starred   bool   `json:"starred"`
	Trashed   bool   `json:"trashed"`
	WordCount int    `json:"wordCount"`
	CreatedAt int64  `json:"createdAt"`
	UpdatedAt int64  `json:"updatedAt"`
	// WordTarget is nil when the sheet has no word target.
	WordTarget *int `json:"wordTarget"`
}

// Sheet is a sheet with its document.
type Sheet struct {
	SheetSummary
	DocJSON   string `json:"docJson"` // ProseMirror JSON, see data-model.md
	Revision  int64  `json:"revision"`
	CharCount int    `json:"charCount"`
}

// SaveRequest is one content save. BaseRevision is the revision that the editor has.
type SaveRequest struct {
	ID           int64  `json:"id"`
	BaseRevision int64  `json:"baseRevision"`
	DocJSON      string `json:"docJson"`
	WordCount    int    `json:"wordCount"`
	CharCount    int    `json:"charCount"`
}

// SaveResult is the state of a sheet after a content save.
type SaveResult struct {
	Revision  int64 `json:"revision"`
	UpdatedAt int64 `json:"updatedAt"`
}

// MetaPatch is a change to the title, topic, or language. Nil fields stay unchanged.
type MetaPatch struct {
	Title *string `json:"title"`
	Topic *string `json:"topic"`
	Lang  *string `json:"lang"`

	WordTarget      *int `json:"wordTarget"`      // 1 to 1,000,000
	ClearWordTarget bool `json:"clearWordTarget"` // removes the target; WordTarget must be nil
}

// SheetQuery selects and orders the rows of the sheet list.
type SheetQuery struct {
	Scope   string `json:"scope"`   // "all" | "group" | "starred" | "trash"
	GroupID *int64 `json:"groupId"` // required when Scope == "group"
	Filter  string `json:"filter"`
	Sort    string `json:"sort"`  // "updated" | "created" | "name"
	Order   string `json:"order"` // "asc" | "desc"
}
