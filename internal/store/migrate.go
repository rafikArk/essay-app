package store

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
	"strconv"
	"strings"
)

//go:embed migrations/*.sql
var migrations embed.FS

// migrate applies each migration with a number higher than user_version.
// The file name starts with the number: 0001_init.sql.
// It also applies 0003 to a library that reached version 4 without it.
func (s *Store) migrate(ctx context.Context) error {
	var current int
	if err := s.DB.QueryRowContext(ctx, "PRAGMA user_version").Scan(&current); err != nil {
		return err
	}
	s.Created = current == 0
	// ReadDir returns the files in name order.
	files, err := migrations.ReadDir("migrations")
	if err != nil {
		return err
	}
	// A development build of 003 alone set version 4, and it had no 0003_guide.sql.
	var guides int
	if err := s.DB.QueryRowContext(ctx,
		"SELECT count(*) FROM sqlite_schema WHERE type = 'table' AND name = 'guides'").Scan(&guides); err != nil {
		return err
	}
	skippedGuide := current == 4 && guides == 0
	latest := 0
	for _, f := range files {
		number, _, _ := strings.Cut(f.Name(), "_")
		if latest, err = strconv.Atoi(number); err != nil {
			return fmt.Errorf("migration %s: %w", f.Name(), err)
		}
		if latest <= current && !(latest == 3 && skippedGuide) {
			continue
		}
		script, err := migrations.ReadFile("migrations/" + f.Name())
		if err != nil {
			return err
		}
		err = s.Tx(ctx, func(tx *sql.Tx) error {
			if _, err := tx.ExecContext(ctx, string(script)); err != nil {
				return err
			}
			_, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", max(latest, current)))
			return err
		})
		if err != nil {
			return fmt.Errorf("migration %s: %w", f.Name(), err)
		}
	}
	if current > latest {
		return fmt.Errorf("the library has schema version %d, and this app knows version %d", current, latest)
	}
	return nil
}
