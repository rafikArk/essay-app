// Command exportref runs an export of a reference sheet with no user interface.
//
//	go run ./tools/exportref -in testdata/export/input/ref-en.json -format dump -out ref-en.dump
//
// -load stores the sheet in the library under XDG_DATA_HOME. Set it to a scratch folder.
package main

import (
	"cmp"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"essayapp/internal/app"
	"essayapp/internal/doc"
	exporter "essayapp/internal/export"
	"essayapp/internal/export/docx"
	"essayapp/internal/export/html"
	"essayapp/internal/export/md"
	"essayapp/internal/export/model"
	"essayapp/internal/export/txt"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	printer "essayapp/internal/platform/pdf"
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
	format := flags.String("format", "dump", "the output format: dump, docx, html, md, txt, or pdf (Linux only)")
	out := flags.String("out", "", "the output file; standard output when empty")
	paper := flags.String("paper", "", "PDF: a4 or letter; the paper of the locale when empty")
	fonts := flags.String("fonts", "frontend/src/assets/fonts", "PDF: the folder of the app fonts")
	outline := flags.Bool("outline", false, "add the topic and the outline")
	withNotes := flags.Bool("notes", false, "add the notes")
	load := flags.Bool("load", false, "store the sheet and its notes in the library of XDG_DATA_HOME")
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
	list, err := model.ReadNotes(*in)
	if err != nil {
		return err
	}
	if *load {
		return store(sheet, list, getenv)
	}
	write, ok := writers[*format]
	if !ok && *format != "pdf" {
		return fmt.Errorf("unknown format %q", *format)
	}
	d, err := model.Build(sheet, list, model.Options{Outline: *outline, Notes: *withNotes})
	if err != nil {
		return err
	}
	if *format == "pdf" {
		return writePDF(d, *paper, *fonts, *out)
	}
	if *out == "" {
		return write(os.Stdout, d)
	}
	return exporter.WriteFile(*out, func(w io.Writer) error { return write(w, d) })
}

// writePDF prints with a GTK main loop of its own.
func writePDF(d model.Document, paper, fonts, out string) error {
	if out == "" {
		return errors.New("-format pdf needs -out")
	}
	path, err := filepath.Abs(out)
	if err != nil {
		return err
	}
	var data []byte
	if err := printer.Run(func() error {
		// GTK reads the locale at its start. Before that, the default is always A4.
		if paper == "" {
			paper = printer.DefaultPaper()
		}
		data, err = exporter.PDF(d, paper, os.DirFS(fonts), filepath.Dir(path), printer.Print)
		return err
	}); err != nil {
		return err
	}
	return exporter.WriteFile(path, func(w io.Writer) error {
		_, err := w.Write(data)
		return err
	})
}

var writers = map[string]func(io.Writer, model.Document) error{
	"docx": docx.Write,
	"html": html.Write,
	"md":   md.Write,
	"txt":  txt.Write,
	"dump": func(w io.Writer, d model.Document) error {
		_, err := io.WriteString(w, model.Dump(d))
		return err
	},
}

// store adds the sheet and its notes to the library through the methods that the app uses.
func store(sheet library.Sheet, list []notes.Note, getenv func(string) string) error {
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
	if err != nil {
		return err
	}
	notebook := notes.New()
	notes.Attach(notebook, lib.Store)
	// The database gives the times, so the notes go in from the oldest one.
	slices.SortStableFunc(list, func(a, b notes.Note) int { return cmp.Compare(a.CreatedAt, b.CreatedAt) })
	for _, n := range list {
		note, err := notebook.Create(created.ID, n.Target)
		if err != nil {
			return err
		}
		save := notes.NoteSave{ID: note.ID, BaseRevision: note.Revision, DocJSON: n.DocJSON}
		if _, err := notebook.Save(save); err != nil {
			return err
		}
	}
	return nil
}
