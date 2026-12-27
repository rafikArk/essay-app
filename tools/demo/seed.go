package main

import (
	"fmt"
	"path/filepath"

	"essayapp/internal/guide"
	"essayapp/internal/history"
	"essayapp/internal/importer"
	"essayapp/internal/library"
	"essayapp/internal/notes"
	"essayapp/internal/settings"
	"essayapp/internal/store"
)

// source is the content of one language: its folder and its manifest.
type source struct {
	dir string
	Manifest
}

// Result names the demo essays.
type Result struct {
	DataDir    string                      // the folder of the demo library
	SamplesDir string                      // the folder of the import samples
	IDs        map[string]map[string]int64 // language, then essay key
	Sets       map[string]settings.DemoSet // the value of tour.demo for each language
}

type seeder struct {
	sheets   *library.Sheets
	groups   *library.Groups
	importer *importer.Service
	notes    *notes.Service
	history  *history.Service
	guide    *guide.Service
}

func newSeeder(st *store.Store) seeder {
	s := seeder{
		sheets:   library.NewSheets(),
		groups:   library.NewGroups(),
		importer: importer.NewService(),
		notes:    notes.New(),
		history:  history.New(),
		guide:    guide.New(),
	}
	library.AttachSheets(s.sheets, st)
	library.AttachGroups(s.groups, st)
	importer.Attach(s.importer, st, s.sheets, nil)
	notes.Attach(s.notes, st)
	history.Attach(s.history, st, s.sheets)
	guide.Attach(s.guide, st)
	return s
}

// seed fills the library with the content of each language (contracts/demo.md "Order of work").
func seed(st *store.Store, list []source) (Result, error) {
	s := newSeeder(st)
	res := Result{IDs: map[string]map[string]int64{}, Sets: map[string]settings.DemoSet{}}
	groups := map[string]map[string]int64{}
	for _, src := range list {
		ids, err := s.makeGroups(src)
		if err != nil {
			return res, fmt.Errorf("%s: %w", src.Lang, err)
		}
		groups[src.Lang] = ids
	}
	for _, src := range list {
		res.IDs[src.Lang] = map[string]int64{}
		set := settings.DemoSet{SearchWord: src.SearchWord}
		for _, e := range src.Essays {
			if e.SampleOnly {
				continue
			}
			var group *int64
			if e.Group != nil {
				id := groups[src.Lang][*e.Group]
				group = &id
			}
			id, ref, err := s.makeEssay(src, e, group)
			if err != nil {
				return res, fmt.Errorf("%s: essay %q: %w", src.Lang, e.Key, err)
			}
			res.IDs[src.Lang][e.Key] = id
			if e.Key == "method" {
				set.RewriteRef = ref
			}
		}
		ids := res.IDs[src.Lang]
		set.Writing, set.Method, set.History, set.Guide = ids["writing"], ids["method"], ids["history"], ids["guide"]
		res.Sets[src.Lang] = set
	}
	return res, nil
}

// makeGroups gives the ids of the new groups by their keys.
func (s seeder) makeGroups(src source) (map[string]int64, error) {
	ids := map[string]int64{}
	for _, g := range src.Groups {
		var parent *int64
		if g.Parent != nil {
			id := ids[*g.Parent]
			parent = &id
		}
		group, err := s.groups.Create(parent, g.Name)
		if err == nil {
			_, err = s.groups.SetStyle(group.ID, g.Color, g.Icon)
		}
		if err != nil {
			return nil, fmt.Errorf("group %q: %w", g.Key, err)
		}
		ids[g.Key] = group.ID
	}
	return ids, nil
}

// makeEssay imports one file and adds its data. The ref is the sentence id of versions[0].
// The trash comes last, because an essay in the trash accepts no change.
func (s seeder) makeEssay(src source, e Essay, group *int64) (id int64, ref string, err error) {
	report, err := s.importer.ImportPaths([]string{filepath.Join(src.dir, e.File)}, group, src.Lang)
	if err != nil {
		return 0, "", err
	}
	file := report.Files[0]
	if !file.OK {
		return 0, "", fmt.Errorf("import of %s: %s", e.File, file.Error)
	}
	id = file.SheetID
	// The importer takes the language from the text. The manifest decides.
	meta := library.MetaPatch{Lang: &src.Lang, Topic: &e.Topic, WordTarget: e.Target}
	if _, err := s.sheets.UpdateMeta(id, meta); err != nil {
		return 0, "", err
	}
	refs, err := s.addMethod(id, src.Lang, e)
	if err != nil {
		return 0, "", err
	}
	if len(e.Versions) > 0 {
		ref = refs[e.Versions[0].Sentence]
	}
	if e.History != nil {
		if err := s.addHistory(id, *e.History); err != nil {
			return 0, "", err
		}
	}
	if g := e.Guide; g != nil {
		on := true
		if _, err := s.guide.Save(id, guide.StatePatch{Enabled: &on, CurrentStep: &g.Step, StepStates: &g.States}); err != nil {
			return 0, "", err
		}
		if _, err := s.guide.SaveReadingList(id, g.ReadingList); err != nil {
			return 0, "", err
		}
	}
	if e.Starred {
		if _, err := s.sheets.SetStarred(id, true); err != nil {
			return 0, "", err
		}
	}
	if e.Trashed {
		if _, err := s.sheets.Trash(id); err != nil {
			return 0, "", err
		}
	}
	return id, ref, nil
}
