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
func (s *Store) migrate(ctx context.Context) error {
	var current int
	if err := s.DB.QueryRowContext(ctx, "PRAGMA user_version").Scan(&current); err != nil {
		return err
	}
	// ReadDir returns the files in name order.
	files, err := migrations.ReadDir("migrations")
	if err != nil {
		return err
	}
	latest := 0
	for _, f := range files {
		number, _, _ := strings.Cut(f.Name(), "_")
		if latest, err = strconv.Atoi(number); err != nil {
			return fmt.Errorf("migration %s: %w", f.Name(), err)
		}
		if latest <= current {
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
			_, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", latest))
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
