// Command demo makes the demo library of the app tour from a manifest and Markdown files
// (specs/007-app-tour/contracts/demo.md).
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/importer/md"
)

// Manifest is manifest.json of one language.
type Manifest struct {
	Lang       string  `json:"lang"`
	SearchWord string  `json:"searchWord"`
	Groups     []Group `json:"groups"`
	Essays     []Essay `json:"essays"`
}

// Group is one group. A parent comes before its children.
type Group struct {
	Key    string  `json:"key"`
	Name   string  `json:"name"`
	Color  string  `json:"color"`
	Icon   string  `json:"icon"`
	Parent *string `json:"parent"`
}

// Essay is one essay file and the data that the file cannot hold.
type Essay struct {
	Key          string        `json:"key"`
	File         string        `json:"file"`
	Group        *string       `json:"group"`
	Topic        string        `json:"topic"`
	Starred      bool          `json:"starred,omitempty"`
	Trashed      bool          `json:"trashed,omitempty"`
	SampleOnly   bool          `json:"sampleOnly,omitempty"` // an import sample, not in the library
	ForeignTerms []ForeignTerm `json:"foreignTerms,omitempty"`
	Target       *int          `json:"target,omitempty"`
	Outline      []Item        `json:"outline,omitempty"`
	Versions     []Versions    `json:"versions,omitempty"`
	Notes        []Note        `json:"notes,omitempty"`
	SetAside     []Aside       `json:"setAside,omitempty"`
	History      *History      `json:"history,omitempty"`
	Guide        *Guide        `json:"guide,omitempty"`
}

// ForeignTerm marks a term of the other language. Markdown has no syntax for this mark.
type ForeignTerm struct {
	Text string `json:"text"`
	Lang string `json:"lang"`
}

// Item is one outline item. Paragraphs are indexes of top-level blocks that are not headings.
type Item struct {
	ID         string `json:"id"`
	Text       string `json:"text"`
	Level      int    `json:"level"`
	Color      string `json:"color,omitempty"`
	Paragraphs []int  `json:"paragraphs,omitempty"`
}

// Versions gives the other versions of one sentence of the body.
type Versions struct {
	Sentence     string   `json:"sentence"`
	Alternatives []string `json:"alternatives"`
}

// Note is one note. Target is "essay", "item:<id>", or "sentence:<text>".
type Note struct {
	Target string `json:"target"`
	Text   string `json:"text"`
}

// Aside is one set-aside paragraph.
type Aside struct {
	Text           string `json:"text"`
	AfterParagraph int    `json:"afterParagraph"`
}

// History is the named version and the later change.
type History struct {
	Name         string `json:"name"`
	AddParagraph string `json:"addParagraph"`
}

// Guide is the guide state of one essay.
type Guide struct {
	Step        int    `json:"step"`
	States      string `json:"states"`
	ReadingList string `json:"readingList"`
}

const (
	noteEssay    = "essay"
	noteItem     = "item:"
	noteSentence = "sentence:"
)

// The keys that fill settings.DemoSet, and the trash essay.
var requiredKeys = []string{"writing", "method", "history", "guide"}

var (
	colors     = []string{"", "red", "orange", "yellow", "green", "teal", "blue", "purple", "gray"}
	statesForm = regexp.MustCompile(`^[nds]{9}$`)
)

// loadManifest reads dir/manifest.json and checks each rule of the contract.
func loadManifest(dir string) (Manifest, error) {
	var m Manifest
	data, err := os.ReadFile(filepath.Join(dir, "manifest.json"))
	if err != nil {
		return m, err
	}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&m); err != nil {
		return m, fmt.Errorf("%s: %w", dir, err)
	}
	if err := m.check(dir); err != nil {
		return m, fmt.Errorf("%s: %w", dir, err)
	}
	return m, nil
}

