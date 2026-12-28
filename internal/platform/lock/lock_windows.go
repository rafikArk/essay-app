// Package lock keeps a second process away from the library file.
package lock

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"golang.org/x/sys/windows"
)

// ErrLocked tells that another holder has the lock.
var ErrLocked = errors.New("the library lock is in use")

// ErrUnsupported tells that the drive cannot lock files.
var ErrUnsupported = errors.New("the drive cannot lock files")

// mapError gives the error of this package for an error of LockFileEx.
func mapError(err error) error {
	if errors.Is(err, windows.ERROR_LOCK_VIOLATION) {
		return ErrLocked
	}
	for _, code := range []error{windows.ERROR_NOT_SUPPORTED, windows.ERROR_INVALID_FUNCTION} {
		if errors.Is(err, code) {
			return fmt.Errorf("%w: %w", ErrUnsupported, err)
		}
	}
	return err
}

// Lock is an exclusive LockFileEx lock on a file.
type Lock struct {
	file *os.File
}

// Acquire takes the lock on path. It does not wait.
// Windows releases the lock when the process ends.
func Acquire(path string) (*Lock, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	const flags = windows.LOCKFILE_EXCLUSIVE_LOCK | windows.LOCKFILE_FAIL_IMMEDIATELY
	err = windows.LockFileEx(windows.Handle(file.Fd()), flags, 0, 1, 0, new(windows.Overlapped))
	if err != nil {
		file.Close()
		return nil, mapError(err)
	}
	return &Lock{file: file}, nil
}

// Release gives up the lock. The file stays, so all processes lock the same file.
// The unlock is explicit, because Windows can delay the release of a closed file.
func (l *Lock) Release() error {
	err := windows.UnlockFileEx(windows.Handle(l.file.Fd()), 0, 1, 0, new(windows.Overlapped))
	return errors.Join(err, l.file.Close())
}
