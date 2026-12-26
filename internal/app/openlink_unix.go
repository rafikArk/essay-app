//go:build !windows

package app

import "os/exec"

// openInBrowser gives the link to the default browser.
func openInBrowser(link string) error {
	// The link is one argument, and no shell reads it.
	cmd := exec.Command("xdg-open", link)
	if err := cmd.Start(); err != nil {
		return err
	}
	// xdg-open can run as long as the browser. Do not wait for it here.
	go func() { _ = cmd.Wait() }()
	return nil
}
