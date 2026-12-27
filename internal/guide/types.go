package guide

// Trial is a sentence or paragraph that the writer tries to make better.
type Trial struct {
	Kind            string `json:"kind"`                      // "sentence" | "paragraph"
	Ref             string `json:"ref,omitempty"`             // sentence: 12 base-36 characters
	OriginalBlockID string `json:"originalBlockId,omitempty"` // paragraph
	TrialBlockID    string `json:"trialBlockId,omitempty"`    // paragraph
	StartedAt       int64  `json:"startedAt"`
}

// State is the guide of one essay.
type State struct {
	SheetID      int64   `json:"sheetId"`
	Enabled      bool    `json:"enabled"`
	CurrentStep  int     `json:"currentStep"` // 1 to 9
	StepStates   string  `json:"stepStates"`  // 9 characters of n, d, s
	Step7DoneAt  *int64  `json:"step7DoneAt"`
	FinishedAt   *int64  `json:"finishedAt"`
	RebuildPhase *string `json:"rebuildPhase"` // nil, "outline", "place"
	Trial        *Trial  `json:"trial"`
	ReadingList  string  `json:"readingList"`
	UpdatedAt    int64   `json:"updatedAt"`
}

// StatePatch is a change to the state. Nil and false fields stay unchanged.
type StatePatch struct {
	Enabled       *bool   `json:"enabled"`
	CurrentStep   *int    `json:"currentStep"`
	StepStates    *string `json:"stepStates"`
	FinishedAt    *int64  `json:"finishedAt"`
	ClearFinished bool    `json:"clearFinished"` // FinishedAt must be nil
	RebuildPhase  *string `json:"rebuildPhase"`  // "outline" or "place"
	ClearRebuild  bool    `json:"clearRebuild"`
	Trial         *Trial  `json:"trial"`
	ClearTrial    bool    `json:"clearTrial"`
	Restart       bool    `json:"restart"` // other fields must be empty
}

// RebuildSummary is one row of the list of copies.
type RebuildSummary struct {
	ID        int64 `json:"id"`
	SheetID   int64 `json:"sheetId"`
	CreatedAt int64 `json:"createdAt"`
	WordCount int64 `json:"wordCount"`
}

// Rebuild is the read-only copy of an essay at the start of a rebuild.
type Rebuild struct {
	RebuildSummary
	Title   string `json:"title"`
	Topic   string `json:"topic"`
	Lang    string `json:"lang"`
	DocJSON string `json:"docJson"`
}
