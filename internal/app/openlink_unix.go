//go:build !windows

package app

import "os/exec"

// openPath gives a link to the default browser, or a folder to the file manager.
func openPath(target string) error {
	// The target is one argument, and no shell reads it.
	cmd := exec.Command("xdg-open", target)
	if err := cmd.Start(); err != nil {
		return err
	}
	// xdg-open can run as long as the program that it starts. Do not wait for it here.
	go func() { _ = cmd.Wait() }()
	return nil
}
