package main

import (
	"io"
	"os"
	"path/filepath"
	"testing"

	"essayapp/internal/app"
	"essayapp/internal/doc"
	"essayapp/internal/settings"
)

// readSettings gives the settings of the library, as the app reads them.
func readSettings(t *testing.T, lib *app.Library) settings.Settings {
	t.Helper()
	s := settings.NewService(os.Getenv)
	settings.Attach(s, lib.Store)
	got, err := s.Get()
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func TestRunSettings(t *testing.T) {
	lib, res := demo(t)
	got := readSettings(t, lib)
	if got.Language != "system" || !got.GuideIntroSeen {
		t.Errorf("language %q, guideIntroSeen %v", got.Language, got.GuideIntroSeen)
	}
	if got.TourDemo == nil {
		t.Fatal("no tour.demo")
	}
	// The command ran with -out, so the samples are next to the data folder.
	out := filepath.Dir(os.Getenv("XDG_DATA_HOME"))
	if want := filepath.Join(out, "samples"); got.TourDemo.SamplesDir != want || res.SamplesDir != want {
		t.Errorf("samplesDir %q, result %q, want %q", got.TourDemo.SamplesDir, res.SamplesDir, want)
	}
	for _, lang := range langs {
		m, err := loadManifest("testdata/" + lang)
		if err != nil {
			t.Fatal(err)
		}
		set := got.TourDemo.Langs[lang]
		for key, id := range map[string]int64{
			"writing": set.Writing, "method": set.Method, "history": set.History, "guide": set.Guide,
		} {
			if id != res.IDs[lang][key] || id == 0 {
				t.Errorf("%s %s: id %d, want %d", lang, key, id, res.IDs[lang][key])
			}
		}
		if set.SearchWord != m.SearchWord {
			t.Errorf("%s: searchWord %q", lang, set.SearchWord)
		}
		root, err := doc.Parse(sheet(t, lib, set.Method).DocJSON)
		if err != nil {
			t.Fatal(err)
		}
		if text := marked(root, set.RewriteRef); text != essay(&m, "method").Versions[0].Sentence {
			t.Errorf("%s: rewriteRef marks %q", lang, text)
		}
	}
}

func TestRunInterfaceLanguage(t *testing.T) {
	for _, ui := range []string{"en", "ar"} {
		keepEnv(t)
		out := t.TempDir()
		if _, err := run([]string{"-out", out, "-ui", ui, "-content", "testdata"}, io.Discard, io.Discard); err != nil {
			t.Fatal(err)
		}
		lib, err := app.OpenLibrary(filepath.Join(out, "data", "essayapp"))
		if err != nil {
			t.Fatal(err)
		}
		if got := readSettings(t, lib).Language; got != ui {
			t.Errorf("language %q, want %q", got, ui)
		}
		lib.Close()
	}
}
