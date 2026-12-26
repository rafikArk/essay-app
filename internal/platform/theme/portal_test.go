//go:build !windows

package theme

import (
	"slices"
	"testing"

	"github.com/godbus/dbus/v5"
)

func TestScheme(t *testing.T) {
	cases := []struct {
		name  string
		value any
		want  string
	}{
		{"no preference", uint32(0), "light"},
		{"dark", uint32(1), "dark"},
		{"light", uint32(2), "light"},
		{"nested variant of Read", dbus.MakeVariant(uint32(1)), "dark"},
		{"value out of range", uint32(7), "unknown"},
		{"wrong type", "dark", "unknown"},
	}
	for _, c := range cases {
		if got := Scheme(dbus.MakeVariant(c.value)); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}

func TestHandleReportsChangesOfTheColorSchemeOnly(t *testing.T) {
	var got []string
	p := &Portal{scheme: "unknown", onChange: func(s string) { got = append(got, s) }}
	signal := func(namespace, key string, value uint32) *dbus.Signal {
		return &dbus.Signal{
			Name: settingChanged,
			Body: []any{namespace, key, dbus.MakeVariant(value)},
		}
	}

	p.handle(signal(namespace, colorScheme, 1))
	p.handle(signal(namespace, colorScheme, 1))
	p.handle(signal(namespace, "accent-color", 2))
	p.handle(signal("org.example", colorScheme, 2))
	p.handle(signal(namespace, colorScheme, 9))
	p.handle(&dbus.Signal{Name: settingChanged})
	p.handle(signal(namespace, colorScheme, 0))

	if want := []string{"dark", "light"}; !slices.Equal(got, want) {
		t.Fatalf("changes: got %v, want %v", got, want)
	}
	if p.Scheme() != "light" {
		t.Fatalf("scheme: got %q", p.Scheme())
	}
}
