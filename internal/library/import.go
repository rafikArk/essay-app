package library

import (
	"context"
	"database/sql"
	"strings"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
)

// CreateImported adds one imported essay in the transaction of the caller (004 research R14).
// It is a package function, so that Wails does not bind it.
// The caller sends the library:changed event after the commit.
func CreateImported(tx *sql.Tx, groupID *int64, lang, title, docJSON string) (int64, error) {
	if err := checkLang(lang); err != nil {
		return 0, err
	}
	if err := checkGroup(tx, groupID); err != nil {
		return 0, err
	}
	// A long title of a file is not an error.
	title = strings.TrimSpace(cutRunes(strings.TrimSpace(doc.StripBidi(title)), maxTitle))
	clean, err := doc.Sanitize(docJSON)
	if err != nil {
		return 0, err
	}
	if clean, err = doc.ReassignIDs(clean); err != nil {
		return 0, err
	}
	plain, err := doc.PlainText(clean)
	if err != nil {
		return 0, err
	}
	words, chars, err := countDoc(clean)
	if err != nil {
		return 0, err
	}
	excerpt := excerptOf(plain)
	now := time.Now().UnixMilli()
	res, err := tx.Exec(`INSERT INTO sheets (group_id, title, lang, doc_json, plain_text, excerpt,
		name_fold, word_count, char_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		groupID, title, lang, clean, plain, excerpt, nameFold(title, "", excerpt), words, chars, now, now)
	if err != nil {
		return 0, apperr.From(err)
	}
	return res.LastInsertId()
}

// CheckImportTarget tells if an import can use the language and the group.
func CheckImportTarget(st *store.Store, groupID *int64, lang string) error {
	if err := checkLang(lang); err != nil {
		return err
	}
	return st.Tx(context.Background(), func(tx *sql.Tx) error { return checkGroup(tx, groupID) })
}

// ImportDone sends the library:changed event for the imported sheets.
// It is a package function, so that Wails does not bind it.
func ImportDone(s *Sheets, ids []int64) { s.changed(kindSheet, ids...) }
