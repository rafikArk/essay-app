package app

import (
	"errors"
	"path/filepath"
)

// DataDir gives the folder of the library: %LOCALAPPDATA%\essayapp.
func DataDir(getenv func(string) string) (string, error) {
	base := getenv("LOCALAPPDATA")
	if !filepath.IsAbs(base) {
		return "", errors.New("LOCALAPPDATA is not set")
	}
	return filepath.Join(base, "essayapp"), nil
}
