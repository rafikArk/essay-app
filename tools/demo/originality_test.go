package main

// The demo content is original (FR-020). It uses the list of the 006 originality test.

import (
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
)

// The Arabic vowel marks and the long line must not hide a name.
var hidingMarks = regexp.MustCompile(`[\x{064B}-\x{065F}\x{0640}]`)

// bannedNames reads the shared list, and gives a function that names each banned name of a text.
func bannedNames(t *testing.T) func(text string) []string {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("..", "..", "frontend", "src", "lib", "guide", "banned.json"))
	if err != nil {
		t.Fatal(err)
	}
	var list []struct{ Name, Pattern, Flags string }
	if err := json.Unmarshal(data, &list); err != nil || len(list) == 0 {
		t.Fatalf("banned.json: %d names, %v", len(list), err)
	}
	patterns := make([]*regexp.Regexp, len(list))
	for i, b := range list {
		if b.Flags != "" {
			b.Pattern = "(?" + b.Flags + ")" + b.Pattern
		}
		patterns[i] = regexp.MustCompile(b.Pattern)
	}
	return func(text string) []string {
		text = hidingMarks.ReplaceAllString(text, "")
		var found []string
		for i, p := range patterns {
			if p.MatchString(text) {
				found = append(found, list[i].Name)
			}
		}
		return found
	}
}

func TestOriginalityFindsEachName(t *testing.T) {
	namesIn := bannedNames(t)
	for _, text := range []string{
		"essay.app", "Essay.App", "write.essay.app", "Jordan B. Peterson", "جوردان بيترسون", "جُوردَن",
	} {
		if len(namesIn(text)) == 0 {
			t.Errorf("%q: no name found", text)
		}
	}
	if found := namesIn("essayApp"); len(found) != 0 {
		t.Errorf("essayApp: %s", strings.Join(found, ", "))
	}
}

func TestOriginalityOfContent(t *testing.T) {
	namesIn := bannedNames(t)
	var files []string
	err := filepath.WalkDir("content", func(path string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			files = append(files, path)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Contains(files, filepath.Join("content", "en", "manifest.json")) {
		t.Fatalf("no English content: %q", files)
	}
	for _, path := range files {
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if found := namesIn(string(data)); len(found) != 0 {
			t.Errorf("%s: %s", path, strings.Join(found, ", "))
		}
	}
}
