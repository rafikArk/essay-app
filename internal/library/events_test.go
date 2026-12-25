package library

import (
	"reflect"
	"testing"
)

func TestChangeEvents(t *testing.T) {
	_, st := newSheets(t)
	var seen []Change
	fake := func(event string, payload any) {
		if event != "library:changed" {
			t.Errorf("event = %q", event)
		}
		seen = append(seen, payload.(Change))
	}
	g, s := NewGroups(), NewSheets()
	EmitGroups(g, fake)
	EmitSheets(s, fake)
	AttachGroups(g, st)
	AttachSheets(s, st)

	// step checks the events of one change.
	step := func(name string, err error, want ...Change) {
		t.Helper()
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		if !reflect.DeepEqual(seen, want) {
			t.Errorf("%s: events = %v, want %v", name, seen, want)
		}
		seen = nil
	}
	groupEvent := func(id int64) Change { return Change{Kind: "group", IDs: []int64{id}} }
	sheetEvent := func(id int64) Change { return Change{Kind: "sheet", IDs: []int64{id}} }

	a, err := g.Create(nil, "a")
	step("group create", err, groupEvent(a.ID))
	_, err = g.Rename(a.ID, "b")
	step("rename", err, groupEvent(a.ID))
	_, err = g.Move(a.ID, nil, 0)
	step("group move", err, groupEvent(a.ID))
	_, err = g.SetStyle(a.ID, "red", "pen")
	step("style", err, groupEvent(a.ID))

	sheet, err := s.Create(&a.ID, "en")
	id := sheet.ID
	step("create", err, sheetEvent(id))
	_, err = s.SaveContent(SaveRequest{ID: id, DocJSON: paragraph("x")})
	step("save", err)
	title := "t"
	_, err = s.UpdateMeta(id, MetaPatch{Title: &title})
	step("meta", err, sheetEvent(id))
	_, err = s.Move(id, &a.ID)
	step("move", err, sheetEvent(id))
	_, err = s.SetStarred(id, true)
	step("star", err, sheetEvent(id))
	copied, err := s.Duplicate(id, "c")
	step("duplicate", err, sheetEvent(copied.ID))
	_, err = s.Trash(copied.ID)
	step("trash", err, sheetEvent(copied.ID))
	_, err = s.Restore(copied.ID)
	step("restore", err, sheetEvent(copied.ID))
	_, err = s.Trash(copied.ID)
	step("trash again", err, sheetEvent(copied.ID))
	_, err = s.DeleteForever([]int64{copied.ID})
	step("delete forever", err, sheetEvent(copied.ID))
	_, err = g.Delete(a.ID)
	step("group delete", err, groupEvent(a.ID), sheetEvent(id))

	// A failed change sends no event.
	if _, err := s.Move(id, nil); err == nil {
		t.Fatal("move of a trashed sheet passed")
	}
	step("failed move", nil)
}
