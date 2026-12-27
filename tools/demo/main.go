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
)

func main() {
	log.SetFlags(0)
	log.SetPrefix("demo: ")
	if _, err := run(os.Args[1:], os.Stderr); err != nil {
		log.Fatal(err)
	}
}

// run makes the demo library of the content in a new folder.
func run(args []string, output io.Writer) (res Result, err error) {
	flags := flag.NewFlagSet("demo", flag.ContinueOnError)
	flags.SetOutput(output)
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
	return seed(lib.Store, list)
}
