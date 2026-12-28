//go:build !linux

package app

// raise does nothing. On this system, the Wails runtime brings the window to the front.
func raise() {}
