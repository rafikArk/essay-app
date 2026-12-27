package exporter_test

import (
	"io"
	"testing"
	"time"

	"essayapp/internal/export/docx"
	"essayapp/internal/export/html"
	"essayapp/internal/export/md"
	"essayapp/internal/export/model"
	"essayapp/internal/export/txt"
)

// The budgets of research R17 for an essay of 20,000 words (SC-004). The PDF time is a
// manual check, because the print needs a window system.
func BenchmarkWrite(b *testing.B) {
	writers := []struct {
		format string
		budget time.Duration
		write  func(io.Writer, model.Document) error
	}{
		{"md", 500 * time.Millisecond, md.Write},
		{"txt", 500 * time.Millisecond, txt.Write},
		{"html", 500 * time.Millisecond, html.Write},
		{"docx", time.Second, docx.Write},
	}
	for _, input := range []string{"long-en", "long-ar"} {
		d, err := model.ReadReference("../../testdata/export/input/"+input+".json", model.Options{})
		if err != nil {
			b.Fatal(err)
		}
		for _, w := range writers {
			b.Run(input+"/"+w.format, func(b *testing.B) {
				for i := 0; i < b.N; i++ {
					if err := w.write(io.Discard, d); err != nil {
						b.Fatal(err)
					}
				}
				if each := b.Elapsed() / time.Duration(b.N); each > w.budget {
					b.Errorf("%v for each write, budget %v", each, w.budget)
				}
			})
		}
	}
}
