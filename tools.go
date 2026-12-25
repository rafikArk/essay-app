//go:build tools

// This file keeps the pinned modules in go.mod until the code imports them.

package main

import (
	_ "github.com/wailsapp/wails/v2"
	_ "modernc.org/sqlite"
)
