// Command seed writes the fixture library of the design audit under XDG_DATA_HOME.
// The "before" and "after" audits use the same words, groups, and dates (005 FR-038).
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"essayapp/internal/app"
	"essayapp/internal/guide"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/settings"
)

type node struct {
	Type    string         `json:"type"`
	Attrs   map[string]any `json:"attrs,omitempty"`
	Marks   []node         `json:"marks,omitempty"`
	Content []node         `json:"content,omitempty"`
	Text    string         `json:"text,omitempty"`
}

var markup = regexp.MustCompile(`\*\*(.+?)\*\*|\*(.+?)\*|==(.+?)==|~~(.+?)~~|\[(.+?)\]\((.+?)\)|\{\{(.+?)\}\}|\^\[(.+?)\]`)

var other = map[string]string{"en": "ar", "ar": "en"}

var footnotes int

// inline turns the fixture markup into text nodes and footnote nodes.
func inline(lang, s string) []node {
	var out []node
	text := func(t string, marks ...node) {
		if t != "" {
			out = append(out, node{Type: "text", Text: t, Marks: marks})
		}
	}
	end := 0
	for _, m := range markup.FindAllStringSubmatchIndex(s, -1) {
		text(s[end:m[0]])
		end = m[1]
		group := func(i int) string {
			if m[2*i] < 0 {
				return ""
			}
			return s[m[2*i]:m[2*i+1]]
		}
		switch {
		case group(1) != "":
			text(group(1), node{Type: "bold"})
		case group(2) != "":
			text(group(2), node{Type: "italic"})
		case group(3) != "":
			text(group(3), node{Type: "highlight"})
		case group(4) != "":
			text(group(4), node{Type: "strike"})
		case group(5) != "":
			text(group(5), node{Type: "link", Attrs: map[string]any{"href": group(6)}})
		case group(7) != "":
			text(group(7), node{Type: "foreignTerm", Attrs: map[string]any{"lang": other[lang]}})
		default:
			footnotes++
			out = append(out, node{Type: "footnote",
				Attrs: map[string]any{"id": fmt.Sprintf("auditfoot%03d", footnotes), "text": group(8)}})
		}
	}
	text(s[end:])
	return out
}

func para(lang, s string) node { return node{Type: "paragraph", Content: inline(lang, s)} }

func heading(lang string, level int, s string) node {
	return node{Type: "heading", Attrs: map[string]any{"level": level}, Content: inline(lang, s)}
}

func listOf(lang, kind string, items []string) node {
	list := node{Type: kind}
	for i, s := range items {
		item := node{Type: "listItem", Content: []node{para(lang, s)}}
		if kind == "taskList" {
			item.Type, item.Attrs = "taskItem", map[string]any{"checked": i == 0}
		}
		list.Content = append(list.Content, item)
	}
	return list
}

// longDoc is the long essay. All block types come in the first screens.
func longDoc(lang string) node {
	lead, body := enLead, enBody
	if lang == "ar" {
		lead, body = arLead, arBody
	}
	o := outlines[lang]
	blocks := []node{para(lang, lead[0]), para(lang, lead[1]), heading(lang, 1, o.h1), para(lang, body[0]),
		heading(lang, 2, o.h2), listOf(lang, "bulletList", o.bullets), para(lang, o.quoteIntro),
		{Type: "blockquote", Content: []node{para(other[lang], o.quote)}},
		heading(lang, 3, o.h3), listOf(lang, "orderedList", o.numbers), listOf(lang, "taskList", o.tasks)}
	// The body repeats, so that the essay has about 1,500 words.
	for i := 0; i < 30; i++ {
		if i > 0 && i%7 == 0 {
			blocks = append(blocks, heading(lang, 2, fmt.Sprintf("%s (%d)", o.h1, i/7+1)))
		}
		blocks = append(blocks, para(lang, body[i%len(body)]))
	}
	// The two lead paragraphs and one body paragraph have an item (002 FR-008).
	for block, n := range map[int]int{0: 0, 1: 4, 3: 6} {
		blocks[block].Attrs = map[string]any{"outlineItem": itemID(n)}
	}
	return node{Type: "doc", Attrs: map[string]any{"outline": outlineOf(lang)}, Content: blocks}
}

