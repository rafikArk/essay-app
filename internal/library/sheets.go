package library

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
)

const emptyDocJSON = `{"type":"doc","content":[{"type":"paragraph"}]}`

// SaveListener runs after each committed content save.
type SaveListener func(sheetID int64)

// Sheets is the bound sheet API.
type Sheets struct {
	ready     chan struct{}
	store     *store.Store
	listeners []SaveListener
}

// NewSheets makes a service with no store. Its methods wait for AttachSheets.
func NewSheets() *Sheets { return &Sheets{ready: make(chan struct{})} }

// AttachSheets gives the open store to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func AttachSheets(s *Sheets, st *store.Store) {
	s.store = st
	close(s.ready)
}

// OnSave adds a listener. Call it before the app starts.
func OnSave(s *Sheets, l SaveListener) { s.listeners = append(s.listeners, l) }

// The columns of scanSheet, in order.
const sheetColumns = `id, group_id, title, topic, excerpt, lang, starred, trashed_at IS NOT NULL,
	word_count, created_at, updated_at, doc_json, revision, char_count`

// querier is a database or a transaction.
type querier interface {
	QueryRow(query string, args ...any) *sql.Row
}

func scanSheet(q querier, id int64) (Sheet, error) {
	var s Sheet
	err := q.QueryRow(`SELECT `+sheetColumns+` FROM sheets WHERE id = ?`, id).Scan(
		&s.ID, &s.GroupID, &s.Title, &s.Topic, &s.Excerpt, &s.Lang, &s.Starred, &s.Trashed,
		&s.WordCount, &s.CreatedAt, &s.UpdatedAt, &s.DocJSON, &s.Revision, &s.CharCount)
	if errors.Is(err, sql.ErrNoRows) {
		return Sheet{}, apperr.New(apperr.NotFound, "sheet")
	}
	if err != nil {
		return Sheet{}, apperr.From(err)
	}
	return s, nil
}

// editable reads a sheet that the writer can change.
func editable(tx *sql.Tx, id int64) (Sheet, error) {
	s, err := scanSheet(tx, id)
	if err == nil && s.Trashed {
		err = apperr.New(apperr.ReadOnly, "sheet")
	}
	return s, err
}

// Get reads one sheet, also from the trash.
func (s *Sheets) Get(id int64) (Sheet, error) {
	<-s.ready
	return scanSheet(s.store.DB, id)
}

// List gives the active sheets, with the last edit first.
// It accepts the default query only. The other scopes, the filter, and the other
// orders come with the library feature (US2).
func (s *Sheets) List(q SheetQuery) ([]SheetSummary, error) {
	<-s.ready
	if q.Scope != "all" || q.Filter != "" || q.Sort != "updated" || q.Order != "desc" {
		return nil, apperr.New(apperr.InvalidInput, "query")
	}
	rows, err := s.store.DB.Query(`SELECT id, group_id, title, topic, excerpt, lang, starred,
		word_count, created_at, updated_at FROM sheets
		WHERE trashed_at IS NULL ORDER BY updated_at DESC, id DESC`)
	if err != nil {
		return nil, apperr.From(err)
	}
	defer rows.Close()
	out := []SheetSummary{}
	for rows.Next() {
		var r SheetSummary
		if err := rows.Scan(&r.ID, &r.GroupID, &r.Title, &r.Topic, &r.Excerpt, &r.Lang, &r.Starred,
			&r.WordCount, &r.CreatedAt, &r.UpdatedAt); err != nil {
			return nil, apperr.From(err)
		}
		out = append(out, r)
	}
	if err := rows.Err(); err != nil {
		return nil, apperr.From(err)
	}
	return out, nil
}

// Create adds an empty sheet to a group, or to the top level when groupID is nil.
func (s *Sheets) Create(groupID *int64, lang string) (Sheet, error) {
	<-s.ready
	if err := checkLang(lang); err != nil {
		return Sheet{}, err
	}
	var out Sheet
	err := s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		if groupID != nil {
			var n int
			if err := tx.QueryRow(`SELECT count(*) FROM groups WHERE id = ?`, *groupID).Scan(&n); err != nil {
				return err
			}
			if n == 0 {
				return apperr.New(apperr.NotFound, "group")
			}
		}
		now := time.Now().UnixMilli()
		res, err := tx.Exec(`INSERT INTO sheets (group_id, lang, doc_json, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?)`, groupID, lang, emptyDocJSON, now, now)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		out, err = scanSheet(tx, id)
		return err
	})
	if err != nil {
		return Sheet{}, err
	}
	return out, nil
}

// SaveContent stores the cleaned document when BaseRevision is current.
func (s *Sheets) SaveContent(r SaveRequest) (SaveResult, error) {
	<-s.ready
	if r.WordCount < 0 || r.CharCount < 0 {
		return SaveResult{}, apperr.New(apperr.InvalidInput, "counts")
	}
	clean, err := doc.Sanitize(r.DocJSON)
	if err != nil {
		return SaveResult{}, err
	}
	plain, err := doc.PlainText(clean)
	if err != nil {
		return SaveResult{}, err
	}
	excerpt := excerptOf(plain)

	var out SaveResult
	err = s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		old, err := editable(tx, r.ID)
		if err != nil {
			return err
		}
		if old.Revision != r.BaseRevision {
			return apperr.New(apperr.Conflict, "revision")
		}
		out = SaveResult{Revision: old.Revision + 1, UpdatedAt: time.Now().UnixMilli()}
		_, err = tx.Exec(`UPDATE sheets SET doc_json = ?, plain_text = ?, excerpt = ?, name_fold = ?,
			word_count = ?, char_count = ?, revision = ?, updated_at = ? WHERE id = ?`,
			clean, plain, excerpt, nameFold(old.Title, old.Topic, excerpt),
			r.WordCount, r.CharCount, out.Revision, out.UpdatedAt, r.ID)
		return err
	})
	if err != nil {
		return SaveResult{}, err
	}
	// The listeners run after the commit, so they can use the database.
	for _, l := range s.listeners {
		l(r.ID)
	}
	return out, nil
}

// UpdateMeta changes the title, topic, or language. It does not change the text.
func (s *Sheets) UpdateMeta(id int64, p MetaPatch) (SheetSummary, error) {
	<-s.ready
	var out SheetSummary
	err := s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		sheet, err := editable(tx, id)
		if err != nil {
			return err
		}
		if p.Title != nil {
			if sheet.Title, err = cleanText("title", *p.Title, maxTitle); err != nil {
				return err
			}
		}
		if p.Topic != nil {
			if sheet.Topic, err = cleanText("topic", *p.Topic, maxTopic); err != nil {
				return err
			}
		}
		if p.Lang != nil {
			if err := checkLang(*p.Lang); err != nil {
				return err
			}
			sheet.Lang = *p.Lang
		}
		sheet.UpdatedAt = time.Now().UnixMilli()
		_, err = tx.Exec(`UPDATE sheets SET title = ?, topic = ?, lang = ?, name_fold = ?, updated_at = ?
			WHERE id = ?`, sheet.Title, sheet.Topic, sheet.Lang,
			nameFold(sheet.Title, sheet.Topic, sheet.Excerpt), sheet.UpdatedAt, id)
		out = sheet.SheetSummary
		return err
	})
	if err != nil {
		return SheetSummary{}, err
	}
	return out, nil
}
