package libraries

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"syscall"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/apperr"
)

// The states of a library in the list (009 data-model).
const (
	StateOpen      = "open" // the library of this window
	StateAvailable = "available"
	StateNotFound  = "notFound"
)

// The kinds of a folder check.
const (
	KindLibrary   = "library"
	KindNoLibrary = "noLibrary"
	KindNotFound  = "notFound"
)

const (
	noticeEvent = "libraries:notice"
	// A network drive can hang on stat, and the menu must stay fast (009 research R16).
	statLimit = time.Second
)

// LibraryRef names one library.
type LibraryRef struct {
	Folder    string `json:"folder"`
	Name      string `json:"name"`
	IsDefault bool   `json:"isDefault"`
}

// LibraryItem is one library of the list.
type LibraryItem struct {
	Folder    string  `json:"folder"`
	Name      string  `json:"name"`
	IsDefault bool    `json:"isDefault"`
	State     string  `json:"state"`
	OpenedAt  *string `json:"openedAt"`
}

// LibraryList is the default library, the recent libraries, and the library of this window.
type LibraryList struct {
	Current LibraryRef    `json:"current"`
	Default LibraryItem   `json:"default"`
	Recent  []LibraryItem `json:"recent"` // newest first, without the default library
}

// FolderCheck tells what a folder holds.
type FolderCheck struct {
	Kind      string `json:"kind"`
	Folder    string `json:"folder"`
	Name      string `json:"name"`
	IsCurrent bool   `json:"isCurrent"`
}

// Launcher starts a new copy of the app with args. app.Launch is the one in the app.
type Launcher func(args []string) error

// Service is the bound libraries API.
type Service struct {
	rec        *Record // nil when app.json cannot be read
	current    LibraryRef
	defaultDir string
	launch     Launcher
	open       func(path string) error
	ready      chan struct{}

	stat   func(string) (fs.FileInfo, error)
	dialog func(context.Context, runtime.OpenDialogOptions) (string, error)
	emit   func(context.Context, string, ...interface{})

	mu     sync.Mutex // guards ctx and notice
	ctx    context.Context
	notice StartNotice
}

// New makes the Service of the window that has the library current. rec can be nil.
// Its methods wait for Attach.
func New(rec *Record, current LibraryRef, defaultDir string, launch Launcher, notice StartNotice) *Service {
	return &Service{
		rec:        rec,
		current:    current,
		defaultDir: defaultDir,
		launch:     launch,
		notice:     notice,
		ready:      make(chan struct{}),
		stat:       os.Stat,
		dialog:     runtime.OpenDirectoryDialog,
		emit:       runtime.EventsEmit,
	}
}

// SetOpener gives the function that opens a folder in the file manager. Call it before
// Attach. It is not a method, because Wails binds each exported method.
func SetOpener(s *Service, open func(path string) error) { s.open = open }

// Attach gives the Wails context to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, ctx context.Context) {
	s.mu.Lock()
	s.ctx = ctx
	s.mu.Unlock()
	close(s.ready)
}

// ShowNotice stores the notice that another start passed to this window, and tells the
// frontend. It does not wait for Attach. It is not a method, because Wails binds each
// exported method.
func ShowNotice(s *Service, n StartNotice) {
	if n.Kind == "" {
		return
	}
	s.mu.Lock()
	s.notice = n
	ctx := s.ctx
	s.mu.Unlock()
	if ctx != nil {
		s.emit(ctx, noticeEvent, n)
	}
}

// StartNotice tells why the app did not open the last library. The kind is "" when there
// is no notice.
func (s *Service) StartNotice() StartNotice {
	<-s.ready
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.notice
}

// Current gives the library of this window.
func (s *Service) Current() LibraryRef {
	<-s.ready
	return s.current
}

// List gives the default library and the recent libraries. A missing folder is no error.
func (s *Service) List() (LibraryList, error) {
	<-s.ready
	var entries []Entry
	if s.rec != nil {
		entries = s.rec.Recent()
	}
	out := LibraryList{
		Current: s.current,
		Default: s.item(s.defaultDir),
		Recent:  []LibraryItem{},
	}
	for _, entry := range entries {
		var opened *string
		if !entry.OpenedAt.IsZero() {
			at := entry.OpenedAt.UTC().Format(time.RFC3339)
			opened = &at
		}
		if s.isDefault(entry.Folder) {
			out.Default.OpenedAt = opened
			continue
		}
		item := s.item(entry.Folder)
		item.OpenedAt = opened
		out.Recent = append(out.Recent, item)
	}
	s.check(out.Recent)
	return out, nil
}

// item gives the entry of folder. Its state is "available" until check finds no library.
func (s *Service) item(folder string) LibraryItem {
	item := LibraryItem{
		Folder:    folder,
		Name:      filepath.Base(folder),
		IsDefault: s.isDefault(folder),
		State:     StateAvailable,
	}
	if s.isCurrent(folder) {
		item.State = StateOpen
	}
	return item
}

// check looks for the library of each item at the same time. An item with no answer in
// statLimit is not found. A stat that hangs stays in its goroutine.
func (s *Service) check(items []LibraryItem) {
	found := make([]chan bool, len(items))
	for i, item := range items {
		found[i] = make(chan bool, 1)
		go func(out chan<- bool) {
			info, err := s.stat(filepath.Join(item.Folder, "library.db"))
			out <- err == nil && info.Mode().IsRegular()
		}(found[i])
	}
	limit := time.After(statLimit)
	late := false
	for i := range items {
		ok := false
		if late {
			select {
			case ok = <-found[i]:
			default:
			}
		} else {
			select {
			case ok = <-found[i]:
			case <-limit:
				late = true
			}
		}
		if !ok && items[i].State != StateOpen {
			items[i].State = StateNotFound
		}
	}
}