func itemID(n int) string { return fmt.Sprintf("audititem%03d", n) }

func outlineOf(lang string) []map[string]any {
	var out []map[string]any
	for i, it := range items[lang] {
		var color any
		if it.color != "" {
			color = it.color
		}
		out = append(out, map[string]any{
			"id": itemID(i), "text": it.text, "level": it.level, "color": color, "collapsed": false})
	}
	return out
}

func count(n node) (words, chars int) {
	words, chars = len(strings.Fields(n.Text)), len([]rune(n.Text))
	for _, c := range n.Content {
		w, ch := count(c)
		words, chars = words+w, chars+ch
	}
	return words, chars
}

type seeder struct {
	lib    *app.Library
	sheets *library.Sheets
	groups *library.Groups
	ids    map[string]int64
	clock  time.Time
	noted  bool             // the long essays get notes
	past   *history.Service // nil: the long essays get no versions
	guide  string           // the guide seed of the long essays; "" is off
	guides *guide.Service
}

func (s *seeder) add(e essay, topic string, doc node) (int64, error) {
	var parent *int64
	if e.group != "" {
		id := s.ids[e.group]
		parent = &id
	}
	sheet, err := s.sheets.Create(parent, e.lang)
	if err != nil {
		return 0, err
	}
	patch := library.MetaPatch{Title: &e.title, Topic: &topic}
	if e.target > 0 {
		patch.WordTarget = &e.target
	}
	if _, err := s.sheets.UpdateMeta(sheet.ID, patch); err != nil {
		return 0, err
	}
	data, err := json.Marshal(doc)
	if err != nil {
		return 0, err
	}
	words, chars := count(doc)
	if _, err := s.sheets.SaveContent(library.SaveRequest{
		ID: sheet.ID, BaseRevision: sheet.Revision, DocJSON: string(data), WordCount: words, CharCount: chars,
	}); err != nil {
		return 0, err
	}
	if e.starred {
		if _, err := s.sheets.SetStarred(sheet.ID, true); err != nil {
			return 0, err
		}
	}
	if e.trashed {
		if _, err := s.sheets.Trash(sheet.ID); err != nil {
			return 0, err
		}
	}
	// Fixed dates, one day apart, so that the order and each shown date stay the same.
	s.clock = s.clock.Add(24 * time.Hour)
	at := s.clock.UnixMilli()
	_, err = s.lib.Store.DB.Exec(`UPDATE sheets SET created_at = ?, updated_at = ?,
		trashed_at = CASE WHEN trashed_at IS NULL THEN NULL ELSE ? END WHERE id = ?`, at, at, at, sheet.ID)
	return sheet.ID, err
}

// content writes the groups and the essays. The "bare" variant has no star and no trash.
func (s *seeder) content(variant string) error {
	for _, g := range groups {
		var parent *int64
		if g.parent != "" {
			id := s.ids[g.parent]
			parent = &id
		}
		made, err := s.groups.Create(parent, g.name)
		if err != nil {
			return err
		}
		if _, err := s.groups.SetStyle(made.ID, g.color, g.icon); err != nil {
			return err
		}
		s.ids[g.key] = made.ID
	}
	for _, e := range essays {
		if variant == "bare" {
			if e.trashed {
				continue
			}
			e.starred = false
		}
		if _, err := s.add(e, "", node{Type: "doc", Content: []node{para(e.lang, e.first)}}); err != nil {
			return err
		}
	}
	for _, long := range []struct{ lang, title, topic string }{{"ar", arTitle, arTopic}, {"en", enTitle, enTopic}} {
		doc := longDoc(long.lang)
		if s.noted {
			doc = withNotes(long.lang, doc)
		}
		id, err := s.add(essay{lang: long.lang, title: long.title, group: "heat", starred: variant != "bare", target: 2000},
			long.topic, doc)
		if err != nil {
			return err
		}
		if s.noted {
			if err := s.notes(long.lang, id); err != nil {
				return err
			}
		}
		if s.past != nil {
			if err := s.versions(long.lang, id); err != nil {
				return err
			}
		}
		if s.guide != "" {
			if err := s.turnGuideOn(id, long.lang); err != nil {
				return err
			}
		}
		s.ids["long-"+long.lang] = id
	}
	return nil
}

