package app

import "github.com/wailsapp/wails/v2/pkg/options"

// WindowColor gives the color of a window before the page loads. It is --color-surface-page of
// themes.css. theme comes from the app record, and scheme is the scheme of the desktop.
func WindowColor(theme, scheme string) *options.RGBA {
	if theme != "light" && theme != "dark" {
		theme = scheme
	}
	if theme == "dark" {
		return options.NewRGB(0x1c, 0x1b, 0x19)
	}
	return options.NewRGB(0xff, 0xfe, 0xfb)
}
