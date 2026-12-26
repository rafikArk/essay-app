package exporter

import (
	"bytes"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"sync"

	"essayapp/internal/apperr"
	"essayapp/internal/export/docx"
	"essayapp/internal/export/html"
	"essayapp/internal/export/md"
	"essayapp/internal/export/model"
	"essayapp/internal/export/pdf"
	"essayapp/internal/export/txt"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	printer "essayapp/internal/platform/pdf"
)

// writers holds one writer for each export format. PDF is not here, because it needs
// the print of the platform.
var writers = map[string]func(io.Writer, model.Document) error{
	"docx": docx.Write,
	"html": html.Write,
	"md":   md.Write,
	"txt":  txt.Write,
}

// Request is one export (data-model.md "Export request").
type Request struct {
	SheetID        int64  `json:"sheetId"`
	Format         string `json:"format"`
	IncludeOutline bool   `json:"includeOutline"`
	IncludeNotes   bool   `json:"includeNotes"`
	Paper          string `json:"paper"`
	// FallbackName is the interface word for "Untitled".
	FallbackName string `json:"fallbackName"`
}

// Result is the outcome of an export. Path is empty when the writer cancels.
type Result struct {
	Path     string `json:"path"`
	Canceled bool   `json:"canceled"`
}

// Defaults are the first values of the export dialog.
type Defaults struct {
	Paper        string `json:"paper"`
	PDFAvailable bool   `json:"pdfAvailable"`
}

// SaveOptions is what the save dialog shows.
type SaveOptions struct {
	Folder, Name, Format string
}

// SaveDialog asks for the target file. An empty path means that the writer closed the dialog.
type SaveDialog func(SaveOptions) (string, error)

// Printer writes an HTML page as a PDF file. The platform bridge is one.
type Printer func(html, path, paper string) error

// SheetReader reads one sheet. library.Sheets is one.
type SheetReader interface {
	Get(id int64) (library.Sheet, error)
}

// NoteReader reads the notes of a sheet with no write. notes.Read is one.
type NoteReader func(sheetID int64) ([]notes.Note, error)

// Service is the bound export service.
type Service struct {
	sheets SheetReader
	notes  NoteReader
	dialog SaveDialog
	ready  chan struct{}
	pdf    bool
	print  Printer
	paper  func() string
	fonts  fs.FS

	mu     sync.Mutex
	folder string // the folder of the last export, for this run only
}

// NewService makes a service with no dialog. Export waits for Attach.
func NewService(sheets SheetReader, readNotes NoteReader) *Service {
	return &Service{sheets: sheets, notes: readNotes, ready: make(chan struct{}),
		pdf: printer.Available, print: printer.Print, paper: printer.DefaultPaper}
}

// SetFonts gives the service the font files of the app, for PDF. Call it before Attach.
func SetFonts(s *Service, fonts fs.FS) { s.fonts = fonts }

// Attach gives the save dialog to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, dialog SaveDialog) {
	s.dialog = dialog
	close(s.ready)
}

// Defaults gives the paper size and tells if the app can make a PDF.
func (s *Service) Defaults() Defaults {
	return Defaults{Paper: s.paper(), PDFAvailable: s.pdf}
}

// ProposeName gives the file name that the save dialog shows.
func (s *Service) ProposeName(sheetID int64, format, fallbackName string) (string, error) {
	if err := s.check(format); err != nil {
		return "", err
	}
	sheet, err := s.sheets.Get(sheetID)
	if err != nil {
		return "", err
	}
	return ProposeName(sheet.Title, fallbackName, format), nil
}

// Export writes the sheet to the file that the writer chooses. It does not change the sheet.
func (s *Service) Export(r Request) (Result, error) {
	<-s.ready
	if err := s.check(r.Format); err != nil {
		return Result{}, err
	}
	if !slices.Contains([]string{"", "a4", "letter"}, r.Paper) {
		return Result{}, apperr.New(apperr.InvalidInput, "paper")
	}
	sheet, err := s.sheets.Get(r.SheetID)
	if err != nil {
		return Result{}, err
	}

	s.mu.Lock()
	folder := s.folder
	s.mu.Unlock()
	path, err := s.dialog(SaveOptions{
		Folder: folder, Format: r.Format,
		Name: ProposeName(sheet.Title, r.FallbackName, r.Format),
	})
	if err != nil {
		return Result{}, apperr.New(apperr.ExportWrite, err.Error())
	}
	if path == "" {
		return Result{Canceled: true}, nil
	}

	var list []notes.Note
	if r.IncludeNotes {
		if list, err = s.notes(r.SheetID); err != nil {
			return Result{}, err
		}
	}
	document, err := model.Build(sheet, list, model.Options{Outline: r.IncludeOutline, Notes: r.IncludeNotes})
	if err != nil {
		return Result{}, apperr.New(apperr.InvalidInput, err.Error())
	}
	var data []byte
	if r.Format == "pdf" {
		paper := r.Paper
		if paper == "" {
			paper = s.paper()
		}
		if data, err = PDF(document, paper, s.fonts, filepath.Dir(path), s.print); err != nil {
			return Result{}, err
		}
	} else if data, err = Render(document, r.Format); err != nil {
		return Result{}, apperr.New(apperr.ExportWrite, err.Error())
	}
	if err := WriteFile(path, func(w io.Writer) error {
		_, err := w.Write(data)
		return err
	}); err != nil {
		return Result{}, err
	}

	s.mu.Lock()
	s.folder = filepath.Dir(path)
	s.mu.Unlock()
	return Result{Path: path}, nil
}

// check tells if the service can make the format.
func (s *Service) check(format string) error {
	switch {
	case format == "pdf" && !s.pdf:
		return apperr.New(apperr.ExportPDF, "this build cannot make a PDF")
	case format != "pdf" && writers[format] == nil:
		return apperr.New(apperr.InvalidInput, "format")
	}
	return nil
}

// PDF gives the bytes of the document as a PDF file with page numbers. print writes to
// a temporary file in folder, which PDF removes.
func PDF(d model.Document, paper string, fonts fs.FS, folder string, print Printer) ([]byte, error) {
	page, err := pdf.PrintHTML(d, paper, fonts)
	if err != nil {
		return nil, apperr.New(apperr.ExportPDF, err.Error())
	}
	temp, err := os.CreateTemp(folder, ".essayapp-print-*.pdf")
	if err != nil {
		return nil, apperr.New(apperr.ExportWrite, err.Error())
	}
	defer os.Remove(temp.Name())
	if err := temp.Close(); err != nil {
		return nil, apperr.New(apperr.ExportWrite, err.Error())
	}
	if err := print(page, temp.Name(), paper); err != nil {
		var app *apperr.Error
		if errors.As(err, &app) {
			return nil, app
		}
		return nil, apperr.New(apperr.ExportPDF, err.Error())
	}
	printed, err := os.ReadFile(temp.Name())
	if err != nil {
		return nil, apperr.New(apperr.ExportPDF, err.Error())
	}
	data, err := pdf.StampPageNumbers(printed, d.Lang)
	if err != nil {
		return nil, apperr.New(apperr.ExportPDF, err.Error())
	}
	return data, nil
}

// Render gives the bytes of the document in a format.
func Render(d model.Document, format string) ([]byte, error) {
	write := writers[format]
	if write == nil {
		return nil, apperr.New(apperr.InvalidInput, "format")
	}
	var out bytes.Buffer
	if err := write(&out, d); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}