// versions gives the essay one version of each origin, and one with no name.
func (s *seeder) versions(lang string, id int64) error {
	sheet, err := s.sheets.Get(id)
	if err != nil {
		return err
	}
	var first int64
	for i, v := range []history.SaveVersionRequest{
		{Name: map[string]string{"en": "First draft", "ar": "المسودة الأولى"}[lang], Origin: "writer"},
		{Origin: "before_replace_all"},
		{Origin: "writer"},
	} {
		v.SheetID, v.BaseRevision = id, sheet.Revision
		made, err := s.past.Save(v)
		if err != nil {
			return err
		}
		if i == 0 {
			first = made.ID
		}
	}
	// A restore makes the "before_restore" version.
	if _, err := s.past.Restore(history.RestoreRequest{VersionID: first, BaseRevision: sheet.Revision}); err != nil {
		return err
	}
	// Fixed dates, one hour apart. The essay keeps its own date.
	if _, err := s.lib.Store.DB.Exec(`UPDATE essay_versions SET created_at = ? + id * 3600000 WHERE sheet_id = ?`,
		s.clock.UnixMilli(), id); err != nil {
		return err
	}
	_, err = s.lib.Store.DB.Exec(`UPDATE sheets SET updated_at = ? WHERE id = ?`, s.clock.UnixMilli(), id)
	return err
}

// The guide seeds after "on": the current step and the step marks. "steps" has done and skipped
// steps. "lapsed" has done marks on steps with conditions that are not met.
var guideSteps = map[string]struct {
	current int
	states  string
}{
	"steps":  {4, "ddsnnnnnn"},
	"step3":  {3, "ddnnnnnnn"},
	"step4":  {4, "ddsnnnnnn"},
	"step5":  {5, "ddssnnnnn"},
	"step6":  {6, "ddsssnnnn"},
	"step7":  {7, "ddssssnnn"},
	"step8":  {8, "dddddddnn"}, // step 7 becomes done at the seed time, so the wait is 0 days
	"step9":  {9, "ddddddddn"},
	"lapsed": {5, "dddddnnnn"},
}

// The reading list of the "step3" seed. It has fewer entries than the range asks.
var readingLists = map[string]string{
	"en": "Jane Jacobs, The Death and Life of Great American Cities\nحسن فتحي، عمارة الفقراء\nStation records, 2019 to 2024",
	"ar": "حسن فتحي، عمارة الفقراء\nJane Jacobs, The Death and Life of Great American Cities\nسجلات محطات الرصد من 2019 إلى 2024",
}

// turnGuideOn gives an essay a guide.
func (s *seeder) turnGuideOn(sheetID int64, lang string) error {
	on := true
	patch := guide.StatePatch{Enabled: &on}
	if step, ok := guideSteps[s.guide]; ok {
		patch.CurrentStep, patch.StepStates = &step.current, &step.states
	} else if s.guide != "on" {
		return fmt.Errorf("unknown guide seed %q", s.guide)
	}
	if _, err := s.guides.Save(sheetID, patch); err != nil {
		return err
	}
	if s.guide != "step3" {
		return nil
	}
	_, err := s.guides.SaveReadingList(sheetID, readingLists[lang])
	return err
}

