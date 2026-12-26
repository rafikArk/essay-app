// Command exportref runs an export of a reference sheet with no user interface.
//
//	go run ./tools/exportref -in testdata/export/input/ref-en.json -format dump -out ref-en.dump
//
// -load stores the sheet in the library under XDG_DATA_HOME. Set it to a scratch folder.
package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"strings"

	"essayapp/internal/app"
	"essayapp/internal/doc"
	exporter "essayapp/internal/export"
	"essayapp/internal/export/docx"
	"essayapp/internal/export/html"
	"essayapp/internal/export/model"
	"essayapp/internal/library"
)

func main() {
	if err := run(os.Args[1:], os.Getenv); err != nil {
		log.Fatal(err)
	}
}

func run(args []string, getenv func(string) string) error {
	flags := flag.NewFlagSet("exportref", flag.ContinueOnError)
	in := flags.String("in", "", "the reference sheet (JSON)")
	// The writers of the later phases add their formats here.
	format := flags.String("format", "dump", "the output format: dump, docx, or html")
	out := flags.String("out", "", "the output file; standard output when empty")
	load := flags.Bool("load", false, "store the sheet in the library of XDG_DATA_HOME")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if *in == "" {
		return errors.New("-in is necessary")
	}
	sheet, err := model.ReadSheet(*in)
	if err != nil {
		return err
	}
	if *load {
		return store(sheet, getenv)
	}
	write, ok := writers[*format]
	if !ok {
		return fmt.Errorf("unknown format %q", *format)
	}
	d, err := model.Build(sheet, nil, model.Options{})
	if err != nil {
		return err
	}
	if *out == "" {
		return write(os.Stdout, d)
	}
	return exporter.WriteFile(*out, func(w io.Writer) error { return write(w, d) })
}

var writers = map[string]func(io.Writer, model.Document) error{
	"docx": docx.Write,
	"html": html.Write,
	"dump": func(w io.Writer, d model.Document) error {
		_, err := io.WriteString(w, model.Dump(d))
		return err
	},
}

// store adds the sheet to the library through the methods that the app uses.
func store(sheet library.Sheet, getenv func(string) string) error {
	// Not app.DataDir: with no XDG_DATA_HOME, and on Windows, it gives the real library.
	base := getenv("XDG_DATA_HOME")
	if !filepath.IsAbs(base) {
		return errors.New("-load needs XDG_DATA_HOME. Set it to a scratch folder")
	}
	dataDir := filepath.Join(base, "essayapp")
	// The app makes this folder at its start.
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return err
	}
	lib, err := app.OpenLibrary(dataDir)
	if err != nil {
		return err
	}
	defer lib.Close()
	sheets := library.NewSheets()
	library.AttachSheets(sheets, lib.Store)

	created, err := sheets.Create(nil, sheet.Lang)
	if err != nil {
		return err
	}
	meta := library.MetaPatch{Title: &sheet.Title, Topic: &sheet.Topic}
	if _, err := sheets.UpdateMeta(created.ID, meta); err != nil {
		return err
	}
	plain, err := doc.PlainText(sheet.DocJSON)
	if err != nil {
		return err
	}
	_, err = sheets.SaveContent(library.SaveRequest{
		ID: created.ID, BaseRevision: created.Revision, DocJSON: sheet.DocJSON,
		WordCount: len(strings.Fields(plain)), CharCount: len([]rune(plain)),
	})
	return err
}
