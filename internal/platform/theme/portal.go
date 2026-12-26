//go:build !windows

// Package theme reads the color scheme of the desktop from the XDG Settings portal.
package theme

import (
	"context"
	"log"
	"sync"
	"time"

	"github.com/godbus/dbus/v5"
)

const (
	busName        = "org.freedesktop.portal.Desktop"
	objectPath     = "/org/freedesktop/portal/desktop"
	portalSettings = "org.freedesktop.portal.Settings"
	settingChanged = portalSettings + ".SettingChanged"
	namespace      = "org.freedesktop.appearance"
	colorScheme    = "color-scheme"

	// A portal that does not answer must not stop the start.
	readTimeout = 2 * time.Second
)

// Portal holds the last color scheme that the portal reported.
type Portal struct {
	mu       sync.Mutex
	scheme   string // "light" | "dark" | "unknown"
	onChange func(string)
}

// Scheme maps a color-scheme value to "light", "dark", or "unknown".
// GNOME reports 0 (no preference) for its light style, so 0 is light.
func Scheme(value dbus.Variant) string {
	v := value.Value()
	// The Read method puts the value in a second variant.
	for inner, ok := v.(dbus.Variant); ok; inner, ok = v.(dbus.Variant) {
		v = inner.Value()
	}
	switch v {
	case uint32(1):
		return "dark"
	case uint32(0), uint32(2):
		return "light"
	}
	return "unknown"
}

// Watch reads the color scheme, then calls onChange for each new value.
// With no session bus or no portal, the scheme stays "unknown".
func Watch(onChange func(scheme string)) *Portal {
	p := &Portal{scheme: "unknown", onChange: onChange}
	conn, err := dbus.ConnectSessionBus()
	if err != nil {
		log.Printf("color scheme: %v", err)
		return p
	}
	signals := make(chan *dbus.Signal, 8)
	conn.Signal(signals)
	// The match comes first, so that no change is lost during the read.
	err = conn.AddMatchSignal(
		dbus.WithMatchObjectPath(objectPath),
		dbus.WithMatchInterface(portalSettings),
		dbus.WithMatchMember("SettingChanged"),
	)
	if err != nil {
		log.Printf("color scheme: %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), readTimeout)
	defer cancel()
	var value dbus.Variant
	err = conn.Object(busName, objectPath).
		CallWithContext(ctx, portalSettings+".Read", 0, namespace, colorScheme).
		Store(&value)
	if err != nil {
		log.Printf("color scheme: %v", err)
	} else {
		p.scheme = Scheme(value)
	}

	go func() {
		for signal := range signals {
			p.handle(signal)
		}
	}()
	return p
}

// Scheme gives the last reported color scheme.
func (p *Portal) Scheme() string {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.scheme
}

func (p *Portal) handle(signal *dbus.Signal) {
	if signal.Name != settingChanged || len(signal.Body) != 3 ||
		signal.Body[0] != namespace || signal.Body[1] != colorScheme {
		return
	}
	value, ok := signal.Body[2].(dbus.Variant)
	if !ok {
		return
	}
	scheme := Scheme(value)
	p.mu.Lock()
	changed := scheme != "unknown" && scheme != p.scheme
	if changed {
		p.scheme = scheme
	}
	p.mu.Unlock()
	if changed {
		p.onChange(scheme)
	}
}
