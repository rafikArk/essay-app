package settings

import (
	"errors"
	"maps"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

// wantInvalid checks that err is invalid_input with the given name.
func wantInvalid(t *testing.T, err error, name string) {
	t.Helper()
	var app *apperr.Error
	if !errors.As(err, &app) || app.Code != apperr.InvalidInput {
		t.Fatalf("got %v, want invalid_input %q", err, name)
	}
	if !strings.Contains(app.Error(), name) {
		t.Fatalf("got %q, want the name %q", app.Error(), name)
	}
}

func setRaw(t *testing.T, st *store.Store, key, value string) {
	t.Helper()
	_, err := st.DB.Exec(`INSERT INTO settings (key, value) VALUES (?, ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`, key, value)
	if err != nil {
		t.Fatal(err)
	}
}

func demoMap(t *testing.T) DemoMap {
	t.Helper()
	set := DemoSet{Writing: 1, Method: 2, History: 3, Guide: 4, RewriteRef: "abc123def456", SearchWord: "library"}
	return DemoMap{SamplesDir: filepath.Join(t.TempDir(), "samples"), Langs: map[string]DemoSet{"en": set, "ar": set}}
}

func TestTourKeysRoundTrip(t *testing.T) {
	s, st := newService(t, nil)
	position := TourPosition{StepID: "writing.library-2", Finished: true}
	if _, err := s.Update(SettingsPatch{TourPosition: &position, TourOffered: ptr(true)}); err != nil {
		t.Fatal(err)
	}
	demo := demoMap(t)
	if err := SetDemo(s, demo); err != nil {
		t.Fatal(err)
	}
	again := NewService(env(nil))
	Attach(again, st)
	got := get(t, again)
	if got.TourPosition != position || !got.TourOffered {
		t.Errorf("got %+v, %v", got.TourPosition, got.TourOffered)
	}
	if got.TourDemo == nil || !reflect.DeepEqual(*got.TourDemo, demo) {
		t.Errorf("got demo %+v", got.TourDemo)
	}
	// A patch with no tour field keeps the tour values.
	after, err := s.Update(SettingsPatch{Theme: ptr("dark")})
	if err != nil || after.TourPosition != position || !after.TourOffered || after.TourDemo == nil {
		t.Errorf("got %+v, %v", after, err)
	}
}

func TestTourPositionValues(t *testing.T) {
	s, _ := newService(t, nil)
	for _, p := range []TourPosition{{}, {StepID: "start.welcome"}, {StepID: strings.Repeat("a", 64)}} {
		if _, err := s.Update(SettingsPatch{TourPosition: &p}); err != nil {
			t.Errorf("%+v: %v", p, err)
		}
	}
	before := get(t, s).TourPosition
	for _, p := range []TourPosition{
		{StepID: strings.Repeat("a", 65)},
		{StepID: "Writing.library"},
		{StepID: "writing library"},
		{StepID: "writing_library"},
		{StepID: "مكتبة"},
		{StepID: "end.done\n"},
		{Finished: true},
	} {
		_, err := s.Update(SettingsPatch{TourPosition: &p})
		wantInvalid(t, err, "tourPosition")
	}
	if got := get(t, s).TourPosition; got != before {
		t.Errorf("got %+v, want %+v", got, before)
	}
}

func TestTourOfferCannotComeBack(t *testing.T) {
	s, _ := newService(t, nil)
	_, err := s.Update(SettingsPatch{TourOffered: ptr(false)})
	wantInvalid(t, err, "tourOffered")
	if get(t, s).TourOffered {
		t.Error("offered is true")
	}
	if _, err := s.Update(SettingsPatch{TourOffered: ptr(true)}); err != nil {
		t.Fatal(err)
	}
	_, err = s.Update(SettingsPatch{TourOffered: ptr(false)})
	wantInvalid(t, err, "tourOffered")
	if !get(t, s).TourOffered {
		t.Error("offered is false")
	}
}

func TestBadStoredTourValuesGiveTheDefaults(t *testing.T) {
	s, st := newService(t, nil)
	for _, values := range [][3]string{
		{`{`, `"yes"`, `[]`},
		{`{"stepId":"A B","finished":false}`, `1`, `{"samplesDir":7}`},
		{`{"stepId":"","finished":true}`, `null`, `null`},
	} {
		setRaw(t, st, "tour.position", values[0])
		setRaw(t, st, "tour.offered", values[1])
		setRaw(t, st, "tour.demo", values[2])
		if got := get(t, s); !reflect.DeepEqual(got, defaults()) {
			t.Errorf("%v: got %+v", values, got)
		}
	}
}

func TestSetDemoChecks(t *testing.T) {
	s, _ := newService(t, nil)
	change := func(edit func(set *DemoSet)) func(*DemoMap) {
		return func(m *DemoMap) {
			set := m.Langs["ar"]
			edit(&set)
			m.Langs["ar"] = set
		}
	}
	for name, edit := range map[string]func(*DemoMap){
		"relative samples dir": func(m *DemoMap) { m.SamplesDir = "build/demo/samples" },
		"no samples dir":       func(m *DemoMap) { m.SamplesDir = "" },
		"no langs":             func(m *DemoMap) { m.Langs = nil },
		"no en":                func(m *DemoMap) { delete(m.Langs, "en") },
		"no ar":                func(m *DemoMap) { delete(m.Langs, "ar") },
		"other language":       func(m *DemoMap) { m.Langs["fr"] = m.Langs["en"] },
		"writing 0":            change(func(d *DemoSet) { d.Writing = 0 }),
		"method 0":             change(func(d *DemoSet) { d.Method = 0 }),
		"history negative":     change(func(d *DemoSet) { d.History = -1 }),
		"guide 0":              change(func(d *DemoSet) { d.Guide = 0 }),
		"short ref":            change(func(d *DemoSet) { d.RewriteRef = "abc123def45" }),
		"long ref":             change(func(d *DemoSet) { d.RewriteRef = "abc123def4567" }),
		"upper case ref":       change(func(d *DemoSet) { d.RewriteRef = "ABC123def456" }),
		"no search word":       change(func(d *DemoSet) { d.SearchWord = "" }),
	} {
		t.Run(name, func(t *testing.T) {
			m := demoMap(t)
			m.Langs = maps.Clone(m.Langs)
			edit(&m)
			wantInvalid(t, SetDemo(s, m), "tourDemo")
			if get(t, s).TourDemo != nil {
				t.Error("the value was stored")
			}
		})
	}
}
