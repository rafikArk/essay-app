package locale

import "golang.org/x/sys/windows"

// displayLanguages gives names such as "ar-EG", the preferred one first.
var displayLanguages = func() ([]string, error) {
	return windows.GetUserPreferredUILanguages(windows.MUI_LANGUAGE_NAME)
}
