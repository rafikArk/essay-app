package history

import (
	"database/sql"
	"time"

	"essayapp/internal/doc"
	"essayapp/internal/library"
)

// Restore puts the data of a version in its essay (research R12). It first keeps the
// current state as a "before_restore" version. All changes are in one transaction.
func (s *Service) Restore(r RestoreRequest) (RestoreResult, error) {
	var out RestoreResult
	err := s.tx(func(tx *sql.Tx) error {
		v, err := readVersion(tx, r.VersionID)
		if err != nil {
			return err
		}
		if err := checkWrite(tx, v.SheetID, r.BaseRevision); err != nil {
			return err
		}
		if out.Before, err = snapshot(tx, v.SheetID, nil, originBeforeRestore); err != nil {
			return err
		}
		if err := putContent(tx, v); err != nil {
			return err
		}
		if err := putNotes(tx, v.SheetID, v.Notes); err != nil {
			return err
		}
		out.Sheet, err = library.ReadSheet(tx, v.SheetID)
		return err
	})
	if err != nil {
		return RestoreResult{}, err
	}
	library.Restored(s.sheets, out.Sheet.ID)
	return out, nil
}

// putContent writes the sheet columns of a version.
func putContent(tx *sql.Tx, v EssayVersion) error {
	// The sanitizer of a later feature can change an old document.
	clean, err := doc.Sanitize(v.DocJSON)
	if err != nil {
		return err
	}
	plain, err := doc.PlainText(clean)
	if err != nil {
		return err
	}
	excerpt, nameFold := library.Derived(v.Title, v.Topic, plain)
	_, err = tx.Exec(`UPDATE sheets SET title = ?, topic = ?, lang = ?, doc_json = ?, plain_text = ?,
		excerpt = ?, name_fold = ?, word_target = ?, word_count = ?, char_count = ?,
		revision = revision + 1, updated_at = ? WHERE id = ?`,
		v.Title, v.Topic, v.Lang, clean, plain, excerpt, nameFold, v.WordTarget, v.WordCount,
		v.CharCount, time.Now().UnixMilli(), v.SheetID)
	return err
}

// putNotes replaces the notes of a sheet. The new notes get new ids and revision 0.
func putNotes(tx *sql.Tx, sheetID int64, list []VersionNote) error {
	// The ids start after the highest one, so a late save of an old note finds nothing.
	var id int64
	if err := tx.QueryRow(`SELECT coalesce(max(id), 0) FROM notes`).Scan(&id); err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM notes WHERE sheet_id = ?`, sheetID); err != nil {
		return err
	}
	for _, n := range list {
		clean, err := doc.SanitizeNote(n.DocJSON)
		if err != nil {
			return err
		}
		plain, err := doc.PlainText(clean)
		if err != nil {
			return err
		}
		id++
		_, err = tx.Exec(`INSERT INTO notes (id, sheet_id, target_kind, target_ref, doc_json,
			plain_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			id, sheetID, n.TargetKind, n.TargetRef, clean, plain, n.CreatedAt, n.UpdatedAt)
		if err != nil {
			return err
		}
	}
	return nil
}
