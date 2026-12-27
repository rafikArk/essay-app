package app

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"

	"essayapp/internal/importer/md"
	"essayapp/internal/library"
)

// welcomeEssay is the English essay about the writing guide.
//
//go:embed welcome.md
var welcomeEssay string

// SeedWelcome adds the welcome essay to a library that this run made, and makes it the open essay.
// It does nothing for an existing library, so a deleted essay does not come back.
// Call it before the services use the library.
func SeedWelcome(l *Library) error {
	if !l.Store.Created {
		return nil
	}
	essay := md.Read(welcomeEssay, "welcome.md")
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
