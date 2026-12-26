// Package app holds the bound App struct and the start of the library.
package app

import (
	"context"
	"errors"
	"path/filepath"
	"sync/atomic"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"essayapp/internal/platform/lock"
	"essayapp/internal/store"
)

// Version is the application version.
const Version = "0.1.0"

const databaseName = "library.db"

// DataDir gives the folder of the library: $XDG_DATA_HOME/essayapp/.
// The default base folder is ~/.local/share.
func DataDir(getenv func(string) string) (string, error) {
	base := getenv("XDG_DATA_HOME")
	if !filepath.IsAbs(base) {
		home := getenv("HOME")
		if !filepath.IsAbs(home) {
			return "", errors.New("HOME is not set")
		}
		base = filepath.Join(home, ".local", "share")
	}
	return filepath.Join(base, "essayapp"), nil
}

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
	Version     string `json:"version"`
	LibraryPath string `json:"libraryPath"`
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
		runtime.WindowUnminimise(*ctx) // gtk_window_present
		runtime.Show(*ctx)
	}
}

// Info gives the version and the library path.
func (a *App) Info() Info {
	return Info{Version: Version, LibraryPath: filepath.Join(a.dataDir, databaseName)}
}

// SetWindowTitle sets the title of the window.
func (a *App) SetWindowTitle(title string) {
	if ctx := a.ctx.Load(); ctx != nil {
		a.setTitle(*ctx, title)
	}
}
