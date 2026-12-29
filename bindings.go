//go:build bindings

package main

// generatingBindings is true when "wails build" runs main to read the bound types. That run
// must not read or write a library or the app record.
const generatingBindings = true
