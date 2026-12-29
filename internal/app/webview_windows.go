package app

import (
	"errors"
	"path/filepath"
	"strconv"

	"essayapp/internal/platform/lock"
)

// WebviewSlot gives the first free WebView2 user data folder in the app folder, so that no
// library holds browser data and no two windows share a browser process (009 research R11).
// The process holds the slot until release, which the caller must keep for that time.
func WebviewSlot(appDir string) (path string, release func(), err error) {
	base := filepath.Join(appDir, "webview2")
	for n := 0; ; n++ {
		slot := filepath.Join(base, strconv.Itoa(n))
		held, err := lock.Acquire(slot + ".lock")
		if errors.Is(err, lock.ErrLocked) {
			continue
		}
		if err != nil {
			return "", nil, err
		}
		return slot, func() { _ = held.Release() }, nil
	}
}
