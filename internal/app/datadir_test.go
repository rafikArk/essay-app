//go:build !windows

package app

import "testing"

func TestDataDir(t *testing.T) {
	cases := []struct{ xdg, want string }{
		{"/data", "/data/essayapp"},
		{"", "/home/w/.local/share/essayapp"},
		// The XDG specification says to ignore a relative path.
		{"rel", "/home/w/.local/share/essayapp"},
	}
	for _, c := range cases {
		vars := map[string]string{"XDG_DATA_HOME": c.xdg, "HOME": "/home/w"}
		got, err := DataDir(func(key string) string { return vars[key] })
		if err != nil || got != c.want {
			t.Errorf("XDG_DATA_HOME=%q: got %q, %v", c.xdg, got, err)
		}
	}
	if _, err := DataDir(func(string) string { return "" }); err == nil {
		t.Error("no HOME: want an error")
	}
}
