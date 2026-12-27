// Package apperr holds the error form that the frontend reads (contracts/go-bindings.md).
package apperr

import (
	"errors"

	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"
)

// Code names the kind of an error. The interface shows one localized text for each code.
type Code string

const (
	NotFound     Code = "not_found"
	InvalidInput Code = "invalid_input"
	ReadOnly     Code = "read_only"
	Conflict     Code = "conflict"
	StorageFull  Code = "storage_full"
	Storage      Code = "storage"
	ExportWrite  Code = "export_write"
	ExportPDF    Code = "export_pdf"

	// The import of one file fails with one of these codes (004 data-model).
	Unreadable          Code = "unreadable"
	Empty               Code = "empty"
	TooLarge            Code = "too_large"
	UnsupportedType     Code = "unsupported_type"
	UnsupportedEncoding Code = "unsupported_encoding"
	NotDOCX             Code = "not_docx"
	ProtectedOrOld      Code = "protected_or_old"
	Damaged             Code = "damaged"
)

// Error is an application error.
type Error struct {
	Code   Code
	Detail string
	cause  error
}

func (e *Error) Error() string { return "ESSAY:" + string(e.Code) + ":" + e.Detail }

// Unwrap returns the error that caused e, or nil.
func (e *Error) Unwrap() error { return e.cause }

// New returns an Error with no cause.
func New(code Code, detail string) *Error { return &Error{Code: code, Detail: detail} }

// From converts a database or file error to an Error.
// It returns an Error in the chain unchanged, and nil for nil.
func From(err error) error {
	if err == nil {
		return nil
	}
	var app *Error
	if errors.As(err, &app) {
		return app
	}
	code := Storage
	var se *sqlite.Error
	// The low byte is the primary result code.
	if errors.As(err, &se) && se.Code()&0xff == sqlite3.SQLITE_FULL {
		code = StorageFull
	}
	return &Error{Code: code, Detail: err.Error(), cause: err}
}