// ChooseFolder asks for a folder with the native dialog that has title. It gives "" when the writer
// cancels. With no start folder that exists, the dialog opens the user home folder.
func (s *Service) ChooseFolder(start, title string) (string, error) {
	<-s.ready
	if info, err := os.Stat(start); err != nil || !info.IsDir() {
		// With no home folder, the dialog picks its own start.
		start, _ = os.UserHomeDir()
	}
	folder, err := s.dialog(s.ctx, runtime.OpenDialogOptions{
		DefaultDirectory:     start,
		Title:                title,
		CanCreateDirectories: true,
	})
	if err != nil {
		return "", apperr.New(apperr.Storage, err.Error())
	}
	return folder, nil
}

// Inspect tells what folder holds. It changes nothing.
func (s *Service) Inspect(folder string) (FolderCheck, error) {
	<-s.ready
	if folder == "" {
		return FolderCheck{}, apperr.New(apperr.InvalidInput, "folder")
	}
	folder = canonicalOrClean(folder)
	out := FolderCheck{
		Kind:      KindNoLibrary,
		Folder:    folder,
		Name:      filepath.Base(folder),
		IsCurrent: s.isCurrent(folder),
	}
	switch {
	case checkFolder(folder) != nil:
		out.Kind = KindNotFound
	case HasLibrary(folder):
		out.Kind = KindLibrary
	}
	return out, nil
}

// Create makes a library folder in parent, and starts a new window that makes the library
// in it.
func (s *Service) Create(parent, name string) (LibraryRef, error) {
	<-s.ready
	if parent == "" {
		return LibraryRef{}, apperr.New(apperr.InvalidInput, "parent")
	}
	if err := CheckName(name); err != nil {
		return LibraryRef{}, err
	}
	parent = canonicalOrClean(parent)
	if info, err := os.Stat(parent); err != nil || !info.IsDir() {
		return LibraryRef{}, apperr.New(apperr.NotFound, "parent")
	}
	target := filepath.Join(parent, name)
	made, err := makeTarget(target)
	if err != nil {
		return LibraryRef{}, err
	}
	folder := canonicalOrClean(target)
	if err := s.start(folder, true); err != nil {
		if made {
			// Remove takes only an empty folder.
			_ = os.Remove(target)
		}
		return LibraryRef{}, err
	}
	return LibraryRef{Folder: folder, Name: name, IsDefault: s.isDefault(folder)}, nil
}

// makeTarget makes the folder of a new library. A folder that is there must be empty.
// made tells that this call made it.
func makeTarget(target string) (made bool, err error) {
	err = os.Mkdir(target, 0o700)
	if err == nil {
		return true, nil
	}
	if errors.Is(err, fs.ErrExist) {
		entries, readErr := os.ReadDir(target)
		switch {
		case readErr == nil && len(entries) == 0:
			return false, nil
		// A file, a link with no target, or a folder with files.
		case readErr == nil || errors.Is(readErr, syscall.ENOTDIR) || errors.Is(readErr, fs.ErrNotExist):
			return false, apperr.New(apperr.Conflict, "name")
		}
		err = readErr
	}
	return false, apperr.New(apperr.Storage, err.Error())
}

// Open starts a new window with the library in folder. With create, the writer confirmed
// that the app can make a library there. The library of this window needs no action.
func (s *Service) Open(folder string, create bool) error {
	<-s.ready
	if folder == "" {
		return apperr.New(apperr.InvalidInput, "folder")
	}
	folder = canonicalOrClean(folder)
	switch {
	case s.isCurrent(folder):
		return nil
	case s.isDefault(folder):
		// The default library belongs to the app, so no question shows for it.
		create = true
	case checkFolder(folder) != nil || (!create && !HasLibrary(folder)):
		return apperr.New(apperr.NotFound, "folder")
	}
	return s.start(folder, create)
}

// start runs a new copy of the app on folder (009 research R8).
func (s *Service) start(folder string, create bool) error {
	args := []string{argLibrary, folder}
	if create {
		args = append(args, argCreate)
	}
	if err := s.launch(args); err != nil {
		return apperr.New(apperr.Storage, err.Error())
	}
	return nil
}

// Remove takes folder out of the recent list. It changes no file in the folder.
func (s *Service) Remove(folder string) (LibraryList, error) {
	<-s.ready
	canon := canonicalOrClean(folder)
	if folder == "" || s.isDefault(canon) || s.isCurrent(canon) {
		return LibraryList{}, apperr.New(apperr.InvalidInput, "folder")
	}
	if s.rec == nil {
		return LibraryList{}, apperr.New(apperr.Storage, "no app record")
	}
	// The record also takes the given path: it can be a link now.
	if err := s.rec.Remove(folder); err != nil {
		return LibraryList{}, err
	}
	return s.List()
}

// ShowInFileManager opens the folder of this window's library (009 research R21).
func (s *Service) ShowInFileManager() error {
	<-s.ready
	if err := s.open(s.current.Folder); err != nil {
		return apperr.New(apperr.Storage, err.Error())
	}
	return nil
}

func (s *Service) isCurrent(folder string) bool { return sameFolder(folder, s.current.Folder) }

func (s *Service) isDefault(folder string) bool { return sameFolder(folder, s.defaultDir) }
