package store

import (
	"context"
	"database/sql"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"essayapp/internal/apperr"
)

func open(t *testing.T, path string) *Store {
	t.Helper()
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func newStore(t *testing.T) *Store {
	t.Helper()
	return open(t, filepath.Join(t.TempDir(), "library.db"))
}

func scalar(t *testing.T, s *Store, query string) string {
	t.Helper()
	var v string
	if err := s.DB.QueryRow(query).Scan(&v); err != nil {
		t.Fatalf("%s: %v", query, err)
	}
	return v
}

func TestPragmas(t *testing.T) {
	s := newStore(t)
	for pragma, want := range map[string]string{
		"journal_mode": "wal",
		"synchronous":  "2", // FULL
		"foreign_keys": "1",
		"busy_timeout": "5000",
		"user_version": "1",
	} {
		if got := scalar(t, s, "PRAGMA "+pragma); got != want {
			t.Errorf("%s = %s, want %s", pragma, got, want)
		}
	}
	if n := s.DB.Stats().MaxOpenConnections; n != 1 {
		t.Errorf("max open connections = %d, want 1", n)
	}
}

func TestSchema(t *testing.T) {
	s := newStore(t)
	for _, name := range []string{"groups", "sheets", "settings"} {
		if got := scalar(t, s, "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='"+name+"'"); got != "1" {
			t.Errorf("table %s is missing", name)
		}
	}
	for table, columns := range map[string]string{
		"groups": "parent_id,position",
		"sheets": "group_id,trashed_at|name_fold|starred,trashed_at|trashed_at",
	} {
		got := scalar(t, s, `SELECT group_concat(cols, '|') FROM (
			SELECT (SELECT group_concat(name) FROM pragma_index_info(i.name)) AS cols
			FROM pragma_index_list('`+table+`') i ORDER BY cols)`)
		if got != columns {
			t.Errorf("indexes of %s = %q, want %q", table, got, columns)
		}
	}
	insert := `INSERT INTO sheets (lang, doc_json, created_at, updated_at) VALUES (?, '{}', 0, 0)`
	if _, err := s.DB.Exec(insert, "fr"); err == nil {
		t.Error("lang 'fr' must fail the CHECK")
	}
}

func TestForeignKeys(t *testing.T) {
	s := newStore(t)
	_, err := s.DB.Exec(`
		INSERT INTO groups (id, name, position, created_at, updated_at) VALUES (1, 'a', 0, 0, 0);
		INSERT INTO groups (id, parent_id, name, position, created_at, updated_at) VALUES (2, 1, 'b', 0, 0, 0);
		INSERT INTO sheets (id, group_id, lang, doc_json, created_at, updated_at) VALUES (1, 2, 'ar', '{}', 0, 0);
		DELETE FROM groups WHERE id = 1;`)
	if err != nil {
		t.Fatal(err)
	}
	if got := scalar(t, s, "SELECT count(*) FROM groups"); got != "0" {
		t.Errorf("subgroups must cascade, %s left", got)
	}
	if got := scalar(t, s, "SELECT count(*) FROM sheets WHERE group_id IS NULL"); got != "1" {
		t.Error("sheets.group_id must become NULL")
	}
}

func TestSecondOpenIsNoOp(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.DB.Exec(`INSERT INTO settings VALUES ('ui.theme', '"dark"')`); err != nil {
		t.Fatal(err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s = open(t, path)
	if got := scalar(t, s, "PRAGMA user_version"); got != "1" {
		t.Errorf("user_version = %s", got)
	}
	if got := scalar(t, s, "SELECT count(*) FROM settings"); got != "1" {
		t.Error("the data is lost")
	}
}

func TestNewerDatabaseFails(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	s := open(t, path)
	if _, err := s.DB.Exec("PRAGMA user_version = 99"); err != nil {
		t.Fatal(err)
	}
	s.Close()
	if s, err := Open(path); err == nil {
		s.Close()
		t.Fatal("a newer schema must not open")
	}
}

// SQLite reads the part after "file://" as a host, so the path must start after "///".
func TestFileURIHasNoHost(t *testing.T) {
	uri := fileURI(filepath.Join(t.TempDir(), "library.db"))
	if !strings.HasPrefix(uri, "file:///") {
		t.Errorf("uri = %q", uri)
	}
}

func TestPathWithURICharacters(t *testing.T) {
	name := "a ?#%20 مجلد"
	if runtime.GOOS == "windows" {
		name = "a #%20 مجلد" // Windows does not permit "?" in a file name.
	}
	path := filepath.Join(t.TempDir(), name, "library.db")
	s := open(t, path)
	if _, err := os.Stat(path); err != nil {
		t.Fatal(err)
	}
	if got := scalar(t, s, "PRAGMA foreign_keys"); got != "1" {
		t.Error("the pragmas are lost")
	}
}

func TestFTS5(t *testing.T) {
	s := newStore(t)
	_, err := s.DB.Exec(`CREATE VIRTUAL TABLE temp.f USING fts5(x); INSERT INTO temp.f VALUES ('hello world')`)
	if err != nil {
		t.Fatal(err)
	}
	if got := scalar(t, s, "SELECT count(*) FROM temp.f WHERE f MATCH 'world'"); got != "1" {
		t.Errorf("matches = %s", got)
	}
}

func TestTx(t *testing.T) {
	s := newStore(t)
	ctx := context.Background()
	insert := func(tx *sql.Tx) error {
		_, err := tx.Exec(`INSERT INTO settings VALUES ('k', '1')`)
		return err
	}
	err := s.Tx(ctx, func(tx *sql.Tx) error {
		if err := insert(tx); err != nil {
			return err
		}
		return apperr.New(apperr.ReadOnly, "stop")
	})
	if err == nil || err.Error() != "ESSAY:read_only:stop" {
		t.Errorf("got %v", err)
	}
	if got := scalar(t, s, "SELECT count(*) FROM settings"); got != "0" {
		t.Error("no rollback")
	}
	if err := s.Tx(ctx, insert); err != nil {
		t.Fatal(err)
	}
	if got := scalar(t, s, "SELECT count(*) FROM settings"); got != "1" {
		t.Error("no commit")
	}
}

func TestFullDatabase(t *testing.T) {
	s := newStore(t)
	if _, err := s.DB.Exec("PRAGMA max_page_count = " + scalar(t, s, "PRAGMA page_count")); err != nil {
		t.Fatal(err)
	}
	err := s.Tx(context.Background(), func(tx *sql.Tx) error {
		_, err := tx.Exec(`INSERT INTO settings VALUES ('big', zeroblob(1000000))`)
		return err
	})
	var e *apperr.Error
	if !errors.As(err, &e) || e.Code != apperr.StorageFull {
		t.Errorf("got %v, want storage_full", err)
	}
}
