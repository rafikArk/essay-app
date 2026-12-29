package app

import (
	"errors"
	"path/filepath"
)

// DataDir gives the folder of the default library: %LOCALAPPDATA%\essayapp.
func DataDir(getenv func(string) string) (string, error) {
	return inBase(getenv, "essayapp")
}

// AppDir gives the folder of the app record: %LOCALAPPDATA%\essayapp-app.
// It is not in a library (009 research R2).
func AppDir(getenv func(string) string) (string, error) {
	return inBase(getenv, "essayapp-app")
}

// inBase gives the folder name in the base folder of the user data.
func inBase(getenv func(string) string, name string) (string, error) {
	base := getenv("LOCALAPPDATA")
	if !filepath.IsAbs(base) {
		return "", errors.New("LOCALAPPDATA is not set")
	}
	return filepath.Join(base, name), nil
}
