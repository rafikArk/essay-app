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
	NewLibrary       bool        `json:"newLibrary"`     // this run made the library file
	GuideIntroSeen   bool        `json:"guideIntroSeen"` // the writer closed the guide note

	TourPosition TourPosition `json:"tourPosition"`
	TourOffered  bool         `json:"tourOffered"` // the first-start banner showed
	TourDemo     *DemoMap     `json:"tourDemo"`    // nil in a normal library
}

// TourPosition is the place of the writer in the app tour.
type TourPosition struct {
	StepID   string `json:"stepId"`   // "" means no saved position
	Finished bool   `json:"finished"` // true after Finish
}

// DemoMap tells the tour where the demo content is. Only tools/demo writes it.
type DemoMap struct {
	SamplesDir string             `json:"samplesDir"` // absolute path of build/demo/samples
	Langs      map[string]DemoSet `json:"langs"`      // keys "en" and "ar"
}

// DemoSet names the demo essays of one language.
type DemoSet struct {
	Writing    int64  `json:"writing"`    // the 001 essay (all blocks, marks, footnotes)
	Method     int64  `json:"method"`     // the 002 essay (outline, target, versions, notes, set-aside)
	History    int64  `json:"history"`    // the 003 essay with two versions
	Guide      int64  `json:"guide"`      // the 006 essay with the guide on
	RewriteRef string `json:"rewriteRef"` // a sentenceRef id in Method that has versions
	SearchWord string `json:"searchWord"` // the word that find and library search match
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

	TourPosition *TourPosition `json:"tourPosition"`
	TourOffered  *bool         `json:"tourOffered"` // only true
}
