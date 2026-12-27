package importer

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"path/filepath"

	"essayapp/internal/apperr"
	"essayapp/internal/importer/build"
	"essayapp/internal/importer/docx"
	"essayapp/internal/importer/md"
	"essayapp/internal/importer/txt"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

// readers holds one reader of decoded text for each text kind. DOCX is not text, so read handles it.
var readers = map[string]func(text, path string) build.Essay{
	KindMD:  md.Read,
	KindTXT: txt.Read,
}

// FileResult is the result of one file (004 data-model).
type FileResult struct {
	Path    string   `json:"path"`
	Name    string   `json:"name"`
	OK      bool     `json:"ok"`
	SheetID int64    `json:"sheetId"`
	Title   string   `json:"title"`
	Lang    string   `json:"lang"`
	Dropped []string `json:"dropped"`
	Error   string   `json:"error"`
}

// Report is the result of an import.
type Report struct {
	Files      []FileResult `json:"files"` // in the order of the paths
	CreatedIDs []int64      `json:"createdIds"`
}

// OpenDialog asks for the files. No path means that the writer closed the dialog.
type OpenDialog func() ([]string, error)

// Service is the bound import service.
type Service struct {
	ready  chan struct{}
	store  *store.Store
	sheets *library.Sheets
	dialog OpenDialog
}

// NewService makes a service with no store. Its methods wait for Attach.
func NewService() *Service { return &Service{ready: make(chan struct{})} }

// Attach gives the store and the open dialog to the service. Call it one time.
// The sheets service sends the library:changed event.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store, sheets *library.Sheets, dialog OpenDialog) {
	s.store, s.sheets, s.dialog = st, sheets, dialog
	close(s.ready)
}

// Import asks for files and imports them into the group.
func (s *Service) Import(groupID *int64, uiLang string) (Report, error) {
	<-s.ready
	// A bad request must fail before the dialog opens.
	if err := library.CheckImportTarget(s.store, groupID, uiLang); err != nil {
		return Report{}, err
	}
	paths, err := s.dialog()
	if err != nil {
		return Report{}, apperr.From(err)
	}
	return s.ImportPaths(paths, groupID, uiLang)
}

// ImportPaths imports each file in its own transaction. A file that fails changes nothing.
func (s *Service) ImportPaths(paths []string, groupID *int64, uiLang string) (Report, error) {
	<-s.ready
	if err := library.CheckImportTarget(s.store, groupID, uiLang); err != nil {
		return Report{}, err
	}
	report := Report{Files: []FileResult{}, CreatedIDs: []int64{}}
	for _, path := range paths {
		r := s.importFile(path, groupID, uiLang)
		if r.OK {
			report.CreatedIDs = append(report.CreatedIDs, r.SheetID)
		}
		report.Files = append(report.Files, r)
	}
	library.ImportDone(s.sheets, report.CreatedIDs)
	return report, nil
}

func (s *Service) importFile(path string, groupID *int64, uiLang string) FileResult {
	result := FileResult{Path: path, Name: filepath.Base(path), Dropped: []string{}}
	essay, err := read(path, uiLang)
	var id int64
	lang := ""
	if err == nil {
		lang = Language(essay.Text, uiLang)
		id, err = s.create(essay, groupID, lang)
	}
	if err != nil {
		var app *apperr.Error
		errors.As(apperr.From(err), &app)
		result.Error = string(app.Code)
		return result
	}
	result.OK, result.SheetID, result.Title, result.Lang = true, id, essay.Title, lang
	result.Dropped = append(result.Dropped, essay.Dropped...)
	return result
}

func read(path, uiLang string) (build.Essay, error) {
	var none build.Essay
	kind, err := Kind(path)
	if err != nil {
		return none, err
	}
	data, err := ReadFile(path)
	if err != nil {
		return none, err
	}
	// DOCX is a zip file, so it does not go through Decode.
	if kind == KindDOCX {
		return docx.Read(data, path, func(text string) string { return Language(text, uiLang) })
	}
	text, err := Decode(data)
	if err != nil {
		return none, err
	}
	return readers[kind](text, path), nil
}

func (s *Service) create(essay build.Essay, groupID *int64, lang string) (int64, error) {
	data, err := json.Marshal(essay.Doc)
	if err != nil {
		return 0, err
	}
	var id int64
	err = s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		id, err = library.CreateImported(tx, groupID, lang, essay.Title, string(data))
		return err
	})
	var app *apperr.Error
	// The language is correct here, so only the size of the document is invalid.
	if errors.As(err, &app) && app.Code == apperr.InvalidInput {
		err = apperr.New(apperr.TooLarge, "document")
	}
	return id, err
}
