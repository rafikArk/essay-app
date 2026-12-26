package model

import (
	"encoding/json"
	"fmt"
	"os"

	"essayapp/internal/library"
)

// ReadSheet reads a reference sheet of testdata/export/input, for the tests and the tools.
func ReadSheet(path string) (library.Sheet, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return library.Sheet{}, err
	}
	var in struct {
		Title   string          `json:"title"`
		Topic   string          `json:"topic"`
		Lang    string          `json:"lang"`
		DocJSON json.RawMessage `json:"doc_json"`
	}
	if err := json.Unmarshal(data, &in); err != nil {
		return library.Sheet{}, fmt.Errorf("%s: %w", path, err)
	}
	sheet := library.Sheet{DocJSON: string(in.DocJSON)}
	sheet.Title, sheet.Topic, sheet.Lang = in.Title, in.Topic, in.Lang
	return sheet, nil
}
