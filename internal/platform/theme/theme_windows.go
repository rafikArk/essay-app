// Package theme reads the color scheme of the desktop.
// On Windows, the WebView query "prefers-color-scheme" sets the theme in the frontend.
package theme

// Portal reports no color scheme on Windows.
type Portal struct{}

// Watch never calls onChange. The frontend follows the Windows theme.
func Watch(func(scheme string)) *Portal { return &Portal{} }

// Scheme gives "unknown".
func (*Portal) Scheme() string { return "unknown" }
