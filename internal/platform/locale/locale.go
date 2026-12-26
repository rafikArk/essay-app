// Package locale gives the locale variables of the system.
package locale

import "os"

// Getenv is os.Getenv. On Windows, an empty LANG gives the first display language.
func Getenv(key string) string {
	return lookup(key, os.Getenv, displayLanguages)
}

func lookup(key string, getenv func(string) string, display func() ([]string, error)) string {
	value := getenv(key)
	if value != "" || key != "LANG" || display == nil {
		return value
	}
	if languages, err := display(); err == nil && len(languages) > 0 {
		return languages[0]
	}
	return ""
}
