package app

import (
	"reflect"
	"testing"
)

func TestLaunchArgv(t *testing.T) {
	args := []string{"--library", "/media/a b;c", "--create"}
	for exe, want := range map[string]string{
		"/usr/bin/essayapp":           "/usr/bin/essayapp",
		"/usr/bin/essayapp (deleted)": "/usr/bin/essayapp",
		"/opt/(deleted)/essayapp":     "/opt/(deleted)/essayapp",
	} {
		got := launchArgv(exe, args)
		if !reflect.DeepEqual(got, append([]string{want}, args...)) {
			t.Errorf("launchArgv(%q) = %q", exe, got)
		}
	}
}
