package app

import (
	"os/exec"
	"syscall"

	"golang.org/x/sys/windows"
)

// asfwAny is ASFW_ANY: each process can take the foreground.
const asfwAny = 0xFFFFFFFF

var allowSetForegroundWindow = windows.NewLazySystemDLL("user32.dll").NewProc("AllowSetForegroundWindow")

// startDetached starts argv in a new process group. No shell reads it.
func startDetached(argv []string) error {
	// The new window can come to the front. A failure only leaves it behind this window.
	_, _, _ = allowSetForegroundWindow.Call(asfwAny)
	cmd := exec.Command(argv[0], argv[1:]...)
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NEW_PROCESS_GROUP}
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}
