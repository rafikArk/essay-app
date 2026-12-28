package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"os"
	"path/filepath"

	"essayapp/internal/app"
	"essayapp/internal/settings"
)

func main() {
	log.SetFlags(0)
	log.SetPrefix("demo: ")
	if _, err := run(os.Args[1:], os.Stdout, os.Stderr); err != nil {
		log.Fatal(err)
	}
}

// run makes the demo library of the content in a new folder.
// On success it writes one line to stdout.
func run(args []string, stdout, stderr io.Writer) (res Result, err error) {
	flags := flag.NewFlagSet("demo", flag.ContinueOnError)
	flags.SetOutput(stderr)
	out := flags.String("out", "", "the folder of the demo (required)")
	ui := flags.String("ui", "system", "the interface language: system, en, or ar")
	content := flags.String("content", filepath.Join("tools", "demo", "content"), "the folder of the content")
	if err := flags.Parse(args); err != nil {
		return res, err
	}
	if *out == "" {
		return res, errors.New("-out is required")
	}
	if *ui != "system" && *ui != "en" && *ui != "ar" {
		return res, fmt.Errorf("-ui %q is not system, en, or ar", *ui)
	}
	dir, err := filepath.Abs(*out)
	if err != nil {
		return res, err
	}
	// All content must be good before the command makes a folder.
	var list []source
	for _, lang := range []string{"en", "ar"} {
		folder := filepath.Join(*content, lang)
		m, err := loadManifest(folder)
		if err != nil {
			return res, err
		}
		if m.Lang != lang {
			return res, fmt.Errorf("%s: lang is %q", folder, m.Lang)
		}
		list = append(list, source{dir: folder, Manifest: m})
	}

	if err := os.Setenv("XDG_DATA_HOME", filepath.Join(dir, "data")); err != nil {
		return res, err
	}
	if err := os.Setenv("XDG_CONFIG_HOME", filepath.Join(dir, "config")); err != nil {
		return res, err
	}
	// On Windows the app reads LOCALAPPDATA, not XDG_DATA_HOME. Without this line the demo
	// library goes into the real %LOCALAPPDATA%\essayapp of the user.
	if err := os.Setenv("LOCALAPPDATA", filepath.Join(dir, "data")); err != nil {
		return res, err
	}
	dataDir, err := app.DataDir(os.Getenv)
	if err != nil {
		return res, err
	}
	if _, err := os.Lstat(dataDir); !errors.Is(err, fs.ErrNotExist) {
		return res, fmt.Errorf("%s exists. Remove it, or give another -out", dataDir)
	}
	lib, err := app.OpenLibrary(dataDir)
	if err != nil {
		return res, err
	}
	defer func() { err = errors.Join(err, lib.Close()) }()
	if res, err = seed(lib.Store, list); err != nil {
		return res, err
	}
	res.DataDir, res.SamplesDir = dataDir, filepath.Join(dir, "samples")
	for _, src := range list {
		if err := writeSamples(filepath.Join(res.SamplesDir, src.Lang), src); err != nil {
			return res, fmt.Errorf("%s: samples: %w", src.Lang, err)
		}
	}
	demo := settings.DemoMap{SamplesDir: res.SamplesDir, Langs: res.Sets}
	if err := writeSettings(lib.Store, *ui, demo); err != nil {
		return res, fmt.Errorf("settings: %w", err)
	}
	_, err = fmt.Fprintf(stdout, "Demo library: %s. Samples: %s.\n", res.DataDir, res.SamplesDir)
	return res, err
}
