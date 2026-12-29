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
		"user_version": "4",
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
	for _, name := range []string{"groups", "sheets", "settings", "notes", "guides", "rebuilds", "essay_versions", "search_rows", "search_fts", "search_sheets"} {
		if got := scalar(t, s, "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='"+name+"'"); got != "1" {
			t.Errorf("table %s is missing", name)
		}
	}
	for table, columns := range map[string]string{
		"groups": "parent_id,position",
		"sheets": "group_id,trashed_at|name_fold|starred,trashed_at|trashed_at",
		"notes":  "sheet_id,created_at|sheet_id,target_kind,target_ref",

		"essay_versions": "sheet_id,created_at",
		"search_rows":    "sheet_id",
		"rebuilds":       "sheet_id,created_at",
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
	if got := scalar(t, s, "PRAGMA user_version"); got != "4" {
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

// A library of 001 gets the later schema, and its rows stay.
func TestMigrateFrom0001(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	script, err := migrations.ReadFile("migrations/0001_init.sql")
	if err != nil {
		t.Fatal(err)
	}
	db, err := sql.Open("sqlite", fileURI(path))
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec(string(script) + `;
		INSERT INTO sheets (id, lang, doc_json, created_at, updated_at) VALUES (1, 'ar', '{}', 0, 0);
		PRAGMA user_version = 1;`)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	s := open(t, path)
	if got := scalar(t, s, "PRAGMA user_version"); got != "4" {
		t.Errorf("user_version = %s", got)
	}
	if got := scalar(t, s, "SELECT count(*) FROM sheets WHERE id = 1 AND word_target IS NULL"); got != "1" {
		t.Error("the old row must have a NULL word_target")
	}
}

// A library of 002 gets the two guide tables, and keeps all rows.
func TestMigrateFrom0002(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	db, err := sql.Open("sqlite", fileURI(path))
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"0001_init.sql", "0002_method.sql"} {
		script, err := migrations.ReadFile("migrations/" + name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(string(script)); err != nil {
			t.Fatal(err)
		}
	}
	_, err = db.Exec(`
		INSERT INTO sheets (id, lang, doc_json, word_target, created_at, updated_at) VALUES (1, 'ar', '{}', 500, 0, 0);
		INSERT INTO notes (sheet_id, target_kind, doc_json, created_at, updated_at) VALUES (1, 'essay', '{}', 0, 0);
		PRAGMA user_version = 2;`)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	s := open(t, path)
	if got := scalar(t, s, "PRAGMA user_version"); got != "4" {
		t.Errorf("user_version = %s", got)
	}
	for query, want := range map[string]string{
		"SELECT count(*) FROM sheets WHERE id = 1 AND word_target = 500": "1",
		"SELECT count(*) FROM notes WHERE sheet_id = 1":                  "1",
		"SELECT count(*) FROM guides":                                    "0",
		"SELECT count(*) FROM rebuilds":                                  "0",
		"SELECT count(*) FROM essay_versions":                            "0",
	} {
		if got := scalar(t, s, query); got != want {
			t.Errorf("%s = %s", query, got)
		}
	}
}

// A development build of 003 alone set version 4 without 0003. Its library gets the guide tables.
func TestMigrateFrom003Only(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	db, err := sql.Open("sqlite", fileURI(path))
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"0001_init.sql", "0002_method.sql", "0004_history_search.sql"} {
		script, err := migrations.ReadFile("migrations/" + name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(string(script)); err != nil {
			t.Fatal(err)
		}
	}
	_, err = db.Exec(`
		INSERT INTO sheets (id, lang, doc_json, created_at, updated_at) VALUES (1, 'ar', '{}', 0, 0);
		PRAGMA user_version = 4;`)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	// The second open shows that the step runs one time only.
	if err := open(t, path).DB.Close(); err != nil {
		t.Fatal(err)
	}
	s := open(t, path)
	for query, want := range map[string]string{
		"PRAGMA user_version":           "4",
		"SELECT count(*) FROM sheets":   "1",
		"SELECT count(*) FROM guides":   "0",
		"SELECT count(*) FROM rebuilds": "0",
	} {
		if got := scalar(t, s, query); got != want {
			t.Errorf("%s = %s", query, got)
		}
	}
}

func TestNotes(t *testing.T) {
	s := newStore(t)
	got := scalar(t, s, `SELECT group_concat(name || ' ' || type || ' ' || "notnull" || ' ' || pk || ' ' ||
		coalesce(dflt_value, '-'), '|') FROM pragma_table_info('notes')`)
	want := "id INTEGER 0 1 -|sheet_id INTEGER 1 0 -|target_kind TEXT 1 0 -|target_ref TEXT 0 0 -|" +
		"doc_json TEXT 1 0 -|plain_text TEXT 1 0 ''|revision INTEGER 1 0 0|" +
		"created_at INTEGER 1 0 -|updated_at INTEGER 1 0 -"
	if got != want {
		t.Errorf("columns = %q, want %q", got, want)
	}
	if _, err := s.DB.Exec(`INSERT INTO sheets (id, lang, doc_json, created_at, updated_at)
		VALUES (1, 'en', '{}', 0, 0)`); err != nil {
		t.Fatal(err)
	}
	insert := `INSERT INTO notes (sheet_id, target_kind, doc_json, created_at, updated_at) VALUES (?, ?, '{}', 0, 0)`
	for _, kind := range []string{"essay", "item", "sentence"} {
		if _, err := s.DB.Exec(insert, 1, kind); err != nil {
			t.Errorf("%s: %v", kind, err)
		}
	}
	if _, err := s.DB.Exec(insert, 1, "block"); err == nil {
		t.Error("target_kind 'block' must fail the CHECK")
	}
	if _, err := s.DB.Exec(insert, 2, "essay"); err == nil {
		t.Error("a note with no sheet must fail")
	}
	if _, err := s.DB.Exec("DELETE FROM sheets WHERE id = 1"); err != nil {
		t.Fatal(err)
	}
	if got := scalar(t, s, "SELECT count(*) FROM notes"); got != "0" {
		t.Errorf("notes must cascade, %s left", got)
	}
}

// A library of the version before 003 gets the 003 tables, and its rows stay.
// DeleteForever deletes the sheet row, so the cascade must remove each 003 row.
func TestMigrateHistorySearch(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	db, err := sql.Open("sqlite", fileURI(path))
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"0001_init.sql", "0002_method.sql"} {
		script, err := migrations.ReadFile("migrations/" + name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(string(script)); err != nil {
			t.Fatal(err)
		}
	}
	_, err = db.Exec(`
		INSERT INTO sheets (id, lang, doc_json, created_at, updated_at) VALUES (1, 'ar', '{}', 0, 0);
		PRAGMA user_version = 2;`)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}

	s := open(t, path)
	if got := scalar(t, s, "PRAGMA user_version"); got != "4" {
		t.Errorf("user_version = %s", got)
	}
	if got := scalar(t, s, "SELECT count(*) FROM sheets WHERE id = 1"); got != "1" {
		t.Error("the old row must stay")
	}

	version := `INSERT INTO essay_versions (sheet_id, created_at, origin, format, title, topic, lang,
		doc_json, word_count, char_count, notes_json) VALUES (?, 0, ?, 1, '', '', ?, '{}', 0, 0, '[]')`
	exec := func(query string, args ...any) {
		t.Helper()
		if _, err := s.DB.Exec(query, args...); err != nil {
			t.Fatal(err)
		}
	}
	exec(`INSERT INTO sheets (id, lang, doc_json, created_at, updated_at) VALUES (2, 'en', '{}', 0, 0)`)
	for _, sheet := range []int{1, 2} {
		exec(version, sheet, "writer", "ar")
		exec(`INSERT INTO search_rows (sheet_id, kind, pos, text, fold) VALUES (?, 'title', 0, 'Essay', 'essay')`, sheet)
		exec(`INSERT INTO search_sheets (sheet_id, indexed_at, note_count, rule) VALUES (?, 0, 0, 1)`, sheet)
	}
	for _, c := range [][]any{{1, "timer", "ar"}, {1, "writer", "fr"}, {3, "writer", "ar"}} {
		if _, err := s.DB.Exec(version, c...); err == nil {
			t.Errorf("version %v must fail", c)
		}
	}
	if _, err := s.DB.Exec(`INSERT INTO search_rows (sheet_id, kind, pos, text, fold)
		VALUES (1, 'other', 0, '', '')`); err == nil {
		t.Error("kind 'other' must fail the CHECK")
	}

	matches := func(word string) string {
		t.Helper()
		return scalar(t, s, "SELECT count(*) FROM search_fts WHERE search_fts MATCH '"+word+"'")
	}
	// The trigram tokenizer finds a match inside a word.
	if got := matches("ssa"); got != "2" {
		t.Errorf("matches after insert = %s", got)
	}
	exec(`UPDATE search_rows SET fold = 'topic' WHERE sheet_id = 2`)
	if got, updated := matches("ssa"), matches("opi"); got != "1" || updated != "1" {
		t.Errorf("matches after update = %s and %s", got, updated)
	}

	exec(`DELETE FROM sheets WHERE id = 1`)
	for _, table := range []string{"essay_versions", "search_rows", "search_sheets"} {
		if got := scalar(t, s, "SELECT count(*) FROM "+table+" WHERE sheet_id = 1"); got != "0" {
			t.Errorf("%s must cascade, %s left", table, got)
		}
	}
	if got := matches("ssa"); got != "0" {
		t.Errorf("FTS rows must go with the sheet, %s left", got)
	}
	// The check fails when the FTS table and search_rows differ.
	exec(`INSERT INTO search_fts (search_fts, rank) VALUES ('integrity-check', 1)`)
}

// files gives the name and the content of each file in dir.
func files(t *testing.T, dir string) map[string]string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, entry := range entries {
		data, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			t.Fatal(err)
		}
		got[entry.Name()] = string(data)
	}
	return got
}

