package store

import (
	"context"
	"database/sql"

	"essayapp/internal/apperr"
)

// Tx runs fn in one transaction. An error from fn rolls the transaction back.
// The result is nil or an *apperr.Error.
// fn must use tx only: the store has one connection, so a call on DB blocks.
func (s *Store) Tx(ctx context.Context, fn func(tx *sql.Tx) error) error {
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return apperr.From(err)
	}
	// Rollback does nothing after a commit.
	defer tx.Rollback()
	if err := fn(tx); err != nil {
		return apperr.From(err)
	}
	return apperr.From(tx.Commit())
}
