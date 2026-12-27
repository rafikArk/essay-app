// Package notes stores the notes of a sheet (contracts/go-bindings.md "notes.Service").
package notes

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
)

// Read gives the notes of a sheet, oldest first. It does not move a note with a missing
// target, so it writes nothing (004 FR-005). It is not a method, because Wails binds each
// exported method.
func Read(s *Service, sheetID int64) ([]Note, error) {
	var out []Note
	err := s.tx(func(tx *sql.Tx) (err error) {
		out, err = queryNotes(tx, sheetID)
		return err
	})
	return out, err
}

// The kinds of a target.
const (
	kindEssay    = "essay"
	kindItem     = "item"
	kindSentence = "sentence"
)

const (
	emptyDocJSON = `{"type":"doc","content":[{"type":"paragraph"}]}`
	excerptLen   = 120
)

// Target is the part of the essay that a note belongs to.
type Target struct {
	Kind string  `json:"kind"` // "essay" | "item" | "sentence"
	Ref  *string `json:"ref"`  // nil for "essay"; 12 base-36 characters otherwise
}

// Note is one note of a sheet.
type Note struct {
	ID        int64  `json:"id"`
	SheetID   int64  `json:"sheetId"`
	Target    Target `json:"target"`
	DocJSON   string `json:"docJson"`
	Excerpt   string `json:"excerpt"` // first 120 characters of plain_text
	Revision  int64  `json:"revision"`
	CreatedAt int64  `json:"createdAt"`
	UpdatedAt int64  `json:"updatedAt"`
}

// NoteSave is a content save. BaseRevision is the revision that the editor read.
type NoteSave struct {
	ID           int64  `json:"id"`
	BaseRevision int64  `json:"baseRevision"`
	DocJSON      string `json:"docJson"`
}

// NoteSaveResult gives the new revision of a saved note.
type NoteSaveResult struct {
	Revision  int64 `json:"revision"`
	UpdatedAt int64 `json:"updatedAt"`
}

// Service is the bound notes API.
type Service struct {
	ready chan struct{}
	store *store.Store
}

// New makes a service with no store. Its methods wait for Attach.
func New() *Service { return &Service{ready: make(chan struct{})} }

// Attach gives the open store to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store) {
	s.store = st
	close(s.ready)
}

// tx waits for the store, and then runs fn in one transaction.
func (s *Service) tx(fn func(tx *sql.Tx) error) error {
	<-s.ready
	return s.store.Tx(context.Background(), fn)
}

func checkTarget(t Target) error {
	ok := false
	switch t.Kind {
	case kindEssay:
		ok = t.Ref == nil
	case kindItem, kindSentence:
		ok = t.Ref != nil && doc.ValidID(*t.Ref)
	}
	if !ok {
		return apperr.New(apperr.InvalidInput, "target")
	}
	return nil
}

// sheetState reads the document of a sheet, and whether the sheet is in the trash.
func sheetState(tx *sql.Tx, id int64) (docJSON string, trashed bool, err error) {
	err = tx.QueryRow(`SELECT doc_json, trashed_at IS NOT NULL FROM sheets WHERE id = ?`, id).
		Scan(&docJSON, &trashed)
	if errors.Is(err, sql.ErrNoRows) {
		err = apperr.New(apperr.NotFound, "sheet")
	}
	return docJSON, trashed, err
}

// The columns of scanNote, in order.
const noteColumns = `id, sheet_id, target_kind, target_ref, doc_json, plain_text, revision,
	created_at, updated_at`

type scanner interface {
	Scan(dest ...any) error
}

func scanNote(row scanner) (Note, error) {
	var n Note
	var plain string
	err := row.Scan(&n.ID, &n.SheetID, &n.Target.Kind, &n.Target.Ref, &n.DocJSON, &plain,
		&n.Revision, &n.CreatedAt, &n.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return Note{}, apperr.New(apperr.NotFound, "note")
	}
	n.Excerpt = excerptOf(plain)
	return n, err
}

func readNote(tx *sql.Tx, id int64) (Note, error) {
	return scanNote(tx.QueryRow(`SELECT `+noteColumns+` FROM notes WHERE id = ?`, id))
}

// editable reads a note that the writer can change.
func editable(tx *sql.Tx, id int64) (Note, error) {
	n, err := readNote(tx, id)
	if err != nil {
		return Note{}, err
	}
	_, trashed, err := sheetState(tx, n.SheetID)
	if err == nil && trashed {
		err = apperr.New(apperr.ReadOnly, "sheet")
	}
	return n, err
}

// excerptOf gives the first characters of the note text.
func excerptOf(plain string) string {
	n := 0
	for i := range plain {
		if n == excerptLen {
			return plain[:i]
		}
		n++
	}
	return plain
}

