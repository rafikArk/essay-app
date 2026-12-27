package app

import "testing"

func TestDataDir(t *testing.T) {
	env := func(value string) func(string) string {
		return func(key string) string {
			return map[string]string{"LOCALAPPDATA": value}[key]
		}
	}
	const local = `C:\Users\w\AppData\Local`
	if got, err := DataDir(env(local)); err != nil || got != local+`\essayapp` {
		t.Errorf("got %q, %v", got, err)
	}
	for _, value := range []string{"", `AppData\Local`} {
		if got, err := DataDir(env(value)); err == nil {
			t.Errorf("LOCALAPPDATA=%q: got %q, want an error", value, got)
		}
	}
}

// Windows ignores XDG_DATA_HOME, so the data folder stays the default folder.
func TestInstanceIDWindowsPath(t *testing.T) {
	const def = `C:\Users\w\AppData\Local\essayapp`
	for _, dir := range []string{def, def + `\`, `C:/Users/w/AppData/Local/essayapp`} {
		if got := InstanceID(dir, def); got != "essayapp" {
			t.Errorf("%q: got %q", dir, got)
		}
	}
	if got := InstanceID(`D:\demo\essayapp`, def); len(got) != len("essayapp-12345678") {
		t.Errorf("other folder: got %q", got)
	}
}
