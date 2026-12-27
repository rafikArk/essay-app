// Package store opens the SQLite library file and keeps its schema current.
package store

import (
	"context"
	"database/sql"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	"essayapp/internal/apperr"
)

// Store is the open library.
type Store struct {
	DB *sql.DB
	// Created is true when Open found no schema, so this run made the library.
	Created bool
}

// Open opens or creates the library at path and applies the new migrations.
func Open(path string) (*Store, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return nil, apperr.From(err)
	}
	// The library is private to the user.
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, apperr.From(err)
	}
	// A file URI keeps characters such as "?" and "#" as part of the path.
	db, err := sql.Open("sqlite", fileURI(path))
	if err != nil {
		return nil, apperr.From(err)
	}
	// One connection puts all writes in one queue.
	db.SetMaxOpenConns(1)
	s := &Store{DB: db}
	if err := s.migrate(context.Background()); err != nil {
		db.Close()
		return nil, apperr.From(err)
	}
	return s, nil
}

// fileURI gives the data source of the absolute path.
// A Windows path such as C:\a needs the form file:///C:/a. SQLite reads "C:" after "//" as a host.
func fileURI(path string) string {
	path = filepath.ToSlash(path)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	uri := url.URL{Scheme: "file", Path: path, RawQuery: url.Values{
		"_pragma": {"busy_timeout(5000)", "journal_mode(WAL)", "synchronous(FULL)", "foreign_keys(ON)"},
		"_txlock": {"immediate"},
	}.Encode()}
	return uri.String()
}

// Close closes the library.
func (s *Store) Close() error { return apperr.From(s.DB.Close()) }
