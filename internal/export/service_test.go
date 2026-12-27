package exporter_test

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"essayapp/internal/app"
	"essayapp/internal/apperr"
	exporter "essayapp/internal/export"
	"essayapp/internal/export/model"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

// dialog is the save dialog of a test. An empty name in folder means a cancel.
type dialog struct {
	folder string
	cancel bool
	asked  []exporter.SaveOptions
}

func (d *dialog) save(o exporter.SaveOptions) (string, error) {
	d.asked = append(d.asked, o)
	if d.cancel {
		return "", nil
	}
	return filepath.Join(d.folder, o.Name), nil
}

// setup gives a service over a scratch library that holds one reference sheet.
func setup(t *testing.T, input string) (*exporter.Service, *library.Sheets, library.Sheet, *dialog) {
	t.Helper()
	lib, err := app.OpenLibrary(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { lib.Close() })
	sheets := library.NewSheets()
	library.AttachSheets(sheets, lib.Store)

	path := "../../testdata/export/input/" + input + ".json"
	in, err := model.ReadSheet(path)
	if err != nil {
		t.Fatal(err)
	}
	sheet, err := sheets.Create(nil, in.Lang)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := sheets.UpdateMeta(sheet.ID, library.MetaPatch{Title: &in.Title, Topic: &in.Topic}); err != nil {
		t.Fatal(err)
	}
	if _, err := sheets.SaveContent(library.SaveRequest{
		ID: sheet.ID, BaseRevision: sheet.Revision, DocJSON: in.DocJSON,
	}); err != nil {
		t.Fatal(err)
	}
	if sheet, err = sheets.Get(sheet.ID); err != nil {
		t.Fatal(err)
	}
	d := &dialog{folder: t.TempDir()}
	notebook := notes.New()
	notes.Attach(notebook, lib.Store)
	list, err := model.ReadNotes(path)
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range list {
		note, err := notebook.Create(sheet.ID, n.Target)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := notebook.Save(notes.NoteSave{ID: note.ID, BaseRevision: note.Revision, DocJSON: n.DocJSON}); err != nil {
			t.Fatal(err)
		}
	}
	s := exporter.NewService(sheets, func(id int64) ([]notes.Note, error) { return notes.Read(notebook, id) })
	exporter.Attach(s, d.save)
	return s, sheets, sheet, d
}

func request(id int64) exporter.Request {
	return exporter.Request{SheetID: id, Format: "docx", Paper: "a4", FallbackName: "Untitled"}
}

func code(err error) apperr.Code {
	var e *apperr.Error
	if errors.As(err, &e) {
		return e.Code
	}
	return ""
}

func files(t *testing.T, dir string) []string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, e := range entries {
		names = append(names, e.Name())
	}
	return names
}

func TestExport(t *testing.T) {
	for _, input := range []string{"ref-en", "ref-ar"} {
		t.Run(input, func(t *testing.T) {
			s, sheets, sheet, d := setup(t, input)
			name, err := s.ProposeName(sheet.ID, "docx", "Untitled")
			if err != nil || name != sheet.Title+".docx" {
				t.Fatalf("ProposeName = %q, %v", name, err)
			}
			got, err := s.Export(request(sheet.ID))
			if err != nil {
				t.Fatal(err)
			}
			if want := filepath.Join(d.folder, name); got.Path != want || got.Canceled {
				t.Fatalf("result = %+v", got)
			}
			data, err := os.ReadFile(got.Path)
			if err != nil {
				t.Fatal(err)
			}
			doc, err := model.Build(sheet, nil, model.Options{})
			if err != nil {
				t.Fatal(err)
			}
			want, err := exporter.Render(doc, "docx")
			if err != nil || string(want) != string(data) {
				t.Errorf("the file is not the DOCX of the sheet: %v", err)
			}
			if asked := d.asked[0]; asked.Name != name || asked.Format != "docx" || asked.Folder != "" {
				t.Errorf("dialog = %+v", asked)
			}
			// The next export starts in the folder of this one.
			if _, err := s.Export(request(sheet.ID)); err != nil {
				t.Fatal(err)
			}
			if d.asked[1].Folder != d.folder {
				t.Errorf("folder = %q", d.asked[1].Folder)
			}
			// FR-005: an export does not change the essay.
			after, err := sheets.Get(sheet.ID)
			if err != nil {
				t.Fatal(err)
			}
			if after.Revision != sheet.Revision || after.UpdatedAt != sheet.UpdatedAt {
				t.Errorf("the essay changed: %+v", after.SheetSummary)
			}
		})
	}
}

