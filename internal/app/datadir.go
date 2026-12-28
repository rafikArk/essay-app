//go:build !windows

package app

import (
	"errors"
	"path/filepath"
)

// DataDir gives the folder of the default library: $XDG_DATA_HOME/essayapp/.
// The default base folder is ~/.local/share.
func DataDir(getenv func(string) string) (string, error) {
	return inBase(getenv, "essayapp")
}

// AppDir gives the folder of the app record: $XDG_DATA_HOME/essayapp-app/.
// It is not in a library (009 research R2).
func AppDir(getenv func(string) string) (string, error) {
	return inBase(getenv, "essayapp-app")
}

// inBase gives the folder name in the base folder of the user data.
func inBase(getenv func(string) string, name string) (string, error) {
	base := getenv("XDG_DATA_HOME")
	if !filepath.IsAbs(base) {
		home := getenv("HOME")
		if !filepath.IsAbs(home) {
			return "", errors.New("HOME is not set")
		}
		base = filepath.Join(home, ".local", "share")
	}
	return filepath.Join(base, name), nil
}
