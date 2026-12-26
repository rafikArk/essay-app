package app

import (
	"net/netip"
	"net/url"
	"strings"
	"unicode"

	"essayapp/internal/apperr"
)

// OpenLink opens a web link with an IPv6 host in the default browser (FR-024).
// The Wails runtime refuses the brackets of such a host. All other links use the runtime.
func (a *App) OpenLink(link string) error {
	if !hasIPv6Host(link) {
		return apperr.New(apperr.InvalidInput, "link: not a web address with an IPv6 host")
	}
	if err := openInBrowser(link); err != nil {
		return apperr.From(err)
	}
	return nil
}

func hasIPv6Host(link string) bool {
	// xdg-open reads a leading "-" as an option.
	if strings.HasPrefix(link, "-") {
		return false
	}
	// A browser command "%1" can split such a link into more arguments.
	if strings.ContainsFunc(link, splitsArguments) {
		return false
	}
	u, err := url.Parse(link)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || !strings.HasPrefix(u.Host, "[") {
		return false
	}
	addr, err := netip.ParseAddr(u.Hostname())
	return err == nil && addr.Is6()
}

func splitsArguments(r rune) bool {
	return r == '"' || unicode.IsSpace(r) || unicode.IsControl(r)
}
