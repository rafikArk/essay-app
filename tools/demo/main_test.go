package main

import (
	"bytes"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"essayapp/internal/app"
)

// commandEnv makes the test binary run as the command.
const commandEnv = "ESSAYAPP_DEMO_TEST_COMMAND"

func TestMain(m *testing.M) {
	if os.Getenv(commandEnv) != "" {
		main()
		os.Exit(0)
	}
	os.Exit(m.Run())
}

// command runs the command in its own process, as run.sh does.
func command(t *testing.T, args ...string) (stdout, stderr string, code int) {
	t.Helper()
	var out, errs bytes.Buffer
	cmd := exec.Command(os.Args[0], args...)
	cmd.Env = append(os.Environ(), commandEnv+"=1")
	cmd.Stdout, cmd.Stderr = &out, &errs
	err := cmd.Run()
	var exit *exec.ExitError
	if err != nil && !errors.As(err, &exit) {
		t.Fatal(err)
	}
	return out.String(), errs.String(), cmd.ProcessState.ExitCode()
}

func TestCommandEndToEnd(t *testing.T) {
	out := t.TempDir()
	args := []string{"-out", out, "-ui", "ar", "-content", "testdata"}
	stdout, stderr, code := command(t, args...)
	data := filepath.Join(out, "data", "essayapp")
	samples := filepath.Join(out, "samples")
	if want := "Demo library: " + data + ". Samples: " + samples + ".\n"; code != 0 || stdout != want {
		t.Fatalf("exit %d, output %q, want %q; %s", code, stdout, want, stderr)
	}

	lib, err := app.OpenLibrary(data)
	if err != nil {
		t.Fatal(err)
	}
	// Each row is one part of the content. The fixture has both languages.
	for _, c := range []struct {
		name, query string
		want        int
	}{
		{"groups", `SELECT count(*) FROM groups`, 4},
		{"essays", `SELECT count(*) FROM sheets`, 10},
		{"essays in the trash", `SELECT count(*) FROM sheets WHERE trashed_at IS NOT NULL`, 2},
		{"starred essays", `SELECT count(*) FROM sheets WHERE starred = 1`, 2},
		{"word targets", `SELECT count(*) FROM sheets WHERE word_target = 900`, 2},
		{"outlines", `SELECT count(*) FROM sheets WHERE json_array_length(doc_json, '$.attrs.outline') = 2`, 2},
		{"set-aside", `SELECT count(*) FROM sheets WHERE json_array_length(doc_json, '$.attrs.setAside') = 1`, 2},
		{"notes", `SELECT count(*) FROM notes`, 6},
		{"versions", `SELECT count(*) FROM essay_versions`, 4},
		{"guides", `SELECT count(*) FROM guides WHERE enabled = 1 AND current_step = 5`, 2},
	} {
		var n int
		if err := lib.Store.DB.QueryRow(c.query).Scan(&n); err != nil {
			t.Errorf("%s: %v", c.name, err)
		} else if n != c.want {
			t.Errorf("%s: %d, want %d", c.name, n, c.want)
		}
	}
	got := readSettings(t, lib)
	if got.Language != "ar" || !got.GuideIntroSeen || got.TourDemo == nil ||
		got.TourDemo.SamplesDir != samples || len(got.TourDemo.Langs) != 2 {
		t.Errorf("settings: %+v %+v", got, got.TourDemo)
	}
	if err := lib.Close(); err != nil {
		t.Fatal(err)
	}

	// A second run must not change the library.
	database := filepath.Join(data, "library.db")
	before, err := os.ReadFile(database)
	if err != nil {
		t.Fatal(err)
	}
	stdout, stderr, code = command(t, args...)
	if code != 1 || stdout != "" || !strings.Contains(stderr, "exists") {
		t.Errorf("second run: exit %d, output %q, %q", code, stdout, stderr)
	}
	if after, err := os.ReadFile(database); err != nil || !bytes.Equal(before, after) {
		t.Errorf("the second run changed the library: %v", err)
	}
}
