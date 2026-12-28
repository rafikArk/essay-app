//go:build !windows

// Package lock keeps a second process away from the library file.
package lock

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"syscall"
)

// ErrLocked tells that another holder has the lock.
var ErrLocked = errors.New("the library lock is in use")

// ErrUnsupported tells that the drive cannot lock files.
var ErrUnsupported = errors.New("the drive cannot lock files")

// mapError gives the error of this package for an error of flock.
func mapError(err error) error {
	if errors.Is(err, syscall.EWOULDBLOCK) {
		return ErrLocked
	}
	for _, code := range []error{syscall.ENOLCK, syscall.EOPNOTSUPP, syscall.ENOSYS, syscall.EINVAL} {
		if errors.Is(err, code) {
			return fmt.Errorf("%w: %w", ErrUnsupported, err)
		}
	}
	return err
}

// Lock is an exclusive flock on a file.
type Lock struct {
	file *os.File
}

// Acquire takes the lock on path. It does not wait.
// The kernel releases the lock when the process ends.
func Acquire(path string) (*Lock, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	if err := syscall.Flock(int(file.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		file.Close()
		return nil, mapError(err)
	}
	return &Lock{file: file}, nil
}

// Release gives up the lock. The file stays, so all processes lock the same file.
func (l *Lock) Release() error { return l.file.Close() }
