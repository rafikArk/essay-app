package guide

import (
	"database/sql"
	"errors"
	"time"

	"essayapp/internal/apperr"
)

// StartRebuild keeps a copy of the stored essay, and sets the rebuild phase to "outline".
// The window saves its changes before this call.
func (s *Service) StartRebuild(sheetID int64) (Rebuild, error) {
	var out Rebuild
	err := s.tx(func(tx *sql.Tx) error {
		state, err := editable(tx, sheetID)
		if err != nil {
			return err
		}
		now := time.Now().UnixMilli()
		res, err := tx.Exec(`INSERT INTO rebuilds (sheet_id, created_at, title, topic, lang, doc_json, word_count)
			SELECT id, ?, title, topic, lang, doc_json, word_count FROM sheets WHERE id = ?`, now, sheetID)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		phase := "outline"
		state.RebuildPhase, state.UpdatedAt = &phase, now
		if err := writeState(tx, state); err != nil {
			return err
		}
		out, err = readRebuild(tx, id)
		return err
	})
	if err != nil {
		return Rebuild{}, err
	}
	return out, nil
}

// ListRebuilds gives the copies of a sheet, newest first.
func (s *Service) ListRebuilds(sheetID int64) ([]RebuildSummary, error) {
	out := []RebuildSummary{}
	err := s.tx(func(tx *sql.Tx) error {
		if _, err := sheetTrashed(tx, sheetID); err != nil {
			return err
		}
		rows, err := tx.Query(`SELECT id, sheet_id, created_at, word_count FROM rebuilds
			WHERE sheet_id = ? ORDER BY created_at DESC, id DESC`, sheetID)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var r RebuildSummary
			if err := rows.Scan(&r.ID, &r.SheetID, &r.CreatedAt, &r.WordCount); err != nil {
				return err
			}
			out = append(out, r)
		}
		return rows.Err()
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// GetRebuild reads one copy.
func (s *Service) GetRebuild(id int64) (Rebuild, error) {
	var out Rebuild
	err := s.tx(func(tx *sql.Tx) (err error) {
		out, err = readRebuild(tx, id)
		return err
	})
	if err != nil {
		return Rebuild{}, err
	}
	return out, nil
}

func readRebuild(tx *sql.Tx, id int64) (Rebuild, error) {
	var r Rebuild
	err := tx.QueryRow(`SELECT id, sheet_id, created_at, word_count, title, topic, lang, doc_json
		FROM rebuilds WHERE id = ?`, id).
		Scan(&r.ID, &r.SheetID, &r.CreatedAt, &r.WordCount, &r.Title, &r.Topic, &r.Lang, &r.DocJSON)
	if errors.Is(err, sql.ErrNoRows) {
		return Rebuild{}, apperr.New(apperr.NotFound, "rebuild")
	}
	return r, err
}

// CopyGuide is the library.OnDuplicate hook. A paragraph trial does not go to the copy,
// because the copy has new block ids. It is not a method, because Wails binds each exported method.
func CopyGuide(tx *sql.Tx, fromID, toID int64) error {
	_, err := tx.Exec(`INSERT INTO guides (sheet_id, enabled, current_step, step_states,
		step7_done_at, finished_at, rebuild_phase, trial_json, reading_list, updated_at)
		SELECT ?, enabled, current_step, step_states, step7_done_at, finished_at, rebuild_phase,
		CASE WHEN json_extract(trial_json, '$.kind') = 'paragraph' THEN NULL ELSE trial_json END,
		reading_list, updated_at FROM guides WHERE sheet_id = ?`, toID, fromID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO rebuilds (sheet_id, created_at, title, topic, lang, doc_json, word_count)
		SELECT ?, created_at, title, topic, lang, doc_json, word_count
		FROM rebuilds WHERE sheet_id = ? ORDER BY id`, toID, fromID)
	return err
}
