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
		"HTTP://[::1]/two words",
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

func TestOpenLinkRefuses(t *testing.T) {
	out := fakeOpener(t)
	for _, link := range []string{
		"", "-h", "--version", "-http://[::1]/",
		"file://[::1]/etc/passwd", "javascript:alert(1)", "mailto:a@[::1]", "ftp://[::1]/",
		"http://example.com/", "http://127.0.0.1/", "http://[example.com]/", "http:[::1]",
		"http://[::1]/\n",
	} {
		if err := New(t.TempDir()).OpenLink(link); err == nil {
			t.Errorf("OpenLink(%q) = nil, want an error", link)
		}
	}
	time.Sleep(200 * time.Millisecond)
	if _, err := os.Stat(out); err == nil {
		t.Error("xdg-open ran")
	}
}
