package history

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

const (
	// format is the snapshot format of a new version (research R13).
	format = 1
	// maxName is the limit of a version name, in characters.
	maxName = 200
)

// Service is the bound history API.
type Service struct {
	ready  chan struct{}
	store  *store.Store
	sheets *library.Sheets
}

// New makes a service with no store. Its methods wait for Attach.
func New() *Service { return &Service{ready: make(chan struct{})} }

// Attach gives the open store to the service. Call it one time.
// A restore tells the listeners of sheets.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store, sheets *library.Sheets) {
	s.store, s.sheets = st, sheets
	close(s.ready)
}

// tx waits for the store, and then runs fn in one transaction.
func (s *Service) tx(fn func(tx *sql.Tx) error) error {
	<-s.ready
	return s.store.Tx(context.Background(), fn)
}

var oneLine = strings.NewReplacer("\r\n", " ", "\n", " ", "\r", " ", "\u2028", " ", "\u2029", " ")

// cleanName gives the stored form of a name. The result is nil when there is no name.
func cleanName(name string) (*string, error) {
	name = strings.TrimSpace(oneLine.Replace(doc.StripBidi(name)))
	if utf8.RuneCountInString(name) > maxName {
		return nil, apperr.New(apperr.InvalidInput, "name")
	}
	if name == "" {
		return nil, nil
	}
	return &name, nil
}

// sheetState reads the revision of a sheet, and whether the sheet is in the trash.
func sheetState(tx *sql.Tx, id int64) (revision int64, trashed bool, err error) {
	err = tx.QueryRow(`SELECT revision, trashed_at IS NOT NULL FROM sheets WHERE id = ?`, id).
		Scan(&revision, &trashed)
	if errors.Is(err, sql.ErrNoRows) {
		err = apperr.New(apperr.NotFound, "sheet")
	}
	return revision, trashed, err
}

// checkWrite stops a change of a sheet in the trash, or from a stale revision.
func checkWrite(tx *sql.Tx, sheetID, baseRevision int64) error {
	revision, trashed, err := sheetState(tx, sheetID)
	switch {
	case err != nil:
		return err
	case trashed:
		return apperr.New(apperr.ReadOnly, "sheet")
	case revision != baseRevision:
		return apperr.New(apperr.Conflict, "revision")
	}
	return nil
}

// The columns of a summary, in the order of fields.
const summaryColumns = `id, sheet_id, created_at, name, origin, word_count, lang`

func (v *VersionSummary) fields() []any {
	return []any{&v.ID, &v.SheetID, &v.CreatedAt, &v.Name, &v.Origin, &v.WordCount, &v.Lang}
}

func readSummary(tx *sql.Tx, id int64) (VersionSummary, error) {
	var v VersionSummary
	err := tx.QueryRow(`SELECT `+summaryColumns+` FROM essay_versions WHERE id = ?`, id).Scan(v.fields()...)
	if errors.Is(err, sql.ErrNoRows) {
		err = apperr.New(apperr.NotFound, "version")
	}
	return v, err
}

// snapshot copies the sheet and its notes to a new version.
func snapshot(tx *sql.Tx, sheetID int64, name *string, origin string) (VersionSummary, error) {
	res, err := tx.Exec(`INSERT INTO essay_versions (sheet_id, created_at, name, origin, format,
		title, topic, lang, doc_json, word_target, word_count, char_count, notes_json)
		SELECT id, ?, ?, ?, ?, title, topic, lang, doc_json, word_target, word_count, char_count,
			(SELECT json_group_array(json_object('targetKind', target_kind, 'targetRef', target_ref,
				'docJson', doc_json, 'createdAt', created_at, 'updatedAt', updated_at)
				ORDER BY created_at, id) FROM notes WHERE sheet_id = sheets.id)
		FROM sheets WHERE id = ?`, time.Now().UnixMilli(), name, origin, format, sheetID)
	if err != nil {
		return VersionSummary{}, err
	}
	id, err := res.LastInsertId()
	if err != nil {
		return VersionSummary{}, err
	}
	return readSummary(tx, id)
}

