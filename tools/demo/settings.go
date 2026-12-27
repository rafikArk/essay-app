package main

import (
	"os"

	"essayapp/internal/settings"
	"essayapp/internal/store"
)

// writeSettings marks the library as the demo, and sets the interface language.
// The 006 intro never shows in the demo.
func writeSettings(st *store.Store, ui string, demo settings.DemoMap) error {
	service := settings.NewService(os.Getenv)
	settings.Attach(service, st)
	if err := settings.SetDemo(service, demo); err != nil {
		return err
	}
	seen := true
	_, err := service.Update(settings.SettingsPatch{Language: &ui, GuideIntroSeen: &seen})
	return err
}