func TestCancel(t *testing.T) {
	s, _, sheet, d := setup(t, "ref-en")
	d.cancel = true
	got, err := s.Export(request(sheet.ID))
	if err != nil || !got.Canceled || got.Path != "" {
		t.Errorf("result = %+v, %v", got, err)
	}
	if names := files(t, d.folder); names != nil {
		t.Errorf("files = %v", names)
	}
}

func TestBadRequest(t *testing.T) {
	s, _, sheet, d := setup(t, "ref-en")
	for name, c := range map[string]struct {
		change func(*exporter.Request)
		want   apperr.Code
	}{
		"no sheet":   {func(r *exporter.Request) { r.SheetID += 100 }, apperr.NotFound},
		"bad format": {func(r *exporter.Request) { r.Format = "rtf" }, apperr.InvalidInput},
		"bad paper":  {func(r *exporter.Request) { r.Paper = "a5" }, apperr.InvalidInput},
	} {
		r := request(sheet.ID)
		c.change(&r)
		if _, err := s.Export(r); code(err) != c.want {
			t.Errorf("%s: %v", name, err)
		}
	}
	if len(d.asked) != 0 {
		t.Errorf("the dialog opened %d times", len(d.asked))
	}
	if _, err := s.ProposeName(sheet.ID, "rtf", "Untitled"); code(err) != apperr.InvalidInput {
		t.Errorf("ProposeName: %v", err)
	}
}

func TestReadOnlyFolder(t *testing.T) {
	if runtime.GOOS == "windows" || os.Geteuid() == 0 {
		t.Skip("the folder mode does not stop a write")
	}
	s, _, sheet, d := setup(t, "ref-en")
	if err := os.Chmod(d.folder, 0o500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Chmod(d.folder, 0o700) })
	_, err := s.Export(request(sheet.ID))
	if code(err) != apperr.ExportWrite || !strings.Contains(err.Error(), "permission") {
		t.Errorf("error = %v", err)
	}
	if names := files(t, d.folder); names != nil {
		t.Errorf("files = %v", names)
	}
}

// export gives the text of the file that the service writes.
func export(t *testing.T, s *exporter.Service, r exporter.Request) string {
	t.Helper()
	got, err := s.Export(r)
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(got.Path)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestSections(t *testing.T) {
	for _, format := range []string{"md", "txt", "html"} {
		s, _, sheet, _ := setup(t, "notes-outline-en")
		r := request(sheet.ID)
		r.Format = format
		r.IncludeOutline, r.IncludeNotes = true, true
		got := export(t, s, r)
		for _, want := range []string{"Topic and outline", "How a writer keeps attention", "Notes", "Say what focus means"} {
			if !strings.Contains(got, want) {
				t.Errorf("%s: no %q", format, want)
			}
		}
	}
}

// FR-019 and FR-022: with the default options, a sheet with all the method data gives
// only the title and the text.
func TestDefaultOptions(t *testing.T) {
	s, _, sheet, _ := setup(t, "notes-outline-en")
	r := request(sheet.ID)
	r.Format = "txt"
	want := "Attention and Practice\n\nPractice builds focus. The word “\u2067قلم\u2069” means pen.\n\n" +
		"Short sessions work better than long ones.\n"
	if got := export(t, s, r); got != want {
		t.Errorf("got %q", got)
	}
}

func TestTrashedSheet(t *testing.T) {
	s, sheets, sheet, _ := setup(t, "notes-outline-en")
	if _, err := sheets.Trash(sheet.ID); err != nil {
		t.Fatal(err)
	}
	r := request(sheet.ID)
	r.Format, r.IncludeNotes = "md", true
	if got := export(t, s, r); !strings.Contains(got, "Say what focus means") {
		t.Errorf("got %q", got)
	}
	after, err := sheets.Get(sheet.ID)
	if err != nil {
		t.Fatal(err)
	}
	if !after.Trashed || after.Revision != sheet.Revision {
		t.Errorf("the essay changed: %+v", after.SheetSummary)
	}
}
