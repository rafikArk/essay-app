//go:build !windows

package locale

// The locale variables of other systems need no second source.
var displayLanguages func() ([]string, error)
