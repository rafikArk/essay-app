//go:build !windows

package app

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// fakeOpener puts a false xdg-open alone in PATH, so that the real program cannot run.
// It gives the file that holds the argument count and the arguments.
func fakeOpener(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	out := filepath.Join(dir, "args")
	script := "#!/bin/sh\nprintf '%s\\n' \"$#\" \"$@\" > '" + out + ".tmp'\n" +
		"/bin/mv '" + out + ".tmp' '" + out + "'\n"
	if err := os.WriteFile(filepath.Join(dir, "xdg-open"), []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir)
	return out
}

func TestOpenLink(t *testing.T) {
	for _, link := range []string{
		"http://[::1]:8080/a",
		"https://[2001:db8::1]/a?q=1&r=$(x);y#z",
		"HTTP://[::1]/two%20words",
	} {
		t.Run(link, func(t *testing.T) {
			out := fakeOpener(t)
			if err := New(t.TempDir()).OpenLink(link); err != nil {
				t.Fatal(err)
			}
			var got []byte
			for end := time.Now().Add(5 * time.Second); got == nil && time.Now().Before(end); {
				time.Sleep(10 * time.Millisecond)
				got, _ = os.ReadFile(out)
			}
			if want := "1\n" + link + "\n"; string(got) != want {
				t.Errorf("arguments = %q, want %q", got, want)
			}
		})
	}
}

// guardOpener gives a check that fails if xdg-open ran.
func guardOpener(t *testing.T) func() {
	t.Helper()
	out := fakeOpener(t)
	return func() {
		time.Sleep(200 * time.Millisecond)
		if _, err := os.Stat(out); err == nil {
			t.Error("xdg-open ran")
		}
	}
}

func TestOpenPath(t *testing.T) {
	out := fakeOpener(t)
	folder := filepath.Join(t.TempDir(), "مكتبة $(x); two words")
	if err := OpenPath(folder); err != nil {
		t.Fatal(err)
	}
	var got []byte
	for end := time.Now().Add(5 * time.Second); got == nil && time.Now().Before(end); {
		time.Sleep(10 * time.Millisecond)
		got, _ = os.ReadFile(out)
	}
	if want := "1\n" + folder + "\n"; string(got) != want {
		t.Errorf("arguments = %q, want %q", got, want)
	}
}
