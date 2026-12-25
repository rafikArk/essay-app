package settings

import "strings"

// ResolveLocale gives the interface language of the system locale (FR-005).
// The first value that is set wins: LC_ALL, LC_MESSAGES, LANG.
func ResolveLocale(getenv func(string) string) string {
	for _, key := range []string{"LC_ALL", "LC_MESSAGES", "LANG"} {
		if value := getenv(key); value != "" {
			if strings.HasPrefix(value, "ar") {
				return "ar"
			}
			return "en"
		}
	}
	return "en"
}
