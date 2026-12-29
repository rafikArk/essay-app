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

// The app folder is next to the default library, also with the override (009 research R2).
func TestAppDir(t *testing.T) {
	for xdg, want := range map[string]string{
		"/data": "/data/essayapp-app",
		"":      "/home/w/.local/share/essayapp-app",
		"rel":   "/home/w/.local/share/essayapp-app",
	} {
		vars := map[string]string{"XDG_DATA_HOME": xdg, "HOME": "/home/w"}
		got, err := AppDir(func(key string) string { return vars[key] })
		if err != nil || got != want {
			t.Errorf("XDG_DATA_HOME=%q: got %q, %v", xdg, got, err)
		}
	}
	if _, err := AppDir(func(string) string { return "" }); err == nil {
		t.Error("no HOME: want an error")
	}
}
