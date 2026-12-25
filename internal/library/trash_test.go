package library

import (
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
)

const blockDoc = `{"type":"doc","content":[{"type":"paragraph","attrs":{"id":"aaaaaaaaaaaa"},"content":[{"type":"text","text":"Body"}]}]}`

func firstID(t *testing.T, docJSON string) string {
	t.Helper()
	root, err := doc.Parse(docJSON)
	if err != nil {
		t.Fatal(err)
	}
	id, _ := root.Content[0].Attrs["id"].(string)
	return id
}

func TestMoveDuplicateStar(t *testing.T) {
	g, s, _ := newLibrary(t)
	a := group(t, g, nil, "a")
	sheet := create(t, s, "ar")
	if _, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: blockDoc, WordCount: 1, CharCount: 4}); err != nil {
		t.Fatal(err)
	}
	topic := "why?"
	if _, err := s.UpdateMeta(sheet.ID, MetaPatch{Topic: &topic}); err != nil {
		t.Fatal(err)
	}
	moved, err := s.Move(sheet.ID, &a.ID)
	if err != nil || moved.GroupID == nil || *moved.GroupID != a.ID {
		t.Fatalf("move = %+v, %v", moved, err)
	}
	missing := int64(999)
	_, err = s.Move(sheet.ID, &missing)
	wantCode(t, err, apperr.NotFound)
	_, err = s.Move(missing, nil)
	wantCode(t, err, apperr.NotFound)
	if starred, err := s.SetStarred(sheet.ID, true); err != nil || !starred.Starred {
		t.Fatalf("star = %+v, %v", starred, err)
	}

	source := get(t, s, sheet.ID)
	copied, err := s.Duplicate(sheet.ID, "Copy \u202Eof it")
	if err != nil {
		t.Fatal(err)
	}
	if copied.ID == sheet.ID || copied.Title != "Copy of it" || copied.Topic != topic || copied.Lang != "ar" ||
		copied.Starred || copied.Trashed || copied.Revision != 0 || copied.WordCount != 1 ||
		copied.CharCount != 4 || copied.Excerpt != source.Excerpt || *copied.GroupID != a.ID {
		t.Errorf("copy = %+v", copied)
	}
	if id := firstID(t, copied.DocJSON); id == "aaaaaaaaaaaa" || len(id) != 12 {
		t.Errorf("block id = %q", id)
	}
}

func TestTrashAndRestore(t *testing.T) {
	g, s, _ := newLibrary(t)
	a := group(t, g, nil, "a")
	kept, lost := create(t, s, "en"), create(t, s, "en")
	b := group(t, g, nil, "b")
	for id, to := range map[int64]int64{kept.ID: a.ID, lost.ID: b.ID} {
		if _, err := s.Move(id, &to); err != nil {
			t.Fatal(err)
		}
		if trashed, err := s.Trash(id); err != nil || !trashed.Trashed {
			t.Fatalf("trash = %+v, %v", trashed, err)
		}
	}
	_, err := s.Move(kept.ID, nil)
	wantCode(t, err, apperr.ReadOnly)
	if starred, err := s.SetStarred(kept.ID, true); err != nil || !starred.Starred {
		t.Errorf("star in trash = %+v, %v", starred, err)
	}
	if copied, err := s.Duplicate(kept.ID, "x"); err != nil || copied.Trashed {
		t.Errorf("copy from trash = %+v, %v", copied, err)
	}
	if _, err := g.Delete(b.ID); err != nil {
		t.Fatal(err)
	}
	back, err := s.Restore(kept.ID)
	if err != nil || back.Trashed || back.GroupID == nil || *back.GroupID != a.ID {
		t.Errorf("restore = %+v, %v", back, err)
	}
	top, err := s.Restore(lost.ID)
	if err != nil || top.Trashed || top.GroupID != nil {
		t.Errorf("restore without group = %+v, %v", top, err)
	}
}

func TestDeleteForever(t *testing.T) {
	s, _ := newSheets(t)
	one, two, active := create(t, s, "en"), create(t, s, "en"), create(t, s, "en")
	for _, id := range []int64{one.ID, two.ID} {
		if _, err := s.Trash(id); err != nil {
			t.Fatal(err)
		}
	}
	for _, ids := range [][]int64{{one.ID, active.ID}, {one.ID, 999}} {
		_, err := s.DeleteForever(ids)
		wantCode(t, err, apperr.InvalidInput)
		get(t, s, one.ID)
		get(t, s, active.ID)
	}
	n, err := s.DeleteForever([]int64{one.ID, two.ID, one.ID})
	if err != nil || n != 2 {
		t.Fatalf("delete = %d, %v", n, err)
	}
	_, err = s.Get(one.ID)
	wantCode(t, err, apperr.NotFound)
	if n, err := s.DeleteForever(nil); err != nil || n != 0 {
		t.Errorf("empty delete = %d, %v", n, err)
	}
}
