package library

import (
	"context"
	"database/sql"
	"errors"
	"slices"
	"strings"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
	"essayapp/internal/textfold"
)

const emptyDocJSON = `{"type":"doc","content":[{"type":"paragraph"}]}`

// SaveListener runs after each committed content save.
type SaveListener func(sheetID int64)

// DuplicateHook copies the rows of another table in the transaction of Duplicate.
// An error stops the copy.
type DuplicateHook func(tx *sql.Tx, fromID, toID int64) error

// Sheets is the bound sheet API.
type Sheets struct {
	service
	listeners []SaveListener
	copyHooks []DuplicateHook
}

// NewSheets makes a service with no store. Its methods wait for AttachSheets.
func NewSheets() *Sheets { return &Sheets{service: newService()} }

// AttachSheets gives the open store to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func AttachSheets(s *Sheets, st *store.Store) { s.attach(st) }

// EmitSheets sets the emitter of the change events. Call it before AttachSheets.
func EmitSheets(s *Sheets, e Emitter) { s.emit = e }

// OnSave adds a listener. Call it before the app starts.
func OnSave(s *Sheets, l SaveListener) { s.listeners = append(s.listeners, l) }

// OnDuplicate adds a hook. Call it before the app starts.
func OnDuplicate(s *Sheets, h DuplicateHook) { s.copyHooks = append(s.copyHooks, h) }

// ReadSheet reads one sheet in the transaction of another package.
func ReadSheet(tx *sql.Tx, id int64) (Sheet, error) { return scanSheet(tx, id) }

// Derived gives the excerpt and the folded name that the sheet columns keep for a text.
func Derived(title, topic, plain string) (excerpt, folded string) {
	excerpt = excerptOf(plain)
	return excerpt, nameFold(title, topic, excerpt)
}

// Restored runs after another package committed a new content of a sheet.
// It calls the save listeners and sends library:changed.
func Restored(s *Sheets, id int64) {
	for _, l := range s.listeners {
		l(id)
	}
	s.changed(kindSheet, id)
}

// The columns of scanSheet, in order.
const sheetColumns = `id, group_id, title, topic, excerpt, lang, starred, trashed_at IS NOT NULL,
	word_count, created_at, updated_at, word_target, doc_json, revision, char_count`

// querier is a database or a transaction.
type querier interface {
	QueryRow(query string, args ...any) *sql.Row
}

func scanSheet(q querier, id int64) (Sheet, error) {
	var s Sheet
	err := q.QueryRow(`SELECT `+sheetColumns+` FROM sheets WHERE id = ?`, id).Scan(
		&s.ID, &s.GroupID, &s.Title, &s.Topic, &s.Excerpt, &s.Lang, &s.Starred, &s.Trashed,
		&s.WordCount, &s.CreatedAt, &s.UpdatedAt, &s.WordTarget, &s.DocJSON, &s.Revision, &s.CharCount)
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

// The columns of the sort fields.
var sortColumns = map[string]string{"updated": "updated_at", "created": "created_at", "name": "name_fold"}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// List gives the sheets of a scope. The filter matches a part of the display name.
func (s *Sheets) List(q SheetQuery) ([]SheetSummary, error) {
	<-s.ready
	column, ok := sortColumns[q.Sort]
	if !ok || (q.Order != "asc" && q.Order != "desc") {
		return nil, apperr.New(apperr.InvalidInput, "sort")
	}
	where, args := `trashed_at IS NULL`, []any{}
	switch q.Scope {
	case "all":
	case "starred":
		where += ` AND starred = 1`
	case "group":
		if q.GroupID == nil {
			return nil, apperr.New(apperr.InvalidInput, "groupId")
		}
		where += ` AND group_id = ?`
		args = append(args, *q.GroupID)
	case "trash":
		where = `trashed_at IS NOT NULL`
	default:
		return nil, apperr.New(apperr.InvalidInput, "scope")
	}
	if filter := textfold.Fold(q.Filter); filter != "" {
		where += ` AND name_fold LIKE ? ESCAPE '\'`
		args = append(args, "%"+likeEscaper.Replace(filter)+"%")
	}
	// column and q.Order come from fixed sets.
	rows, err := s.store.DB.Query(`SELECT id, group_id, title, topic, excerpt, lang, starred,
		trashed_at IS NOT NULL, word_count, created_at, updated_at, word_target FROM sheets
		WHERE `+where+` ORDER BY `+column+` `+q.Order+`, id `+q.Order, args...)
	if err != nil {
		return nil, apperr.From(err)
	}
	defer rows.Close()
	out := []SheetSummary{}
	for rows.Next() {
		var r SheetSummary
		if err := rows.Scan(&r.ID, &r.GroupID, &r.Title, &r.Topic, &r.Excerpt, &r.Lang, &r.Starred,
			&r.Trashed, &r.WordCount, &r.CreatedAt, &r.UpdatedAt, &r.WordTarget); err != nil {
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
		if err := checkGroup(tx, groupID); err != nil {
			return err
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
	s.changed(kindSheet, out.ID)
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

// UpdateMeta changes the title, topic, language, or word target. It does not change the text.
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
		if err := checkTarget(p); err != nil {
			return err
		}
		if p.WordTarget != nil || p.ClearWordTarget {
			sheet.WordTarget = p.WordTarget
		}
		sheet.UpdatedAt = time.Now().UnixMilli()
		_, err = tx.Exec(`UPDATE sheets SET title = ?, topic = ?, lang = ?, word_target = ?, name_fold = ?,
			updated_at = ? WHERE id = ?`, sheet.Title, sheet.Topic, sheet.Lang, sheet.WordTarget,
			nameFold(sheet.Title, sheet.Topic, sheet.Excerpt), sheet.UpdatedAt, id)
		out = sheet.SheetSummary
		return err
	})
	if err != nil {
		return SheetSummary{}, err
	}
	s.changed(kindSheet, id)
	return out, nil
}

// update runs one change on a sheet and gives the new row.
func (s *Sheets) update(id int64, change func(tx *sql.Tx, old Sheet) error) (SheetSummary, error) {
	<-s.ready
	var out SheetSummary
	err := s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		old, err := scanSheet(tx, id)
		if err != nil {
			return err
		}
		if err := change(tx, old); err != nil {
			return err
		}
		sheet, err := scanSheet(tx, id)
		out = sheet.SheetSummary
		return err
	})
	if err != nil {
		return SheetSummary{}, err
	}
	s.changed(kindSheet, id)
	return out, nil
}

