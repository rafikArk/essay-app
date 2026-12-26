package library

import "slices"

// The fixed sets of group colors and icons (data-model.md "groups").
var (
	groupColors = []string{"none", "red", "orange", "yellow", "green", "teal", "blue", "purple", "gray"}
	groupIcons  = []string{
		"folder", "book", "notebook", "pen", "bookmark", "flag", "star", "heart",
		"lightbulb", "globe", "leaf", "graduation", "briefcase", "home", "chat", "archive",
	}
)

func validStyle(color, icon string) bool {
	return slices.Contains(groupColors, color) && slices.Contains(groupIcons, icon)
}
