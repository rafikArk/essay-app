package app

import "testing"

func TestOpenLinkRefuses(t *testing.T) {
	checkNoOpener := guardOpener(t)
	for _, link := range []string{
		"", "-h", "--version", "-http://[::1]/",
		"file://[::1]/etc/passwd", "javascript:alert(1)", "mailto:a@[::1]", "ftp://[::1]/",
		"http://example.com/", "http://127.0.0.1/", "http://[example.com]/", "http:[::1]",
		"http://[::1]/\n",
		`http://[::1]/" --flag="`, `http://[::1]/"`, "http://[::1]/a b", "http://[::1]/\u0085",
	} {
		if err := New(t.TempDir()).OpenLink(link); err == nil {
			t.Errorf("OpenLink(%q) = nil, want an error", link)
		}
	}
	checkNoOpener()
}
