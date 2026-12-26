package app

import (
	"errors"
	"runtime"
	"syscall"

	"golang.org/x/sys/windows"
)

// openInBrowser gives the link to the default browser. No shell reads it.
func openInBrowser(link string) error {
	verb, err := windows.UTF16PtrFromString("open")
	if err != nil {
		return err
	}
	file, err := windows.UTF16PtrFromString(link)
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
