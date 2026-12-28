package app

import (
	"os"
	"strings"
)

// Launch starts a new copy of the app with args, apart from this window (009 research R8).
// The window does not wait for it and does not read its exit code.
func Launch(args []string) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	return startDetached(launchArgv(exe, args))
}

// launchArgv gives the program and its arguments. After an update replaces the program file,
// Linux adds " (deleted)" to its path.
func launchArgv(exe string, args []string) []string {
	return append([]string{strings.TrimSuffix(exe, " (deleted)")}, args...)
}
