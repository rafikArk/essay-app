package search

import (
	"context"
	"database/sql"
	"errors"

	"essayapp/internal/apperr"
	"essayapp/internal/library"
	"essayapp/internal/store"
	"essayapp/internal/textfold"
)

// indexRule is the number of the index rule. Raise it after a change of
// textfold.FoldSearch or of the row kinds. Each sheet then becomes stale.
const indexRule = 1

// Reindex deletes and inserts the rows of one sheet and writes its search_sheets row.
// It does nothing when the sheet is gone.
func Reindex(tx *sql.Tx, sheetID int64) error {
	sheet, err := library.ReadSheet(tx, sheetID)
	var app *apperr.Error
	if errors.As(err, &app) && app.Code == apperr.NotFound {
		return nil
	}
	if err != nil {
		return err
	}
	notes, noted, err := readNotes(tx, sheetID)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM search_rows WHERE sheet_id = ?`, sheetID); err != nil {
		return err
	}
	for _, row := range Extract(sheet, notes) {
		_, err := tx.Exec(`INSERT INTO search_rows (sheet_id, kind, ref, pos, text, fold)
			VALUES (?, ?, ?, ?, ?, ?)`,
			sheetID, row.Kind, row.Ref, row.Pos, row.Text, textfold.FoldSearch(row.Text))
		if err != nil {
			return err
		}
	}
	// A note save does not change the sheet, so indexed_at is the later of the two times.
	_, err = tx.Exec(`INSERT OR REPLACE INTO search_sheets (sheet_id, indexed_at, note_count, rule)
		VALUES (?, ?, ?, ?)`, sheetID, max(sheet.UpdatedAt, noted), len(notes), indexRule)
	return err
}

// readNotes gives the notes of a sheet, oldest first, and the time of the last note change.
func readNotes(tx *sql.Tx, sheetID int64) (out []NoteText, updated int64, err error) {
	rows, err := tx.Query(`SELECT id, plain_text, updated_at FROM notes WHERE sheet_id = ?
		ORDER BY created_at, id`, sheetID)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	for rows.Next() {
		var n NoteText
		var at int64
		if err := rows.Scan(&n.ID, &n.Text, &at); err != nil {
			return nil, 0, err
		}
		out = append(out, n)
		updated = max(updated, at)
	}
	return out, updated, rows.Err()
}

// staleSheets lists the sheets whose rows are old (data-model.md "Stale rule").
// It includes the trashed sheets.
func staleSheets(tx *sql.Tx) ([]int64, error) {
	rows, err := tx.Query(`SELECT s.id FROM sheets s
		LEFT JOIN search_sheets x ON x.sheet_id = s.id
		LEFT JOIN (SELECT sheet_id, count(*) AS number, max(updated_at) AS updated_at
			FROM notes GROUP BY sheet_id) n ON n.sheet_id = s.id
		WHERE x.sheet_id IS NULL
			OR s.updated_at > x.indexed_at
			OR n.updated_at > x.indexed_at
			OR coalesce(n.number, 0) != x.note_count
			OR x.rule < ?`, indexRule)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// reindexStale indexes each stale sheet in its own transaction.
func reindexStale(st *store.Store) error {
	var ids []int64
	err := st.Tx(context.Background(), func(tx *sql.Tx) (err error) {
		ids, err = staleSheets(tx)
		return err
	})
	if err != nil {
		return err
	}
	for _, id := range ids {
		err := st.Tx(context.Background(), func(tx *sql.Tx) error { return Reindex(tx, id) })
		if err != nil {
			return err
		}
	}
	return nil
}