// readVersion reads the full data of one version.
func readVersion(tx *sql.Tx, id int64) (EssayVersion, error) {
	var v EssayVersion
	var notesJSON string
	err := tx.QueryRow(`SELECT `+summaryColumns+`, format, title, topic, doc_json, word_target,
		char_count, notes_json FROM essay_versions WHERE id = ?`, id).Scan(append(v.fields(),
		&v.Format, &v.Title, &v.Topic, &v.DocJSON, &v.WordTarget, &v.CharCount, &notesJSON)...)
	if errors.Is(err, sql.ErrNoRows) {
		return EssayVersion{}, apperr.New(apperr.NotFound, "version")
	}
	if err != nil {
		return EssayVersion{}, err
	}
	return v, json.Unmarshal([]byte(notesJSON), &v.Notes)
}

// List gives the versions of a sheet, newest first. It reads no document.
func (s *Service) List(sheetID int64) ([]VersionSummary, error) {
	out := []VersionSummary{}
	err := s.tx(func(tx *sql.Tx) error {
		if _, _, err := sheetState(tx, sheetID); err != nil {
			return err
		}
		rows, err := tx.Query(`SELECT `+summaryColumns+` FROM essay_versions WHERE sheet_id = ?
			ORDER BY created_at DESC, id DESC`, sheetID)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var v VersionSummary
			if err := rows.Scan(v.fields()...); err != nil {
				return err
			}
			out = append(out, v)
		}
		return rows.Err()
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// Get gives the full data of a version, also for a sheet in the trash.
func (s *Service) Get(id int64) (EssayVersion, error) {
	var out EssayVersion
	err := s.tx(func(tx *sql.Tx) (err error) {
		out, err = readVersion(tx, id)
		return err
	})
	if err != nil {
		return EssayVersion{}, err
	}
	return out, nil
}

// Save keeps the current state of a sheet as a new version.
func (s *Service) Save(r SaveVersionRequest) (VersionSummary, error) {
	if r.Origin != originWriter && r.Origin != originBeforeReplaceAll {
		return VersionSummary{}, apperr.New(apperr.InvalidInput, "origin")
	}
	name, err := cleanName(r.Name)
	if err != nil {
		return VersionSummary{}, err
	}
	var out VersionSummary
	err = s.tx(func(tx *sql.Tx) error {
		if err := checkWrite(tx, r.SheetID, r.BaseRevision); err != nil {
			return err
		}
		out, err = snapshot(tx, r.SheetID, name, r.Origin)
		return err
	})
	if err != nil {
		return VersionSummary{}, err
	}
	return out, nil
}

// editable reads a version that the writer can change.
func editable(tx *sql.Tx, id int64) (VersionSummary, error) {
	v, err := readSummary(tx, id)
	if err != nil {
		return VersionSummary{}, err
	}
	_, trashed, err := sheetState(tx, v.SheetID)
	if err == nil && trashed {
		err = apperr.New(apperr.ReadOnly, "sheet")
	}
	return v, err
}

// Rename changes the name of a version. "" removes the name.
func (s *Service) Rename(id int64, name string) (VersionSummary, error) {
	clean, err := cleanName(name)
	if err != nil {
		return VersionSummary{}, err
	}
	var out VersionSummary
	err = s.tx(func(tx *sql.Tx) error {
		if out, err = editable(tx, id); err != nil {
			return err
		}
		out.Name = clean
		_, err = tx.Exec(`UPDATE essay_versions SET name = ? WHERE id = ?`, clean, id)
		return err
	})
	if err != nil {
		return VersionSummary{}, err
	}
	return out, nil
}

// Delete removes a version. The frontend asks for the confirmation.
func (s *Service) Delete(id int64) error {
	return s.tx(func(tx *sql.Tx) error {
		if _, err := editable(tx, id); err != nil {
			return err
		}
		_, err := tx.Exec(`DELETE FROM essay_versions WHERE id = ?`, id)
		return err
	})
}
