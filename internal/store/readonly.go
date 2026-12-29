package store

import (
	"database/sql"
	"errors"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"

	"essayapp/internal/apperr"
)

// OpenReadOnly opens the present library at path for reads only. It applies no migration,
// and it does not change the library (009 research R5).
func OpenReadOnly(path string) (*sql.DB, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return nil, apperr.From(err)
	}
	query := url.Values{"mode": {"ro"}, "_pragma": {"busy_timeout(2000)"}}
	// With no WAL file, library.db holds all data. SQLite would make the WAL files to read
	// it, and immutable stops that. With a WAL file, immutable would skip its data.
	if _, err := os.Stat(path + "-wal"); errors.Is(err, fs.ErrNotExist) {
		query.Set("immutable", "1")
	}
	db, err := sql.Open("sqlite", uriOf(path, query))
	if err != nil {
		return nil, apperr.From(err)
	}
	db.SetMaxOpenConns(1)
	if err := db.Ping(); err != nil {
		db.Close()
		return nil, apperr.From(err)
	}
	return db, nil
}
