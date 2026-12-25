//go:build !linux || !webkit2_41

package spell

// Other builds have no spell checker bridge.
func setSpelling(string) {}
