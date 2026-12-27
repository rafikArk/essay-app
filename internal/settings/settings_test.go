package settings

import (
	"errors"
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

func env(vars map[string]string) func(string) string {
	return func(key string) string { return vars[key] }
}

func openStore(t *testing.T, path string) *store.Store {
	t.Helper()
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	// The tests read the settings as a later start does. internal/app tests the first start.
	st.Created = false
	t.Cleanup(func() { st.Close() })
	return st
}

func newService(t *testing.T, vars map[string]string) (*Service, *store.Store) {
	t.Helper()
	st := openStore(t, filepath.Join(t.TempDir(), "library.db"))
	s := NewService(env(vars))
	Attach(s, st)
	return s, st
}

func ptr[T any](v T) *T { return &v }

func get(t *testing.T, s *Service) Settings {
	t.Helper()
	got, err := s.Get()
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func defaults() Settings {
	return Settings{
		Language:         "system",
		ResolvedLanguage: "en",
		Theme:            "system",
		SystemScheme:     "unknown",
		Panes:            Panes{Library: true, SheetList: true},
		Scope:            Scope{Kind: "all"},
		Sort:             Sort{Field: "updated", Order: "desc"},
		Find:             FindOptions{IgnoreDiacritics: true},
	}
}

func TestDefaults(t *testing.T) {
	s, _ := newService(t, nil)
	if got := get(t, s); !reflect.DeepEqual(got, defaults()) {
		t.Fatalf("got %+v", got)
	}
}

func TestUpdateKeepsValues(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	st := openStore(t, path)
	s := NewService(env(nil))
	Attach(s, st)

	want := Settings{
		Language:         "ar",
		ResolvedLanguage: "ar",
		Theme:            "dark",
		SystemScheme:     "unknown",
		Panes:            Panes{Library: false, SheetList: true},
		LastSheetID:      ptr(int64(7)),
		Scope:            Scope{Kind: "group", GroupID: ptr(int64(3))},
		Sort:             Sort{Field: "name", Order: "asc"},
		Find:             FindOptions{MatchCase: true},
	}
	got, err := s.Update(SettingsPatch{
		Language:    ptr("ar"),
		Theme:       ptr("dark"),
		Panes:       &want.Panes,
		LastSheetID: want.LastSheetID,
		Scope:       &want.Scope,
		Sort:        &want.Sort,
		Find:        &want.Find,
	})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Update returned %+v", got)
	}

	st.Close()
	reopened := NewService(env(nil))
	Attach(reopened, openStore(t, path))
	if got := get(t, reopened); !reflect.DeepEqual(got, want) {
		t.Fatalf("after reopen: %+v", got)
	}
}

func TestNilFieldsStayUnchanged(t *testing.T) {
	s, _ := newService(t, nil)
	if _, err := s.Update(SettingsPatch{Theme: ptr("light"), LastSheetID: ptr(int64(4))}); err != nil {
		t.Fatal(err)
	}
	got, err := s.Update(SettingsPatch{Language: ptr("en")})
	if err != nil {
		t.Fatal(err)
	}
	if got.Theme != "light" || got.LastSheetID == nil || *got.LastSheetID != 4 {
		t.Fatalf("got %+v", got)
	}
}

func TestClearLastSheet(t *testing.T) {
	s, _ := newService(t, nil)
	if _, err := s.Update(SettingsPatch{LastSheetID: ptr(int64(4))}); err != nil {
		t.Fatal(err)
	}
	got, err := s.Update(SettingsPatch{ClearLastSheet: true})
	if err != nil {
		t.Fatal(err)
	}
	if got.LastSheetID != nil || get(t, s).LastSheetID != nil {
		t.Fatalf("lastSheetId = %v", *got.LastSheetID)
	}
}

func TestInvalidValues(t *testing.T) {
	cases := map[string]SettingsPatch{
		"language":             {Language: ptr("fr")},
		"theme":                {Theme: ptr("sepia")},
		"last sheet zero":      {LastSheetID: ptr(int64(0))},
		"set and clear":        {LastSheetID: ptr(int64(1)), ClearLastSheet: true},
		"scope kind":           {Scope: &Scope{Kind: "archive"}},
		"group without id":     {Scope: &Scope{Kind: "group"}},
		"group id zero":        {Scope: &Scope{Kind: "group", GroupID: ptr(int64(0))}},
		"id without group":     {Scope: &Scope{Kind: "all", GroupID: ptr(int64(1))}},
		"sort field":           {Sort: &Sort{Field: "size", Order: "asc"}},
		"sort order":           {Sort: &Sort{Field: "name", Order: "up"}},
		"one bad value of two": {Theme: ptr("dark"), Language: ptr("")},
	}
	for name, patch := range cases {
		t.Run(name, func(t *testing.T) {
			s, _ := newService(t, nil)
			_, err := s.Update(patch)
			var app *apperr.Error
			if !errors.As(err, &app) || app.Code != apperr.InvalidInput {
				t.Fatalf("got %v, want invalid_input", err)
			}
			if got := get(t, s); !reflect.DeepEqual(got, defaults()) {
				t.Fatalf("a rejected patch changed the settings: %+v", got)
			}
		})
	}
}

func TestReadIgnoresUnknownKeysAndBadValues(t *testing.T) {
	s, st := newService(t, nil)
	for key, value := range map[string]string{
		"goals.daily":    `500`,
		"ui.unknown":     `not json`,
		"ui.theme":       `"sepia"`,
		"ui.panes":       `{`,
		"ui.lastSheetId": `-2`,
		"ui.scope":       `{"kind":"group","groupId":null}`,
		"ui.sort":        `{"field":"size","order":"asc"}`,
		"ui.language":    `"en"`,
	} {
		if _, err := st.DB.Exec(`INSERT INTO settings (key, value) VALUES (?, ?)`, key, value); err != nil {
			t.Fatal(err)
		}
	}
	want := defaults()
	want.Language = "en"
	if got := get(t, s); !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v", got)
	}
}

