// Package spell selects the dictionary of the WebKit spell checker (research.md R1).
package spell

import (
	"os"
	"path/filepath"
	"runtime"

	"essayapp/internal/apperr"
)

// SpellStatus reports the dictionary of one essay language.
type SpellStatus struct {
	Lang       string `json:"lang"`       // "en" | "ar"
	Dictionary string `json:"dictionary"` // "en_US" | "ar"
	Available  bool   `json:"available"`
}

var dictionaries = map[string]string{"en": "en_US", "ar": "ar"}

// Service is bound to the frontend.
type Service struct {
	dirs  []string
	apply func(dictionary string)
}

// NewService returns a Service that searches the Hunspell directories.
func NewService(getenv func(string) string) *Service {
	return &Service{dirs: searchDirs(getenv), apply: setSpelling}
}

// searchDirs returns the folders that the Enchant Hunspell provider of WebKit reads.
// Enchant does not read ~/.local/share/hunspell or the myspell folders.
func searchDirs(getenv func(string) string) []string {
	config := getenv("XDG_CONFIG_HOME")
	if config == "" {
		config = filepath.Join(getenv("HOME"), ".config")
	}
	return []string{"/usr/share/hunspell", filepath.Join(config, "enchant", "hunspell")}
}

// Status reports the dictionary of lang. It changes nothing.
func (s *Service) Status(lang string) (SpellStatus, error) {
	name, ok := dictionaries[lang]
	if !ok {
		return SpellStatus{}, apperr.New(apperr.InvalidInput, "lang")
	}
	status := SpellStatus{Lang: lang, Dictionary: name}
	// WebView2 has its own dictionaries, so no message must show (FR-048).
	if runtime.GOOS == "windows" {
		status.Available = true
		return status, nil
	}
	for _, dir := range s.dirs {
		if _, err := os.Stat(filepath.Join(dir, name+".dic")); err == nil {
			status.Available = true
			break
		}
	}
	return status, nil
}

// SetLanguage makes WebKit check spelling with the dictionary of lang only.
func (s *Service) SetLanguage(lang string) (SpellStatus, error) {
	status, err := s.Status(lang)
	if err == nil {
		s.apply(status.Dictionary)
	}
	return status, err
}
