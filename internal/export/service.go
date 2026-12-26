package exporter

import (
	"bytes"
	"io"
	"path/filepath"
	"slices"
	"sync"

	"essayapp/internal/apperr"
	"essayapp/internal/export/docx"
	"essayapp/internal/export/html"
	"essayapp/internal/export/model"
	"essayapp/internal/library"
)

// pdfAvailable is false until the PDF writer exists. Phase 3b sets it from the build tags.
const pdfAvailable = false

// writers holds one writer for each export format.
var writers = map[string]func(io.Writer, model.Document) error{
	"docx": docx.Write,
	"html": html.Write,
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

// SheetReader reads one sheet. library.Sheets is one.
type SheetReader interface {
	Get(id int64) (library.Sheet, error)
}

// Service is the bound export service.
type Service struct {
	sheets SheetReader
	dialog SaveDialog
	ready  chan struct{}
	pdf    bool

	mu     sync.Mutex
	folder string // the folder of the last export, for this run only
}

// NewService makes a service with no dialog. Export waits for Attach.
func NewService(sheets SheetReader) *Service {
	return &Service{sheets: sheets, pdf: pdfAvailable, ready: make(chan struct{})}
}

// Attach gives the save dialog to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, dialog SaveDialog) {
	s.dialog = dialog
	close(s.ready)
}

// Defaults gives the paper size and tells if the app can make a PDF.
func (s *Service) Defaults() Defaults {
	return Defaults{Paper: "a4", PDFAvailable: s.pdf}
}

// ProposeName gives the file name that the save dialog shows.
func (s *Service) ProposeName(sheetID int64, format, fallbackName string) (string, error) {
	if writers[format] == nil {
		return "", apperr.New(apperr.InvalidInput, "format")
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
	if writers[r.Format] == nil {
		return Result{}, apperr.New(apperr.InvalidInput, "format")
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

	document, err := model.Build(sheet, nil, model.Options{Outline: r.IncludeOutline, Notes: r.IncludeNotes})
	if err != nil {
		return Result{}, apperr.New(apperr.InvalidInput, err.Error())
	}
	data, err := Render(document, r.Format)
	if err != nil {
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
