package importer_test

import (
	"bytes"
	"testing"
	"time"

	"essayapp/internal/export/docx"
	"essayapp/internal/export/md"
	"essayapp/internal/export/model"
	"essayapp/internal/importer"
	docxin "essayapp/internal/importer/docx"
	mdin "essayapp/internal/importer/md"
)

// The budget of research R17 for the import of an essay of 20,000 words (SC-004).
const readBudget = 2 * time.Second

func BenchmarkRead(b *testing.B) {
	for _, input := range []string{"long-en", "long-ar"} {
		d, err := model.ReadReference("../../testdata/export/input/"+input+".json", model.Options{})
		if err != nil {
			b.Fatal(err)
		}
		var asDocx, asMD bytes.Buffer
		if err := docx.Write(&asDocx, d); err != nil {
			b.Fatal(err)
		}
		if err := md.Write(&asMD, d); err != nil {
			b.Fatal(err)
		}
		language := func(text string) string { return importer.Language(text, "en") }
		reads := map[string]func() error{
			"docx": func() error {
				_, err := docxin.Read(asDocx.Bytes(), input+".docx", language)
				return err
			},
			"md": func() error {
				mdin.Read(asMD.String(), input+".md")
				return nil
			},
		}
		for _, format := range []string{"md", "docx"} {
			b.Run(input+"/"+format, func(b *testing.B) {
				for i := 0; i < b.N; i++ {
					if err := reads[format](); err != nil {
						b.Fatal(err)
					}
				}
				if each := b.Elapsed() / time.Duration(b.N); each > readBudget {
					b.Errorf("%v for each read, budget %v", each, readBudget)
				}
			})
		}
	}
}
