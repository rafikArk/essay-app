//go:build !windows

package app

import (
	"os/exec"
	"syscall"
)

// startDetached starts argv in a new session. No shell reads it.
func startDetached(argv []string) error {
	cmd := exec.Command(argv[0], argv[1:]...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true}
	if err := cmd.Start(); err != nil {
		return err
	}
	// Wait takes the exit status, so that no zombie process stays.
	go func() { _ = cmd.Wait() }()
	return nil
}
