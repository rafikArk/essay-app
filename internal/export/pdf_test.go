package exporter_test

import (
	"bytes"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	exporter "essayapp/internal/export"
)

// onePage is a PDF of one empty page.
func onePage() []byte {
	var out bytes.Buffer
	out.WriteString("%PDF-1.4\n")
	var offsets []int
	for i, body := range []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>",
	} {
		offsets = append(offsets, out.Len())
		fmt.Fprintf(&out, "%d 0 obj\n%s\nendobj\n", i+1, body)
	}
	start := out.Len()
	out.WriteString("xref\n0 4\n0000000000 65535 f \n")
	for _, at := range offsets {
		fmt.Fprintf(&out, "%010d 00000 n \n", at)
	}
	fmt.Fprintf(&out, "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", start)
	return out.Bytes()
}

var appFonts = os.DirFS("../../frontend/src/assets/fonts")

func pdfRequest(id int64, paper string) exporter.Request {
	r := request(id)
	r.Format, r.Paper = "pdf", paper
	return r
}

func TestExportPDF(t *testing.T) {
	s, _, sheet, d := setup(t, "ref-ar")
	var page, size, target string
	exporter.SetPrinter(s, appFonts, func(html, path, paper string) error {
		page, size, target = html, paper, path
		return os.WriteFile(path, onePage(), 0o600)
	})
	name, err := s.ProposeName(sheet.ID, "pdf", "Untitled")
	if err != nil || name != sheet.Title+".pdf" {
		t.Fatalf("ProposeName = %q, %v", name, err)
	}
	got, err := s.Export(pdfRequest(sheet.ID, "letter"))
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(got.Path)
	if err != nil {
		t.Fatal(err)
	}
	// The file is the print with the page numbers.
	if !bytes.HasPrefix(data, onePage()) || !bytes.Contains(data, []byte("/Prev ")) {
		t.Errorf("no page number in %q", data[:20])
	}
	if size != "letter" || !strings.Contains(page, "@font-face") || filepath.Dir(target) != d.folder {
		t.Errorf("print: paper %q, path %q", size, target)
	}
	if names := files(t, d.folder); !slices.Equal(names, []string{name}) {
		t.Errorf("files = %v", names)
	}
	// With no paper in the request, the locale gives it.
	if _, err := s.Export(pdfRequest(sheet.ID, "")); err != nil || size != s.Defaults().Paper {
		t.Errorf("paper = %q, %v", size, err)
	}
}

func TestExportPDFFails(t *testing.T) {
	for name, print := range map[string]exporter.Printer{
		"the printer": func(_, path, _ string) error {
			os.WriteFile(path, []byte("part"), 0o600)
			return apperr.New(apperr.ExportPDF, "failed")
		},
		"other error": func(_, _, _ string) error { return errors.New("failed") },
		"the numbers": func(_, path, _ string) error { return os.WriteFile(path, []byte("%PDF-1.5\n"), 0o600) },
	} {
		t.Run(name, func(t *testing.T) {
			s, _, sheet, d := setup(t, "ref-en")
			exporter.SetPrinter(s, appFonts, print)
			earlier := filepath.Join(d.folder, sheet.Title+".pdf")
			if err := os.WriteFile(earlier, []byte("earlier"), 0o600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.Export(pdfRequest(sheet.ID, "a4")); code(err) != apperr.ExportPDF {
				t.Errorf("error = %v", err)
			}
			if data, _ := os.ReadFile(earlier); string(data) != "earlier" {
				t.Errorf("the earlier file = %q", data)
			}
			if names := files(t, d.folder); len(names) != 1 {
				t.Errorf("files = %v", names)
			}
		})
	}
}

func TestExportNoPDF(t *testing.T) {
	s, _, sheet, d := setup(t, "ref-en")
	exporter.SetPrinter(s, appFonts, nil)
	if _, err := s.Export(pdfRequest(sheet.ID, "a4")); code(err) != apperr.ExportPDF || len(d.asked) != 0 {
		t.Errorf("error = %v, dialog %d", err, len(d.asked))
	}
	if _, err := s.ProposeName(sheet.ID, "pdf", "Untitled"); code(err) != apperr.ExportPDF {
		t.Errorf("ProposeName: %v", err)
	}
}
