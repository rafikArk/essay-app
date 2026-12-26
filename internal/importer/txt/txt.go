// Package txt reads a plain text file into an essay (004 research R10).
package txt

import (
	"path/filepath"
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/importer/build"
)

// Read builds an essay from decoded text. The title is the name of the file.
// A blank line starts a new paragraph, and a single line break is a hard break.
// No symbol becomes a format (FR-028).
func Read(text, path string) build.Essay {
	var blocks, inline []*doc.Node
	flush := func() {
		if len(inline) > 0 {
			blocks = append(blocks, build.Paragraph(inline...))
			inline = nil
		}
	}
	for _, line := range strings.Split(text, "\n") {
		if strings.TrimSpace(line) == "" {
			flush()
			continue
		}
		if len(inline) > 0 {
			inline = append(inline, build.HardBreak())
		}
		inline = append(inline, build.Text(line))
	}
	flush()
	name := filepath.Base(path)
	name = strings.ToValidUTF8(strings.TrimSuffix(name, filepath.Ext(name)), "")
	return build.Essay{Title: doc.StripBidi(name), Doc: build.Doc(blocks...)}
}