// target gives the data folder. It refuses the real library of the user.
func target() (string, error) {
	base := os.Getenv("XDG_DATA_HOME")
	if !filepath.IsAbs(base) {
		return "", errors.New("set XDG_DATA_HOME to an absolute scratch folder")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	real, err := os.Stat(filepath.Join(home, ".local", "share"))
	if given, givenErr := os.Stat(base); err == nil && givenErr == nil && os.SameFile(real, given) {
		return "", errors.New("XDG_DATA_HOME is the real data folder")
	}
	return app.DataDir(os.Getenv)
}

type options struct {
	ui, theme, variant, open, scope, panes string
	guide                                  string
	notes, history, intro                  bool
}

func run(o options) error {
	dir, err := target()
	if err != nil {
		return err
	}
	lib, err := app.OpenLibrary(dir)
	if err != nil {
		return err
	}
	defer lib.Close()
	s := &seeder{lib: lib, sheets: library.NewSheets(), groups: library.NewGroups(),
		noted: o.notes, guide: o.guide, guides: guide.New(), ids: map[string]int64{}, clock: time.Date(2026, 3, 1, 12, 0, 0, 0, time.UTC)}
	library.AttachSheets(s.sheets, lib.Store)
	library.AttachGroups(s.groups, lib.Store)
	if o.history {
		s.past = history.New()
		history.Attach(s.past, lib.Store, s.sheets)
	}
	guide.Attach(s.guides, lib.Store)

	old, err := s.sheets.List(library.SheetQuery{Scope: "all", Sort: "created", Order: "asc"})
	if err != nil {
		return err
	}
	if len(old) > 0 {
		return fmt.Errorf("the library in %s is not empty", dir)
	}
	if o.variant != "empty" {
		if err := s.content(o.variant); err != nil {
			return err
		}
	}

	open := map[string]string{"long": "long-" + o.ui, "other": "long-" + other[o.ui]}[o.open]
	scope := settings.Scope{Kind: o.scope}
	if o.scope == "group" {
		id := s.ids["empty"]
		scope.GroupID = &id
	}
	patch := settings.SettingsPatch{Language: &o.ui, Theme: &o.theme, Scope: &scope,
		Sort:  &settings.Sort{Field: "updated", Order: "desc"},
		Panes: &settings.Panes{Library: o.panes == "both", SheetList: o.panes == "both"}}
	if id, ok := s.ids[open]; ok {
		patch.LastSheetID = &id
	} else {
		patch.ClearLastSheet = true
	}
	// The "Before you start" note of the guide shows only in the state that asks for it.
	seen := !o.intro
	patch.GuideIntroSeen = &seen
	prefs := settings.NewService(os.Getenv)
	settings.Attach(prefs, lib.Store)
	_, err = prefs.Update(patch)
	return err
}

func main() {
	var o options
	flag.StringVar(&o.ui, "ui", "en", "interface language: en or ar")
	flag.StringVar(&o.theme, "theme", "light", "light or dark")
	flag.StringVar(&o.variant, "variant", "full", "full, bare (no star, no trash), or empty")
	flag.StringVar(&o.open, "open", "long", "open essay: long, other (the other language), or none")
	flag.StringVar(&o.scope, "scope", "all", "all, starred, trash, or group (the empty group)")
	flag.StringVar(&o.panes, "panes", "both", "both or none")
	flag.BoolVar(&o.notes, "notes", false, "give the long essays sentence ids, set-aside material, and notes")
	flag.BoolVar(&o.history, "history", false, "give the long essays versions")
	flag.StringVar(&o.guide, "guide", "", "guide of the long essays: empty (off), on, steps, step3 to step9, or lapsed")
	flag.BoolVar(&o.intro, "intro", false, "show the note that comes before the first guide step")
	flag.Parse()
	if err := run(o); err != nil {
		log.Fatal(err)
	}
}
