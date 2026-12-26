package exporter

import "io/fs"

// SetPrinter gives a test its own PDF printer. A nil printer is a build with no PDF.
func SetPrinter(s *Service, fonts fs.FS, print Printer) {
	s.fonts, s.print, s.pdf = fonts, print, print != nil
}
