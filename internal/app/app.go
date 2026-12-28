// Package app holds the bound App struct and the start of the library.
package app

import (
	"context"
	"errors"
	"path/filepath"
	goruntime "runtime"
	"sync/atomic"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/platform/lock"
	"essayapp/internal/store"
)

// Version is the application version.
const Version = "0.1.1"

const databaseName = "library.db"

// Library is the open store and the lock that protects it.
type Library struct {
	Store *store.Store
	lock  *lock.Lock
}

// OpenLibrary takes the lock first. If the lock fails, it does not open the database.
func OpenLibrary(dataDir string) (*Library, error) {
	path := filepath.Join(dataDir, databaseName)
	l, err := lock.Acquire(path + ".lock")
	if err != nil {
		return nil, err
	}
	st, err := store.Open(path)
	if err != nil {
		l.Release()
		return nil, err
	}
	return &Library{Store: st, lock: l}, nil
}

// Close closes the store, and then releases the lock.
func (l *Library) Close() error {
	return errors.Join(l.Store.Close(), l.lock.Release())
}

// Info is the data of the About dialog.
type Info struct {
	Version       string `json:"version"`
	LibraryPath   string `json:"libraryPath"` // the database file
	LibraryName   string `json:"libraryName"`
	LibraryFolder string `json:"libraryFolder"`
}

// App is the bound application API.
type App struct {
	dataDir  string
	setTitle func(context.Context, string)
	// Wails runs the startup hook in its own goroutine.
	ctx atomic.Pointer[context.Context]

	close closeState
	emit  func(context.Context, string, ...interface{})
	quit  func(context.Context)
	// after starts a timer and gives the function that stops it.
	after func(time.Duration, func()) (stop func())
}

// New makes the App for the library in dataDir.
func New(dataDir string) *App {
	return &App{
		dataDir:  dataDir,
		setTitle: runtime.WindowSetTitle,
		emit:     runtime.EventsEmit,
		quit:     runtime.Quit,
		after: func(d time.Duration, f func()) func() {
			timer := time.AfterFunc(d, f)
			return func() { timer.Stop() }
		},
	}
}

// Startup keeps the Wails context. The runtime calls need it.
// It is not a method, because Wails binds each exported method.
func Startup(a *App, ctx context.Context) { a.ctx.Store(&ctx) }

// Focus brings the window of a to the front.
func Focus(a *App) {
	if ctx := a.ctx.Load(); ctx != nil {
		// On Windows, unminimise also shrinks a maximized window.
		// On Linux, it is gtk_window_present. raise then moves the window to the front on X11.
		if goruntime.GOOS != "windows" || runtime.WindowIsMinimised(*ctx) {
			runtime.WindowUnminimise(*ctx)
		}
		runtime.Show(*ctx)
		raise()
	}
}

// Info gives the version and the library of this window.
func (a *App) Info() Info {
	return Info{
		Version:       Version,
		LibraryPath:   filepath.Join(a.dataDir, databaseName),
		LibraryName:   a.libraryName(),
		LibraryFolder: a.dataDir,
	}
}

// libraryName is the name of the library folder.
func (a *App) libraryName() string { return filepath.Base(a.dataDir) }

// isolate keeps the direction of one part from the text around it (FSI and PDI).
func isolate(part string) string { return "\u2068" + part + "\u2069" }

// SetWindowTitle sets the title of the window: the title and then the library name.
func (a *App) SetWindowTitle(title string) {
	if ctx := a.ctx.Load(); ctx != nil {
		a.setTitle(*ctx, isolate(title)+" — "+isolate(a.libraryName()))
	}
}
