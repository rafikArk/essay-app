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

// fileURI gives the data source of the library at the absolute path.
func fileURI(path string) string {
	// The driver runs busy_timeout first, and the other pragmas in name order. locking_mode
	// must run before journal_mode, or SQLite makes library.db-shm (009 research R12).
	// The prefix "main." puts journal_mode after locking_mode.
	return uriOf(path, url.Values{
		"_pragma": {"locking_mode(EXCLUSIVE)", "busy_timeout(5000)", "main.journal_mode(WAL)", "synchronous(FULL)", "foreign_keys(ON)"},
		"_txlock": {"immediate"},
	})
}

// uriOf gives the file URI of the absolute path with the query.
// A Windows path such as C:\a needs the form file:///C:/a. SQLite reads "C:" after "//" as a host.
func uriOf(path string, query url.Values) string {
	path = filepath.ToSlash(path)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	uri := url.URL{Scheme: "file", Path: path, RawQuery: query.Encode()}
	return uri.String()
}

// Close closes the library.
func (s *Store) Close() error { return apperr.From(s.DB.Close()) }
