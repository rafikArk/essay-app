package app

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/importer/md"
	"essayapp/internal/library"
)

// welcomeEssay is the title and the introduction of the English guide essay.
//
//go:embed welcome.md
var welcomeEssay string

// welcomeOutline has one outline item of the guide essay on each line.
//
//go:embed welcome-outline.txt
var welcomeOutline string

// SeedWelcome adds the welcome essay to a library that this run made, and makes it the open essay.
// It does nothing for an existing library, so a deleted essay does not come back.
// Call it before the services use the library.
func SeedWelcome(l *Library) error {
	if !l.Store.Created {
		return nil
	}
	essay := md.Read(welcomeEssay, "welcome.md")
	essay.Doc.Attrs = map[string]any{"outline": outlineItems(welcomeOutline)}
	data, err := json.Marshal(essay.Doc)
	if err != nil {
		return err
	}
	return l.Store.Tx(context.Background(), func(tx *sql.Tx) error {
		id, err := library.CreateImported(tx, nil, "en", essay.Title, string(data))
		if err != nil {
			return err
		}
		// The key of package settings for the last open essay.
		_, err = tx.Exec(`INSERT INTO settings (key, value) VALUES ('ui.lastSheetId', json(?))`, id)
		return err
	})
}

// outlineItems makes one item of the first level from each line.
func outlineItems(text string) (items []map[string]any) {
	for _, line := range strings.Split(strings.TrimSpace(text), "\n") {
		items = append(items, map[string]any{"id": doc.NewID(), "level": 1, "text": strings.TrimSpace(line)})
	}
	return items
}
