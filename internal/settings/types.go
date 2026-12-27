// Package settings keeps the writer's choices in the library file.
package settings

// Settings is the full set of settings that the window reads.
type Settings struct {
	Language         string      `json:"language"`         // stored: "system" | "en" | "ar"
	ResolvedLanguage string      `json:"resolvedLanguage"` // "en" | "ar"
	Theme            string      `json:"theme"`            // "system" | "light" | "dark"
	SystemScheme     string      `json:"systemScheme"`     // "light" | "dark" | "unknown"
	Panes            Panes       `json:"panes"`
	LastSheetID      *int64      `json:"lastSheetId"`
	Scope            Scope       `json:"scope"`
	Sort             Sort        `json:"sort"`
	Find             FindOptions `json:"find"`
	GuideIntroSeen   bool        `json:"guideIntroSeen"` // the writer closed the guide note
}

// Panes tells which side panes are open.
type Panes struct {
	Library   bool `json:"library"`
	SheetList bool `json:"sheetList"`
}

// Scope is the set of sheets that the sheet list shows.
type Scope struct {
	Kind    string `json:"kind"` // "all" | "group" | "starred" | "trash"
	GroupID *int64 `json:"groupId"`
}

// Sort is the order of the sheet list.
type Sort struct {
	Field string `json:"field"` // "updated" | "created" | "name"
	Order string `json:"order"` // "asc" | "desc"
}

// FindOptions are the options of find in an essay. They apply to the whole app.
type FindOptions struct {
	MatchCase        bool `json:"matchCase"`
	IgnoreDiacritics bool `json:"ignoreDiacritics"`
}

// SettingsPatch is a change to the settings. Nil fields stay unchanged.
type SettingsPatch struct {
	Language       *string      `json:"language"`
	Theme          *string      `json:"theme"`
	Panes          *Panes       `json:"panes"`
	LastSheetID    *int64       `json:"lastSheetId"`
	ClearLastSheet bool         `json:"clearLastSheet"`
	Scope          *Scope       `json:"scope"`
	Sort           *Sort        `json:"sort"`
	Find           *FindOptions `json:"find"`
	GuideIntroSeen *bool        `json:"guideIntroSeen"`
}
