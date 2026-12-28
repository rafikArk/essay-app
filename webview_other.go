//go:build !windows

package main

// webviewPath is for Windows only. WebKitGTK writes nothing in the app folder.
func webviewPath(string) (path string, release func()) { return "", func() {} }
