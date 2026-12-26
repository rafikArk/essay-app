package model

import (
	"encoding/json"
	"fmt"
	"os"

	"essayapp/internal/library"
	"essayapp/internal/notes"
)

// inputFile is the form of a reference sheet of testdata/export/input.
type inputFile struct {
	Title      string          `json:"title"`
	Topic      string          `json:"topic"`
	Lang       string          `json:"lang"`
	WordTarget *int            `json:"word_target"`
	DocJSON    json.RawMessage `json:"doc_json"`
	Notes      []struct {
		ID        int64           `json:"id"`
		Target    notes.Target    `json:"target"`
		CreatedAt int64           `json:"createdAt"`
		DocJSON   json.RawMessage `json:"docJson"`
	} `json:"notes"`
}

func readInput(path string) (inputFile, error) {
	var in inputFile
	data, err := os.ReadFile(path)
	if err != nil {
		return in, err
	}
	if err := json.Unmarshal(data, &in); err != nil {
		return in, fmt.Errorf("%s: %w", path, err)
	}
	return in, nil
}

// ReadSheet reads the sheet of a reference file, for the tests and the tools.
func ReadSheet(path string) (library.Sheet, error) {
	in, err := readInput(path)
	if err != nil {
		return library.Sheet{}, err
	}
	sheet := library.Sheet{DocJSON: string(in.DocJSON)}
	sheet.Title, sheet.Topic, sheet.Lang = in.Title, in.Topic, in.Lang
	sheet.WordTarget = in.WordTarget
	return sheet, nil
}

// ReadNotes reads the notes of a reference file, in the order of the file.
func ReadNotes(path string) ([]notes.Note, error) {
	in, err := readInput(path)
	if err != nil {
		return nil, err
	}
	var out []notes.Note
	for _, n := range in.Notes {
		out = append(out, notes.Note{ID: n.ID, Target: n.Target, CreatedAt: n.CreatedAt, DocJSON: string(n.DocJSON)})
	}
	return out, nil
}

// ReadReference makes the model of a reference file, with its notes.
func ReadReference(path string, opts Options) (Document, error) {
	sheet, err := ReadSheet(path)
	if err != nil {
		return Document{}, err
	}
	list, err := ReadNotes(path)
	if err != nil {
		return Document{}, err
	}
	return Build(sheet, list, opts)
}
