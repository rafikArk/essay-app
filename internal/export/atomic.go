package exporter

import (
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"

	"essayapp/internal/apperr"
)

// WriteFile writes a file through a temporary file in the same folder (research R12).
// On an error, the earlier file stays unchanged and no temporary file stays.
func WriteFile(path string, write func(io.Writer) error) error {
	if err := replace(path, write); err != nil {
		var app *apperr.Error
		switch {
		case errors.As(err, &app):
			return app
		case errors.Is(err, errDiskFull):
			return apperr.New(apperr.StorageFull, err.Error())
		}
		return apperr.New(apperr.ExportWrite, reason(err))
	}
	return nil
}

// reason drops the file names of an error. They name the temporary file, which the writer
// does not know.
func reason(err error) string {
	var onePath *fs.PathError
	var twoPaths *os.LinkError
	switch {
	case errors.As(err, &onePath):
		return onePath.Err.Error()
	case errors.As(err, &twoPaths):
		return twoPaths.Err.Error()
	}
	return err.Error()
}

func replace(path string, write func(io.Writer) error) (err error) {
	// A short part of the name keeps the temporary name below the limit of the file system.
	name := cutBytes(filepath.Base(path), maxName)
	f, err := os.CreateTemp(filepath.Dir(path), "."+name+".essayapp-tmp-*")
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			f.Close()
			os.Remove(f.Name())
		}
	}()
	// The temporary file is private. The result has the mode of the earlier file.
	mode := os.FileMode(0o644)
	if info, err := os.Stat(path); err == nil {
		mode = info.Mode().Perm()
	}
	if err = f.Chmod(mode); err != nil && !errors.Is(err, errors.ErrUnsupported) {
		return err
	}
	if err = write(f); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}