// Move puts a sheet in a group, or at the top level when groupID is nil.
func (s *Sheets) Move(id int64, groupID *int64) (SheetSummary, error) {
	return s.update(id, func(tx *sql.Tx, old Sheet) error {
		if old.Trashed {
			return apperr.New(apperr.ReadOnly, "sheet")
		}
		if err := checkGroup(tx, groupID); err != nil {
			return err
		}
		_, err := tx.Exec(`UPDATE sheets SET group_id = ? WHERE id = ?`, groupID, id)
		return err
	})
}

// SetStarred adds or removes the star. It also works in the trash.
func (s *Sheets) SetStarred(id int64, starred bool) (SheetSummary, error) {
	return s.update(id, func(tx *sql.Tx, _ Sheet) error {
		_, err := tx.Exec(`UPDATE sheets SET starred = ? WHERE id = ?`, starred, id)
		return err
	})
}

// Trash moves a sheet to the trash. A trashed sheet keeps its first trash time.
func (s *Sheets) Trash(id int64) (SheetSummary, error) {
	return s.update(id, func(tx *sql.Tx, _ Sheet) error {
		_, err := tx.Exec(`UPDATE sheets SET trashed_at = coalesce(trashed_at, ?) WHERE id = ?`,
			time.Now().UnixMilli(), id)
		return err
	})
}

// Restore takes a sheet out of the trash. When its group is gone, the database
// already set group_id to NULL, so the sheet goes to the top level.
func (s *Sheets) Restore(id int64) (SheetSummary, error) {
	return s.update(id, func(tx *sql.Tx, _ Sheet) error {
		_, err := tx.Exec(`UPDATE sheets SET trashed_at = NULL WHERE id = ?`, id)
		return err
	})
}

// Duplicate copies a sheet, also from the trash, to a new active sheet with no star.
func (s *Sheets) Duplicate(id int64, title string) (Sheet, error) {
	<-s.ready
	title, err := cleanText("title", title, maxTitle)
	if err != nil {
		return Sheet{}, err
	}
	var out Sheet
	err = s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		old, err := scanSheet(tx, id)
		if err != nil {
			return err
		}
		docJSON, err := doc.ReassignIDs(old.DocJSON)
		if err != nil {
			return err
		}
		now := time.Now().UnixMilli()
		res, err := tx.Exec(`INSERT INTO sheets (group_id, title, topic, lang, doc_json, plain_text,
			excerpt, name_fold, word_count, char_count, word_target, created_at, updated_at)
			SELECT group_id, ?, topic, lang, ?, plain_text, excerpt, ?, word_count, char_count, word_target, ?, ?
			FROM sheets WHERE id = ?`,
			title, docJSON, nameFold(title, old.Topic, old.Excerpt), now, now, id)
		if err != nil {
			return err
		}
		newID, err := res.LastInsertId()
		if err != nil {
			return err
		}
		for _, hook := range s.copyHooks {
			if err := hook(tx, id, newID); err != nil {
				return err
			}
		}
		out, err = scanSheet(tx, newID)
		return err
	})
	if err != nil {
		return Sheet{}, err
	}
	s.changed(kindSheet, out.ID)
	return out, nil
}

// DeleteForever removes trashed sheets. If one id is not a trashed sheet,
// it removes nothing.
func (s *Sheets) DeleteForever(ids []int64) (int, error) {
	<-s.ready
	ids = slices.Clone(ids)
	slices.Sort(ids)
	ids = slices.Compact(ids)
	if len(ids) == 0 {
		return 0, nil
	}
	err := s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		for _, id := range ids {
			res, err := tx.Exec(`DELETE FROM sheets WHERE id = ? AND trashed_at IS NOT NULL`, id)
			if err != nil {
				return err
			}
			n, err := res.RowsAffected()
			if err != nil {
				return err
			}
			if n == 0 {
				return apperr.New(apperr.InvalidInput, "ids")
			}
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	s.changed(kindSheet, ids...)
	return len(ids), nil
}
