//go:build !windows

package app

import (
	"errors"
	"path/filepath"
)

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
