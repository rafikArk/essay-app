package libraries

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"syscall"

	"essayapp/internal/apperr"
)

// The arguments of the command line (contracts/cli.md).
const (
	argLibrary       = "--library"
	argCreate        = "--create"
	argNoticeMissing = "--notice-missing"
	argNoticeFailed  = "--notice-failed"
	argNoticeReason  = "--notice-reason"
)

// The kinds of a start notice.
const (
	NoticeLastMissing = "lastMissing"
	NoticeLastFailed  = "lastFailed"
)

// Args are the arguments of the writer.
type Args struct {
	Library string
	Create  bool // only with Library
}

// ParseArgs reads --library and --create. It ignores other arguments, so that a desktop
// launcher that adds arguments does not stop the app.
func ParseArgs(argv []string) (Args, error) {
	var out Args
	for i := 0; i < len(argv); i++ {
		name, value, joined := strings.Cut(argv[i], "=")
		switch {
		case name == argLibrary:
			if !joined && i+1 < len(argv) && !strings.HasPrefix(argv[i+1], "--") {
				i++
				value = argv[i]
			}
			if value == "" {
				return Args{}, apperr.New(apperr.InvalidInput, argLibrary+" needs a folder")
			}
			out.Library = value
		case argv[i] == argCreate:
			out.Create = true
		case argv[i] == argNoticeMissing || argv[i] == argNoticeFailed || argv[i] == argNoticeReason:
			i++ // The value of a notice argument can look like an argument.
		}
	}
	if out.Library == "" {
		out.Create = false
	}
	return out, nil
}

// StartNotice tells why the app did not open the last library (009 research R19).
type StartNotice struct {
	Kind   string `json:"kind"` // "", NoticeLastMissing, or NoticeLastFailed
	Name   string `json:"name"`
	Folder string `json:"folder"`
	Reason string `json:"reason"`
}

// Start is the library that a start opens.
type Start struct {
	Folder string
	Create bool // make the library if the folder has none
	Ask    bool // ask the writer before the app makes the library
	Notice StartNotice
	Err    error // the start cannot open the folder, and must make nothing

	fromLast bool
}

// HasLibrary tells that the folder holds a library. An error other than "not there" counts as
// a library, so that the open gives the reason.
func HasLibrary(folder string) bool {
	info, err := os.Stat(filepath.Join(folder, "library.db"))
	if err != nil {
		return !errors.Is(err, fs.ErrNotExist) && !errors.Is(err, syscall.ENOTDIR)
	}
	return info.Mode().IsRegular()
}

// ResolveStart gives the start choice of contracts/cli.md. rec can be nil. has tells that a
// folder holds a library. It changes nothing.
func ResolveStart(args Args, rec *Record, defaultDir string, has func(string) bool) Start {
	// The default library belongs to the app, so no question shows for it.
	standard := Start{Folder: defaultDir, Create: true}
	if args.Library != "" {
		folder := canonicalOrClean(args.Library)
		if sameFolder(folder, defaultDir) {
			return standard
		}
		if err := checkFolder(folder); err != nil {
			return Start{Folder: folder, Err: err}
		}
		return Start{Folder: folder, Create: args.Create, Ask: !args.Create && !has(folder)}
	}
	if rec == nil {
		return standard
	}
	last := rec.Last()
	if last == "" {
		return standard
	}
	folder := canonicalOrClean(last)
	if sameFolder(folder, defaultDir) {
		return standard
	}
	if !has(folder) {
		standard.Notice = notice(NoticeLastMissing, folder, "")
		return standard
	}
	return Start{Folder: folder, fromLast: true}
}

// Fallback gives the start after the open of s failed with an error other than the lock.
// Only the last library has one: the default library, with a notice.
func (s Start) Fallback(defaultDir string, cause error) (Start, bool) {
	if !s.fromLast {
		return s, false
	}
	return Start{Folder: defaultDir, Create: true, Notice: notice(NoticeLastFailed, s.Folder, cause.Error())}, true
}

// checkFolder gives the reason when folder is not there or is not a folder. Another error
// stays for the open.
func checkFolder(folder string) error {
	info, err := os.Stat(folder)
	switch {
	case errors.Is(err, fs.ErrNotExist) || errors.Is(err, syscall.ENOTDIR):
		return err
	case err == nil && !info.IsDir():
		return &fs.PathError{Op: "open", Path: folder, Err: syscall.ENOTDIR}
	}
	return nil
}

func notice(kind, folder, reason string) StartNotice {
	return StartNotice{Kind: kind, Name: filepath.Base(folder), Folder: folder, Reason: reason}
}

// NoticeArgs gives the arguments that pass n to the window of the default library
// (contracts/cli.md "Notice hand-off").
func NoticeArgs(n StartNotice) []string {
	switch n.Kind {
	case NoticeLastMissing:
		return []string{argNoticeMissing, n.Folder}
	case NoticeLastFailed:
		return []string{argNoticeFailed, n.Folder, argNoticeReason, n.Reason}
	}
	return nil
}

// ParseNotice reads the arguments of NoticeArgs. With none, the kind is "".
func ParseNotice(argv []string) StartNotice {
	var kind, folder, reason string
	for i := 0; i+1 < len(argv); i++ {
		switch argv[i] {
		case argNoticeMissing:
			kind, folder = NoticeLastMissing, argv[i+1]
		case argNoticeFailed:
			kind, folder = NoticeLastFailed, argv[i+1]
		case argNoticeReason:
			reason = argv[i+1]
		case argLibrary:
		default:
			continue
		}
		i++
	}
	if kind == "" {
		return StartNotice{}
	}
	return notice(kind, folder, reason)
}
