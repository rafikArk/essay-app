package settings

import (
	"context"
	"database/sql"
	"encoding/json"
	"slices"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

// The keys of the settings table.
const (
	keyLanguage  = "ui.language"
	keyTheme     = "ui.theme"
	keyPanes     = "ui.panes"
	keyLastSheet = "ui.lastSheetId"
	keyScope     = "ui.scope"
	keySort      = "ui.sort"

	keyFindMatchCase        = "find.matchCase"
	keyFindIgnoreDiacritics = "find.ignoreDiacritics"
	keyGuideIntroSeen       = "guide_intro_seen"
)

// Service is the bound settings API.
type Service struct {
	getenv func(string) string
	ready  chan struct{}
	store  *store.Store
	scheme func() string
}

// NewService makes a Service with no store. Its methods wait for Attach.
func NewService(getenv func(string) string) *Service {
	return &Service{getenv: getenv, ready: make(chan struct{})}
}

// Attach gives the open store to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store) {
	s.store = st
	close(s.ready)
}

// SetSystemScheme gives the reader of the desktop color scheme to the service.
// Call it before Attach. It is not a method, because Wails binds each exported method.
func SetSystemScheme(s *Service, read func() string) { s.scheme = read }

// Get reads the settings. A missing or invalid value gives its default.
func (s *Service) Get() (Settings, error) {
	<-s.ready
	out := Settings{
		Language:     "system",
		Theme:        "system",
		SystemScheme: "unknown",
		Panes:        Panes{Library: true, SheetList: true},
		Scope:        Scope{Kind: "all"},
		Sort:         Sort{Field: "updated", Order: "desc"},
		Find:         FindOptions{IgnoreDiacritics: true},
	}

	if s.scheme != nil {
		out.SystemScheme = s.scheme()
	}

	rows, err := s.store.DB.Query(`SELECT key, value FROM settings`)
	if err != nil {
		return Settings{}, apperr.From(err)
	}
	defer rows.Close()
	for rows.Next() {
		var key, value string
		if err := rows.Scan(&key, &value); err != nil {
			return Settings{}, apperr.From(err)
		}
		switch key {
		case keyLanguage:
			read(value, &out.Language, validLanguage)
		case keyTheme:
			read(value, &out.Theme, validTheme)
		case keyPanes:
			read(value, &out.Panes, func(Panes) bool { return true })
		case keyLastSheet:
			read(value, &out.LastSheetID, func(id *int64) bool { return id == nil || *id > 0 })
		case keyScope:
			read(value, &out.Scope, validScope)
		case keySort:
			read(value, &out.Sort, validSort)
		case keyFindMatchCase:
			read(value, &out.Find.MatchCase, func(bool) bool { return true })
		case keyFindIgnoreDiacritics:
			read(value, &out.Find.IgnoreDiacritics, func(bool) bool { return true })
		case keyGuideIntroSeen:
			read(value, &out.GuideIntroSeen, func(bool) bool { return true })
		}
	}
	if err := rows.Err(); err != nil {
		return Settings{}, apperr.From(err)
	}

	out.ResolvedLanguage = out.Language
	if out.Language == "system" {
		out.ResolvedLanguage = ResolveLocale(s.getenv)
	}
	return out, nil
}

// Update checks each value of the patch. Then it stores all of them, or none.
func (s *Service) Update(p SettingsPatch) (Settings, error) {
	<-s.ready
	values, err := patchValues(p)
	if err != nil {
		return Settings{}, err
	}
	err = s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		for key, value := range values {
			data, err := json.Marshal(value)
			if err != nil {
				return err
			}
			_, err = tx.Exec(`INSERT INTO settings (key, value) VALUES (?, ?)
				ON CONFLICT (key) DO UPDATE SET value = excluded.value`, key, string(data))
			if err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return Settings{}, apperr.From(err)
	}
	return s.Get()
}

// patchValues gives the table rows of a valid patch.
func patchValues(p SettingsPatch) (map[string]any, error) {
	values := map[string]any{}
	invalid := func(name string) (map[string]any, error) {
		return nil, apperr.New(apperr.InvalidInput, name)
	}
	if p.Language != nil {
		if !validLanguage(*p.Language) {
			return invalid("language")
		}
		values[keyLanguage] = *p.Language
	}
	if p.Theme != nil {
		if !validTheme(*p.Theme) {
			return invalid("theme")
		}
		values[keyTheme] = *p.Theme
	}
	if p.Panes != nil {
		values[keyPanes] = *p.Panes
	}
	if p.LastSheetID != nil {
		if *p.LastSheetID <= 0 || p.ClearLastSheet {
			return invalid("lastSheetId")
		}
		values[keyLastSheet] = *p.LastSheetID
	}
	if p.ClearLastSheet {
		values[keyLastSheet] = nil
	}
	if p.Scope != nil {
		if !validScope(*p.Scope) {
			return invalid("scope")
		}
		values[keyScope] = *p.Scope
	}
	if p.Sort != nil {
		if !validSort(*p.Sort) {
			return invalid("sort")
		}
		values[keySort] = *p.Sort
	}
	if p.Find != nil {
		values[keyFindMatchCase] = p.Find.MatchCase
		values[keyFindIgnoreDiacritics] = p.Find.IgnoreDiacritics
	}
	if p.GuideIntroSeen != nil {
		values[keyGuideIntroSeen] = *p.GuideIntroSeen
	}
	return values, nil
}

// read sets *dst to the stored JSON value when that value is valid.
func read[T any](value string, dst *T, valid func(T) bool) {
	var v T
	if json.Unmarshal([]byte(value), &v) == nil && valid(v) {
		*dst = v
	}
}

func validLanguage(v string) bool { return slices.Contains([]string{"system", "en", "ar"}, v) }

func validTheme(v string) bool { return slices.Contains([]string{"system", "light", "dark"}, v) }

// Only a group scope has a group id.
func validScope(v Scope) bool {
	if v.Kind == "group" {
		return v.GroupID != nil && *v.GroupID > 0
	}
	return v.GroupID == nil && slices.Contains([]string{"all", "starred", "trash"}, v.Kind)
}

func validSort(v Sort) bool {
	return slices.Contains([]string{"updated", "created", "name"}, v.Field) &&
		slices.Contains([]string{"asc", "desc"}, v.Order)
}
