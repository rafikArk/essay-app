//go:build !windows

package app

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// No shell reads the arguments.
func TestStartDetached(t *testing.T) {
	dir := t.TempDir()
	out := filepath.Join(dir, "out")
	exe := filepath.Join(dir, "fake")
	script := "#!/bin/sh\nprintf '%s\\n' \"$@\" > " + out + ".part\nmv " + out + ".part " + out + "\n"
	if err := os.WriteFile(exe, []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := startDetached([]string{exe, "--library", "/a b;$HOME"}); err != nil {
		t.Fatal(err)
	}
	var got []byte
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end); time.Sleep(10 * time.Millisecond) {
		if data, err := os.ReadFile(out); err == nil {
			got = data
			break
		}
	}
	if string(got) != "--library\n/a b;$HOME\n" {
		t.Fatalf("args = %q", got)
	}
	if err := startDetached([]string{filepath.Join(dir, "none")}); err == nil {
		t.Fatal("no error for a program that is not there")
	}
}
