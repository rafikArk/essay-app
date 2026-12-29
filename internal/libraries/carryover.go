package libraries

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

// CarryOver takes the language and the theme of the default library into a fresh record
// (009 research R5). It changes no library.
//
// An error must not stop the start. When the library cannot be read, the record stays
// fresh: the run uses "system", and the next start tries again. When the record cannot be
// written, the run uses the read values.
func CarryOver(rec *Record, defaultDB string) error {
	if !rec.Fresh() {
		return nil
	}
	rows, err := defaultValues(defaultDB)
	if err != nil {
		return apperr.From(err)
	}
	language := encode(valueOf(rows, "ui.language", "en", "ar"))
	theme := encode(valueOf(rows, "ui.theme", "light", "dark"))
	change := func(data fields) {
		// Another window can write the record after the read above.
		if data["language"] == nil && data["theme"] == nil {
			data["language"], data["theme"] = language, theme
		}
	}
	if err := rec.update(change); err != nil {
		rec.keep(change)
		return err
	}
	return nil
}

// defaultValues gives the settings rows of the language and the theme. Each value is JSON.
// With no library file, there are no rows.
func defaultValues(path string) (fields, error) {
	info, err := os.Stat(path)
	if errors.Is(err, fs.ErrNotExist) || (err == nil && !info.Mode().IsRegular()) {
		return fields{}, nil
	}
	if err != nil {
		return nil, err
	}
	db, err := store.OpenReadOnly(path)
	if err != nil {
		return nil, err
	}
	defer db.Close()
	rows, err := db.Query(`SELECT key, value FROM settings WHERE key IN ('ui.language', 'ui.theme')`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := fields{}
	for rows.Next() {
		var key, value string
		if err := rows.Scan(&key, &value); err != nil {
			return nil, err
		}
		if json.Valid([]byte(value)) {
			out[key] = json.RawMessage(value)
		}
	}
	return out, rows.Err()
}