// FR-005: LC_ALL, then LC_MESSAGES, then LANG.
func TestResolveLocale(t *testing.T) {
	cases := []struct {
		all, messages, lang, want string
	}{
		{"", "", "", "en"},
		{"", "", "ar_EG.UTF-8", "ar"},
		{"", "", "fr_FR.UTF-8", "en"},
		{"", "ar_SA.UTF-8", "en_US.UTF-8", "ar"},
		{"", "en_US.UTF-8", "ar_EG.UTF-8", "en"},
		{"en_US.UTF-8", "ar_EG.UTF-8", "ar_EG.UTF-8", "en"},
		{"ar", "en_US.UTF-8", "en_US.UTF-8", "ar"},
		{"C", "", "ar_EG.UTF-8", "en"},
	}
	for _, c := range cases {
		got := ResolveLocale(env(map[string]string{"LC_ALL": c.all, "LC_MESSAGES": c.messages, "LANG": c.lang}))
		if got != c.want {
			t.Errorf("%+v: got %q", c, got)
		}
	}
}

func TestLanguageSettingOverridesLocale(t *testing.T) {
	s, _ := newService(t, map[string]string{"LANG": "ar_EG.UTF-8"})
	if got := get(t, s); got.ResolvedLanguage != "ar" {
		t.Fatalf("system: %q", got.ResolvedLanguage)
	}
	got, err := s.Update(SettingsPatch{Language: ptr("en")})
	if err != nil {
		t.Fatal(err)
	}
	if got.ResolvedLanguage != "en" {
		t.Fatalf("en: %q", got.ResolvedLanguage)
	}
}

// The window can call Get before the store is open.
func TestCallsWaitForTheStore(t *testing.T) {
	st := openStore(t, filepath.Join(t.TempDir(), "library.db"))
	s := NewService(env(nil))
	done := make(chan error)
	go func() {
		_, err := s.Get()
		done <- err
	}()
	select {
	case err := <-done:
		t.Fatalf("Get returned before Attach: %v", err)
	case <-time.After(50 * time.Millisecond):
	}
	Attach(s, st)
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Get did not return after Attach")
	}
}

func TestSystemSchemeComesFromTheReader(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "library.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	s := NewService(func(string) string { return "" })
	SetSystemScheme(s, func() string { return "dark" })
	Attach(s, st)
	got, err := s.Get()
	if err != nil {
		t.Fatal(err)
	}
	if got.SystemScheme != "dark" {
		t.Fatalf("systemScheme: got %q", got.SystemScheme)
	}
}

func TestFindOptions(t *testing.T) {
	s, st := newService(t, nil)
	if got := get(t, s).Find; got != (FindOptions{MatchCase: false, IgnoreDiacritics: true}) {
		t.Errorf("defaults = %+v", got)
	}
	want := FindOptions{MatchCase: true, IgnoreDiacritics: false}
	got, err := s.Update(SettingsPatch{Find: &want})
	if err != nil || got.Find != want {
		t.Fatalf("update = %+v, %v", got.Find, err)
	}
	// Each option has its own key.
	for key, value := range map[string]string{"find.matchCase": "true", "find.ignoreDiacritics": "false"} {
		var stored string
		if err := st.DB.QueryRow(`SELECT value FROM settings WHERE key = ?`, key).Scan(&stored); err != nil {
			t.Fatal(err)
		}
		if stored != value {
			t.Errorf("%s = %s, want %s", key, stored, value)
		}
	}
	// A patch with no find options does not change them.
	if got, err := s.Update(SettingsPatch{Theme: ptr("dark")}); err != nil || got.Find != want {
		t.Errorf("after another patch = %+v, %v", got.Find, err)
	}
	// A bad value gives the default of that key only.
	if _, err := st.DB.Exec(`UPDATE settings SET value = '7' WHERE key = 'find.ignoreDiacritics'`); err != nil {
		t.Fatal(err)
	}
	if got := get(t, s).Find; got != (FindOptions{MatchCase: true, IgnoreDiacritics: true}) {
		t.Errorf("with a bad value = %+v", got)
	}
}

func TestGuideIntroSeen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "library.db")
	st := openStore(t, path)
	s := NewService(env(nil))
	Attach(s, st)
	if get(t, s).GuideIntroSeen {
		t.Error("the default is false")
	}
	got, err := s.Update(SettingsPatch{GuideIntroSeen: ptr(true)})
	if err != nil || !got.GuideIntroSeen {
		t.Fatalf("Update = %+v, %v", got, err)
	}
	if got, err = s.Update(SettingsPatch{Theme: ptr("dark")}); err != nil || !got.GuideIntroSeen {
		t.Errorf("a nil field must stay unchanged: %+v, %v", got, err)
	}
	var stored string
	if err := st.DB.QueryRow(`SELECT value FROM settings WHERE key = 'guide_intro_seen'`).Scan(&stored); err != nil || stored != "true" {
		t.Errorf("stored = %q, %v", stored, err)
	}
	if got, err = s.Update(SettingsPatch{GuideIntroSeen: ptr(false)}); err != nil || got.GuideIntroSeen {
		t.Errorf("Update to false = %+v, %v", got, err)
	}
	if _, err := st.DB.Exec(`UPDATE settings SET value = '"yes"' WHERE key = 'guide_intro_seen'`); err != nil {
		t.Fatal(err)
	}
	if get(t, s).GuideIntroSeen {
		t.Error("a bad stored value must read as false")
	}
}
