package library

import (
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

func newLibrary(t *testing.T) (*Groups, *Sheets, *store.Store) {
	t.Helper()
	s, st := newSheets(t)
	g := NewGroups()
	AttachGroups(g, st)
	return g, s, st
}

func group(t *testing.T, g *Groups, parent *int64, name string) Group {
	t.Helper()
	out, err := g.Create(parent, name)
	if err != nil {
		t.Fatal(err)
	}
	return out
}

// children gives the names of one parent in order, and checks the positions.
func children(t *testing.T, g *Groups, parent *int64) []string {
	t.Helper()
	all, err := g.List()
	if err != nil {
		t.Fatal(err)
	}
	names := []string{}
	for _, one := range all {
		if (parent == nil) != (one.ParentID == nil) || parent != nil && *parent != *one.ParentID {
			continue
		}
		if one.Position != len(names) {
			t.Errorf("%s position = %d, want %d", one.Name, one.Position, len(names))
		}
		names = append(names, one.Name)
	}
	return names
}

func TestCreateAndRename(t *testing.T) {
	g, _, _ := newLibrary(t)
	a := group(t, g, nil, " \u202Ea ")
	group(t, g, nil, "b")
	child := group(t, g, &a.ID, "child")
	if a.Name != "a" || a.Color != "none" || a.Icon != "folder" || *child.ParentID != a.ID || child.Position != 0 {
		t.Errorf("groups = %+v %+v", a, child)
	}
	if got := children(t, g, nil); !slices.Equal(got, []string{"a", "b"}) {
		t.Errorf("top = %v", got)
	}
	renamed, err := g.Rename(a.ID, "مقالات")
	if err != nil || renamed.Name != "مقالات" {
		t.Errorf("rename = %+v, %v", renamed, err)
	}
	for _, name := range []string{"  ", strings.Repeat("x", 201)} {
		_, err = g.Create(nil, name)
		wantCode(t, err, apperr.InvalidInput)
	}
	missing := int64(999)
	_, err = g.Create(&missing, "x")
	wantCode(t, err, apperr.NotFound)
	_, err = g.Rename(missing, "x")
	wantCode(t, err, apperr.NotFound)
}

func TestMoveGroups(t *testing.T) {
	g, _, _ := newLibrary(t)
	a, b, c := group(t, g, nil, "a"), group(t, g, nil, "b"), group(t, g, nil, "c")
	child := group(t, g, &a.ID, "child")

	for _, parent := range []int64{a.ID, child.ID} {
		_, err := g.Move(a.ID, &parent, 0)
		wantCode(t, err, apperr.InvalidInput)
	}
	_, err := g.Move(a.ID, nil, -1)
	wantCode(t, err, apperr.InvalidInput)

	if _, err := g.Move(c.ID, nil, 0); err != nil {
		t.Fatal(err)
	}
	if got := children(t, g, nil); !slices.Equal(got, []string{"c", "a", "b"}) {
		t.Errorf("top = %v", got)
	}
	if _, err := g.Move(c.ID, nil, 99); err != nil {
		t.Fatal(err)
	}
	if got := children(t, g, nil); !slices.Equal(got, []string{"a", "b", "c"}) {
		t.Errorf("top = %v", got)
	}
	if _, err := g.Move(b.ID, &a.ID, 0); err != nil {
		t.Fatal(err)
	}
	if got := children(t, g, &a.ID); !slices.Equal(got, []string{"b", "child"}) {
		t.Errorf("under a = %v", got)
	}
	if got := children(t, g, nil); !slices.Equal(got, []string{"a", "c"}) {
		t.Errorf("top = %v", got)
	}
}

func TestSetStyle(t *testing.T) {
	g, _, _ := newLibrary(t)
	a := group(t, g, nil, "a")
	if len(groupColors) != 9 || len(groupIcons) != 16 {
		t.Fatalf("sets = %d colors, %d icons", len(groupColors), len(groupIcons))
	}
	got, err := g.SetStyle(a.ID, "teal", "book")
	if err != nil || got.Color != "teal" || got.Icon != "book" {
		t.Errorf("style = %+v, %v", got, err)
	}
	_, err = g.SetStyle(a.ID, "pink", "book")
	wantCode(t, err, apperr.InvalidInput)
	_, err = g.SetStyle(a.ID, "red", "rocket")
	wantCode(t, err, apperr.InvalidInput)
}

func TestDeleteGroup(t *testing.T) {
	g, s, st := newLibrary(t)
	a, keep := group(t, g, nil, "a"), group(t, g, nil, "keep")
	child := group(t, g, &a.ID, "child")
	in, deep, old, out := create(t, s, "en"), create(t, s, "ar"), create(t, s, "en"), create(t, s, "en")
	for id, to := range map[int64]int64{in.ID: a.ID, deep.ID: child.ID, old.ID: a.ID, out.ID: keep.ID} {
		if _, err := s.Move(id, &to); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := st.DB.Exec(`UPDATE sheets SET trashed_at = 1 WHERE id = ?`, old.ID); err != nil {
		t.Fatal(err)
	}

	preview, err := g.DeletePreview(a.ID)
	if err != nil || preview != (GroupDeletePreview{Subgroups: 1, Sheets: 2}) {
		t.Errorf("preview = %+v, %v", preview, err)
	}

	// A failure after the trash step keeps all data: one transaction.
	if _, err := st.DB.Exec(`CREATE TRIGGER stop BEFORE DELETE ON groups BEGIN SELECT RAISE(ABORT, 'stop'); END`); err != nil {
		t.Fatal(err)
	}
	_, err = g.Delete(a.ID)
	wantCode(t, err, apperr.Storage)
	if get(t, s, in.ID).Trashed {
		t.Error("a failed delete moved a sheet to the trash")
	}
	if _, err := st.DB.Exec(`DROP TRIGGER stop`); err != nil {
		t.Fatal(err)
	}

	moved, err := g.Delete(a.ID)
	if err != nil || moved != 2 {
		t.Fatalf("delete = %d, %v", moved, err)
	}
	for _, id := range []int64{in.ID, deep.ID, old.ID} {
		if sheet := get(t, s, id); !sheet.Trashed || sheet.GroupID != nil {
			t.Errorf("sheet = %+v", sheet.SheetSummary)
		}
	}
	if get(t, s, out.ID).Trashed {
		t.Error("the other group lost its sheet")
	}
	if got := children(t, g, nil); !slices.Equal(got, []string{"keep"}) {
		t.Errorf("top = %v", got)
	}
	_, err = g.DeletePreview(a.ID)
	wantCode(t, err, apperr.NotFound)
	_, err = g.Delete(a.ID)
	wantCode(t, err, apperr.NotFound)
}
