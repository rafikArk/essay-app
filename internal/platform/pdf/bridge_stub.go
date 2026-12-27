//go:build !linux || !webkit2_41

// Package pdf prints an HTML page to a PDF file. Only a Linux build with WebKitGTK can
// do that (D86).
package pdf

import "essayapp/internal/apperr"

// Available tells that this build cannot make a PDF.
const Available = false

// Print gives an export_pdf error.
func Print(html, path, paper string) error {
	return apperr.New(apperr.ExportPDF, "this build cannot make a PDF")
}

// DefaultPaper gives "a4".
func DefaultPaper() string { return "a4" }

// Run runs f. There is no main loop to run.
func Run(f func() error) error { return f() }