func (m Manifest) check(dir string) error {
	if m.Lang != "en" && m.Lang != "ar" {
		return fmt.Errorf("lang %q is not en or ar", m.Lang)
	}
	if m.SearchWord == "" {
		return errors.New("searchWord is empty")
	}
	groups := map[string]bool{}
	for _, g := range m.Groups {
		if g.Key == "" || groups[g.Key] {
			return fmt.Errorf("group key %q is empty or occurs two times", g.Key)
		}
		if g.Parent != nil && !groups[*g.Parent] {
			return fmt.Errorf("group %q: the parent %q does not come before it", g.Key, *g.Parent)
		}
		groups[g.Key] = true
	}
	essays := map[string]Essay{}
	for _, e := range m.Essays {
		if _, ok := essays[e.Key]; ok || e.Key == "" {
			return fmt.Errorf("essay key %q is empty or occurs two times", e.Key)
		}
		essays[e.Key] = e
		if e.Group != nil && !groups[*e.Group] {
			return fmt.Errorf("essay %q: unknown group %q", e.Key, *e.Group)
		}
		if err := e.check(dir); err != nil {
			return fmt.Errorf("essay %q: %w", e.Key, err)
		}
	}
	for _, key := range requiredKeys {
		if e, ok := essays[key]; !ok || e.Trashed || e.SampleOnly {
			return fmt.Errorf("no library essay has the key %q", key)
		}
	}
	switch {
	case !essays[sampleKey].SampleOnly:
		return errors.New(`no essay with "sampleOnly" has the key "sample"`)
	case len(essays["method"].Versions) == 0:
		return errors.New(`essay "method": no versions, so there is no rewriteRef`)
	case essays["history"].History == nil:
		return errors.New(`essay "history": no history`)
	case essays["guide"].Guide == nil:
		return errors.New(`essay "guide": no guide`)
	}
	return nil
}

func (e Essay) check(dir string) error {
	if e.File != filepath.Base(e.File) {
		return fmt.Errorf("%q is not a file name", e.File)
	}
	source, err := os.ReadFile(filepath.Join(dir, e.File))
	if err != nil {
		return err
	}
	root := md.Read(string(source), e.File).Doc
	blocks := bodyBlocks(root)
	inRange := func(i int) error {
		if i < 0 || i >= len(blocks) {
			return fmt.Errorf("paragraph %d is out of range, the essay has %d", i, len(blocks))
		}
		return nil
	}
	once := func(text string) error {
		if n := len(findText(root, text)); n != 1 {
			return fmt.Errorf("the text %q occurs %d times, not one time", text, n)
		}
		return nil
	}

	if e.Target != nil && (*e.Target < 1 || *e.Target > 1_000_000) {
		return fmt.Errorf("word target %d is not 1 to 1,000,000", *e.Target)
	}
	ids, linked, level := map[string]bool{}, map[int]bool{}, 0
	for _, item := range e.Outline {
		if !doc.ValidID(item.ID) || ids[item.ID] {
			return fmt.Errorf("outline id %q is not 12 characters of base 36, or occurs two times", item.ID)
		}
		ids[item.ID] = true
		if item.Level < 1 || item.Level > 3 || item.Level > level+1 {
			return fmt.Errorf("outline item %q: level %d does not follow level %d", item.ID, item.Level, level)
		}
		level = item.Level
		if !slices.Contains(colors, item.Color) || (item.Color != "" && level != 1) {
			return fmt.Errorf("outline item %q: color %q is not allowed", item.ID, item.Color)
		}
		for _, i := range item.Paragraphs {
			if err := inRange(i); err != nil {
				return err
			}
			if linked[i] {
				return fmt.Errorf("paragraph %d links to two items", i)
			}
			linked[i] = true
		}
	}
	for _, v := range e.Versions {
		if err := once(v.Sentence); err != nil {
			return err
		}
		if len(v.Alternatives) == 0 {
			return fmt.Errorf("versions of %q: no alternatives", v.Sentence)
		}
	}
	for _, t := range e.ForeignTerms {
		if err := once(t.Text); err != nil {
			return err
		}
	}
	for _, n := range e.Notes {
		item, isItem := strings.CutPrefix(n.Target, noteItem)
		sentence, isSentence := strings.CutPrefix(n.Target, noteSentence)
		switch {
		case isSentence:
			if err := once(sentence); err != nil {
				return err
			}
		case n.Target != noteEssay && !(isItem && ids[item]):
			return fmt.Errorf("unknown note target %q", n.Target)
		}
	}
	for _, a := range e.SetAside {
		if err := inRange(a.AfterParagraph); err != nil {
			return err
		}
	}
	if g := e.Guide; g != nil {
		if g.Step < 2 || g.Step > 8 {
			return fmt.Errorf("guide step %d is not 2 to 8", g.Step)
		}
		if !statesForm.MatchString(g.States) || !strings.Contains(g.States, "d") || !strings.Contains(g.States, "s") {
			return fmt.Errorf("guide states %q need 9 characters of n, d, s with a d and an s", g.States)
		}
	}
	return nil
}