func queryNotes(tx *sql.Tx, sheetID int64) ([]Note, error) {
	rows, err := tx.Query(`SELECT `+noteColumns+` FROM notes WHERE sheet_id = ?
		ORDER BY created_at, id`, sheetID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Note{}
	for rows.Next() {
		n, err := scanNote(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, rows.Err()
}

// present reports whether the document holds the target.
func present(refs doc.RefSet, t Target) bool {
	switch {
	case t.Kind == kindEssay:
		return true
	case t.Ref == nil:
		return false
	case t.Kind == kindItem:
		return refs.Items[*t.Ref]
	}
	return refs.Sentences[*t.Ref] || refs.Aliases[*t.Ref]
}

// List gives the notes of a sheet, oldest first. For an active sheet, it first moves
// each note with a missing target to the essay.
func (s *Service) List(sheetID int64) ([]Note, error) {
	var out []Note
	err := s.tx(func(tx *sql.Tx) error {
		docJSON, trashed, err := sheetState(tx, sheetID)
		if err != nil {
			return err
		}
		if out, err = queryNotes(tx, sheetID); err != nil || trashed || len(out) == 0 {
			return err
		}
		refs, err := doc.Refs(docJSON)
		if err != nil {
			return err
		}
		for i := range out {
			if present(refs, out[i].Target) {
				continue
			}
			out[i].Target = Target{Kind: kindEssay}
			_, err := tx.Exec(`UPDATE notes SET target_kind = ?, target_ref = NULL WHERE id = ?`,
				kindEssay, out[i].ID)
			if err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// Create adds an empty note. It does not check that the ref exists, because the
// document with a new sentenceRef can still wait for its save.
func (s *Service) Create(sheetID int64, t Target) (Note, error) {
	if err := checkTarget(t); err != nil {
		return Note{}, err
	}
	var out Note
	err := s.tx(func(tx *sql.Tx) error {
		_, trashed, err := sheetState(tx, sheetID)
		if err != nil {
			return err
		}
		if trashed {
			return apperr.New(apperr.ReadOnly, "sheet")
		}
		now := time.Now().UnixMilli()
		res, err := tx.Exec(`INSERT INTO notes (sheet_id, target_kind, target_ref, doc_json,
			created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
			sheetID, t.Kind, t.Ref, emptyDocJSON, now, now)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		out, err = readNote(tx, id)
		return err
	})
	if err != nil {
		return Note{}, err
	}
	return out, nil
}

// Save stores the cleaned note document when BaseRevision is current.
func (s *Service) Save(r NoteSave) (NoteSaveResult, error) {
	clean, err := doc.SanitizeNote(r.DocJSON)
	if err != nil {
		return NoteSaveResult{}, err
	}
	plain, err := doc.PlainText(clean)
	if err != nil {
		return NoteSaveResult{}, err
	}
	var out NoteSaveResult
	err = s.tx(func(tx *sql.Tx) error {
		old, err := editable(tx, r.ID)
		if err != nil {
			return err
		}
		if old.Revision != r.BaseRevision {
			return apperr.New(apperr.Conflict, "revision")
		}
		out = NoteSaveResult{Revision: old.Revision + 1, UpdatedAt: time.Now().UnixMilli()}
		_, err = tx.Exec(`UPDATE notes SET doc_json = ?, plain_text = ?, revision = ?, updated_at = ?
			WHERE id = ?`, clean, plain, out.Revision, out.UpdatedAt, r.ID)
		return err
	})
	if err != nil {
		return NoteSaveResult{}, err
	}
	return out, nil
}

// Retarget moves a note to another target. It does not change the text or the revision.
func (s *Service) Retarget(id int64, t Target) (Note, error) {
	if err := checkTarget(t); err != nil {
		return Note{}, err
	}
	var out Note
	err := s.tx(func(tx *sql.Tx) error {
		if _, err := editable(tx, id); err != nil {
			return err
		}
		_, err := tx.Exec(`UPDATE notes SET target_kind = ?, target_ref = ? WHERE id = ?`,
			t.Kind, t.Ref, id)
		if err != nil {
			return err
		}
		out, err = readNote(tx, id)
		return err
	})
	if err != nil {
		return Note{}, err
	}
	return out, nil
}

// Delete removes a note. The frontend asks for the confirmation.
func (s *Service) Delete(id int64) error {
	return s.tx(func(tx *sql.Tx) error {
		if _, err := editable(tx, id); err != nil {
			return err
		}
		_, err := tx.Exec(`DELETE FROM notes WHERE id = ?`, id)
		return err
	})
}

// CopyNotes is the library.DuplicateHook of the notes. The targets stay, and each copy
// starts at revision 0 (FR-040).
func CopyNotes(tx *sql.Tx, fromID, toID int64) error {
	_, err := tx.Exec(`INSERT INTO notes (sheet_id, target_kind, target_ref, doc_json,
		plain_text, created_at, updated_at)
		SELECT ?, target_kind, target_ref, doc_json, plain_text, created_at, updated_at
		FROM notes WHERE sheet_id = ? ORDER BY created_at, id`, toID, fromID)
	return err
}
