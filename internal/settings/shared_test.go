package settings

import (
	"errors"
	"maps"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/libraries"
	"essayapp/internal/store"
)

// The app record is the Shared of the app.
var _ Shared = (*libraries.Record)(nil)

// fakeShared is a record that can fail.
type fakeShared struct {
	language, theme string
	err             error
	writes          int
}

func (f *fakeShared) Shared() (string, string) { return f.language, f.theme }

func (f *fakeShared) SetShared(language, theme *string) error {
	f.writes++
	if f.err != nil {
		return f.err
	}
	if language != nil {
		f.language = *language
	}
	if theme != nil {
		f.theme = *theme
	}
	return nil
}

func sharedService(t *testing.T, rec Shared) (*Service, *store.Store) {
	t.Helper()
	st := openStore(t, t.TempDir()+"/library.db")
	s := NewService(env(map[string]string{"LANG": "en_US.UTF-8"}))
	SetShared(s, rec)
	Attach(s, st)
	return s, st
}

func rows(t *testing.T, st *store.Store) map[string]string {
	t.Helper()
	found, err := st.DB.Query(`SELECT key, value FROM settings`)
	if err != nil {
		t.Fatal(err)
	}
	defer found.Close()
	out := map[string]string{}
	for found.Next() {
		var key, value string
		if err := found.Scan(&key, &value); err != nil {
			t.Fatal(err)
		}
		out[key] = value
	}
	return out
}

func TestSharedValuesComeFromTheRecord(t *testing.T) {
	rec := &fakeShared{language: "ar", theme: "dark"}
	s, st := sharedService(t, rec)
	// The old rows of a library have no effect.
	setRaw(t, st, keyLanguage, `"en"`)
	setRaw(t, st, keyTheme, `"light"`)
	got := get(t, s)
	if got.Language != "ar" || got.ResolvedLanguage != "ar" || got.Theme != "dark" {
		t.Errorf("got %q, %q, %q", got.Language, got.ResolvedLanguage, got.Theme)
	}
}

func TestSharedKeysGoToTheRecord(t *testing.T) {
	rec := &fakeShared{language: "system", theme: "system"}
	s, st := sharedService(t, rec)
	got, err := s.Update(SettingsPatch{Language: ptr("ar"), Theme: ptr("dark"), GuideIntroSeen: ptr(true)})
	if err != nil {
		t.Fatal(err)
	}
	if got.Language != "ar" || got.Theme != "dark" || !got.GuideIntroSeen || rec.language != "ar" || rec.theme != "dark" {
		t.Errorf("got %+v, record %+v", got, rec)
	}
	if want := map[string]string{keyGuideIntroSeen: "true"}; !maps.Equal(rows(t, st), want) {
		t.Errorf("got rows %v", rows(t, st))
	}

	// A patch with no shared key does not write the record.
	before := rec.writes
	if _, err := s.Update(SettingsPatch{GuideIntroSeen: ptr(false)}); err != nil || rec.writes != before {
		t.Errorf("writes %d, %v", rec.writes, err)
	}
}

func TestRecordFailureWritesNothingToTheLibrary(t *testing.T) {
	rec := &fakeShared{language: "system", theme: "system", err: apperr.New(apperr.Storage, "full")}
	s, st := sharedService(t, rec)
	_, err := s.Update(SettingsPatch{Theme: ptr("dark"), GuideIntroSeen: ptr(true)})
	var app *apperr.Error
	if !errors.As(err, &app) || app.Code != apperr.Storage {
		t.Fatalf("got %v", err)
	}
	if got := rows(t, st); len(got) != 0 {
		t.Errorf("got rows %v", got)
	}
}

func TestInvalidPatchWritesNothingToTheRecord(t *testing.T) {
	rec := &fakeShared{language: "system", theme: "system"}
	s, _ := sharedService(t, rec)
	_, err := s.Update(SettingsPatch{Theme: ptr("dark"), LastSheetID: ptr(int64(-1))})
	wantInvalid(t, err, "lastSheetId")
	if rec.writes != 0 {
		t.Errorf("writes %d", rec.writes)
	}
}
