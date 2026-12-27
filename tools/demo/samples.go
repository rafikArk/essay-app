package main

import (
	"errors"
	"os"
	"path/filepath"

	"essayapp/internal/export"
	"essayapp/internal/export/model"
	"essayapp/internal/store"
)

// The key of the essay that gives the import samples.
const sampleKey = "sample"

var sampleFormats = []string{"md", "txt", "docx"}

// writeSamples writes the import samples of one language to dir (007 research R15).
// The essay goes into a scratch library, so the demo library does not get it.
func writeSamples(dir string, src source) (err error) {
	scratch, err := os.MkdirTemp("", "essayapp-demo-")
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, os.RemoveAll(scratch)) }()
	st, err := store.Open(filepath.Join(scratch, "library.db"))
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, st.Close()) }()

	s := newSeeder(st)
	var essay Essay
	for _, e := range src.Essays {
		if e.Key == sampleKey {
			essay = e
		}
	}
	id, _, err := s.makeEssay(src, essay, nil)
	if err != nil {
		return err
	}
	sheet, err := s.sheets.Get(id)
	if err != nil {
		return err
	}
	document, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	for _, format := range sampleFormats {
		data, err := exporter.Render(document, format)
		if err != nil {
			return err
		}
		if err := os.WriteFile(filepath.Join(dir, sampleKey+"."+format), data, 0o600); err != nil {
			return err
		}
	}
	return nil
}
