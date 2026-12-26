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
