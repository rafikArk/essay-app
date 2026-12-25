package apperr

import (
	"database/sql"
	"errors"
	"fmt"
	"path/filepath"
	"testing"
)

func TestErrorForm(t *testing.T) {
	codes := map[Code]string{
		NotFound:     "not_found",
		InvalidInput: "invalid_input",
		ReadOnly:     "read_only",
		Conflict:     "conflict",
		StorageFull:  "storage_full",
		Storage:      "storage",
	}
	for code, name := range codes {
		want := "ESSAY:" + name + ":sheet 7"
		if got := New(code, "sheet 7").Error(); got != want {
			t.Errorf("got %q, want %q", got, want)
		}
	}
}

func TestFrom(t *testing.T) {
	if From(nil) != nil {
		t.Error("From(nil) is not nil")
	}
	wrapped := fmt.Errorf("context: %w", New(Conflict, "stale"))
	if got := From(wrapped).Error(); got != "ESSAY:conflict:stale" {
		t.Errorf("an app error must pass through, got %q", got)
	}
	cause := errors.New("disk fault")
	got := From(cause)
	if got.Error() != "ESSAY:storage:disk fault" {
		t.Errorf("got %q", got)
	}
	if !errors.Is(got, cause) {
		t.Error("the cause is lost")
	}
}

func TestFromSQLiteFull(t *testing.T) {
	db, err := sql.Open("sqlite", filepath.Join(t.TempDir(), "full.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	db.SetMaxOpenConns(1)
	for _, q := range []string{"CREATE TABLE t (b BLOB)", "PRAGMA max_page_count = 4"} {
		if _, err := db.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	_, err = db.Exec("INSERT INTO t VALUES (zeroblob(1000000))")
	if err == nil {
		t.Fatal("the insert did not fail")
	}
	var e *Error
	if !errors.As(From(err), &e) || e.Code != StorageFull {
		t.Errorf("got %v, want storage_full", From(err))
	}
}