// The library has one holder, and no shared-memory index (009 research R12).
func TestExclusiveLocking(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	// The first pass makes the library. The second pass opens it again.
	for _, pass := range []string{"new library", "present library"} {
		s, err := Open(path)
		if err != nil {
			t.Fatalf("%s: %v", pass, err)
		}
		if _, err := s.DB.Exec(`INSERT OR REPLACE INTO settings VALUES ('ui.theme', '"dark"')`); err != nil {
			t.Fatal(err)
		}
		if got := scalar(t, s, "PRAGMA locking_mode"); got != "exclusive" {
			t.Errorf("%s: locking_mode = %s", pass, got)
		}
		if second, err := Open(path); err == nil {
			second.Close()
			t.Errorf("%s: a second Open must fail", pass)
		}
		if _, err := os.Stat(path + "-shm"); !os.IsNotExist(err) {
			t.Errorf("%s: library.db-shm exists: %v", pass, err)
		}
		if err := s.Close(); err != nil {
			t.Fatal(err)
		}
	}
}

// The read-only helper changes no file of the library, and makes no file (009 research R5).
func TestOpenReadOnly(t *testing.T) {
	const insert = `INSERT INTO settings VALUES ('ui.theme', '"dark"')`
	theme := func(t *testing.T, path string) {
		t.Helper()
		db, err := OpenReadOnly(path)
		if err != nil {
			t.Fatal(err)
		}
		defer db.Close()
		var value string
		if err := db.QueryRow(`SELECT value FROM settings WHERE key = 'ui.theme'`).Scan(&value); err != nil || value != `"dark"` {
			t.Fatalf("value = %q, %v", value, err)
		}
		if _, err := db.Exec(`DELETE FROM settings`); err == nil {
			t.Error("a write must fail")
		}
	}
	unchanged := func(t *testing.T, dir string, before map[string]string) {
		t.Helper()
		after := files(t, dir)
		for name, content := range after {
			if old, ok := before[name]; !ok {
				t.Errorf("new file %s", name)
			} else if old != content && name != "library.db-shm" {
				t.Errorf("%s changed", name)
			}
		}
		if len(after) != len(before) {
			t.Errorf("files = %d, before = %d", len(after), len(before))
		}
	}

	t.Run("closed library", func(t *testing.T) {
		dir := filepath.Join(t.TempDir(), "a ?#%20 مجلد")
		if runtime.GOOS == "windows" {
			dir = filepath.Join(t.TempDir(), "a #%20 مجلد")
		}
		path := filepath.Join(dir, "library.db")
		s := open(t, path)
		if _, err := s.DB.Exec(insert); err != nil {
			t.Fatal(err)
		}
		s.Close()
		before := files(t, dir)
		theme(t, path)
		unchanged(t, dir, before)
	})

	// An older version holds the library in the normal WAL mode. The value is only in the WAL.
	t.Run("open in the normal WAL mode", func(t *testing.T) {
		dir := t.TempDir()
		path := filepath.Join(dir, "library.db")
		held, err := sql.Open("sqlite", "file:"+filepath.ToSlash(path)+"?_pragma=journal_mode(WAL)")
		if err != nil {
			t.Fatal(err)
		}
		defer held.Close()
		held.SetMaxOpenConns(1)
		for _, query := range []string{`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`, insert} {
			if _, err := held.Exec(query); err != nil {
				t.Fatal(err)
			}
		}
		before := files(t, dir)
		theme(t, path)
		unchanged(t, dir, before)
	})

	t.Run("no library", func(t *testing.T) {
		dir := t.TempDir()
		if db, err := OpenReadOnly(filepath.Join(dir, "library.db")); err == nil {
			db.Close()
			t.Fatal("want an error")
		}
		if got := files(t, dir); len(got) != 0 {
			t.Errorf("files = %d, want none", len(got))
		}
	})
}
