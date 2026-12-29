package app

import (
	"errors"
	"runtime"
	"syscall"

	"golang.org/x/sys/windows"
)

// openPath gives a link to the default browser, or a folder to the file manager.
// No shell reads it.
func openPath(target string) error {
	verb, err := windows.UTF16PtrFromString("open")
	if err != nil {
		return err
	}
	file, err := windows.UTF16PtrFromString(target)
	if err != nil {
		return err
	}
	// ShellExecute can use COM. COM belongs to one thread.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	err = windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED)
	// S_FALSE tells that COM already runs on this thread.
	if err != nil && !errors.Is(err, syscall.Errno(windows.S_FALSE)) {
		return err
	}
	defer windows.CoUninitialize()
	return windows.ShellExecute(0, verb, file, nil, nil, windows.SW_SHOWNORMAL)
}
