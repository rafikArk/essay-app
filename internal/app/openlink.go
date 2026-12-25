package app

import (
	"net/netip"
	"net/url"
	"os/exec"
	"strings"

	"essayapp/internal/apperr"
)

// OpenLink opens a web link with an IPv6 host in the default browser (FR-024).
// The Wails runtime refuses the brackets of such a host. All other links use the runtime.
func (a *App) OpenLink(link string) error {
	if !hasIPv6Host(link) {
		return apperr.New(apperr.InvalidInput, "link: not a web address with an IPv6 host")
	}
	// The link is one argument, and no shell reads it.
	cmd := exec.Command("xdg-open", link)
	if err := cmd.Start(); err != nil {
		return apperr.From(err)
	}
	// xdg-open can run as long as the browser. Do not wait for it here.
	go func() { _ = cmd.Wait() }()
	return nil
}

func hasIPv6Host(link string) bool {
	// xdg-open reads a leading "-" as an option.
	if strings.HasPrefix(link, "-") {
		return false
	}
	u, err := url.Parse(link)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || !strings.HasPrefix(u.Host, "[") {
		return false
	}
	addr, err := netip.ParseAddr(u.Hostname())
	return err == nil && addr.Is6()
}
