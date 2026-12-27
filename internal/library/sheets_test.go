package library

import (
	"database/sql"
	"errors"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/store"
)

const emptyDoc = `{"type":"doc","content":[{"type":"paragraph"}]}`

// openSheets gives a service on the library at path. The test closes the store.
func openSheets(t testing.TB, path string) (*Sheets, *store.Store) {
	t.Helper()
	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	s := NewSheets()
	AttachSheets(s, st)
	return s, st
}

func newSheets(t testing.TB) (*Sheets, *store.Store) {
	t.Helper()
	return openSheets(t, filepath.Join(t.TempDir(), "library.db"))
}

func create(t *testing.T, s *Sheets, lang string) Sheet {
	t.Helper()
	sheet, err := s.Create(nil, lang)
	if err != nil {
		t.Fatal(err)
	}
	return sheet
}

func get(t *testing.T, s *Sheets, id int64) Sheet {
	t.Helper()
	sheet, err := s.Get(id)
	if err != nil {
		t.Fatal(err)
	}
	return sheet
}

func paragraph(text string) string {
	return `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"` + text + `"}]}]}`
}

// derived reads the columns that no method returns.
func derived(t *testing.T, st *store.Store, id int64) (plain, excerpt, nameFold string) {
	t.Helper()
	err := st.DB.QueryRow(`SELECT plain_text, excerpt, name_fold FROM sheets WHERE id = ?`, id).
		Scan(&plain, &excerpt, &nameFold)
	if err != nil {
		t.Fatal(err)
	}
	return
}

func wantCode(t *testing.T, err error, code apperr.Code) {
	t.Helper()
	var e *apperr.Error
	if !errors.As(err, &e) || e.Code != code {
		t.Fatalf("error = %v, want code %s", err, code)
	}
}

func ptr[T any](v T) *T { return &v }

func trash(t *testing.T, st *store.Store, id int64) {
	t.Helper()
	if _, err := st.DB.Exec(`UPDATE sheets SET trashed_at = 1 WHERE id = ?`, id); err != nil {
		t.Fatal(err)
	}
}

func TestCreate(t *testing.T) {
	s, _ := newSheets(t)
	sheet := create(t, s, "ar")
	if sheet.ID <= 0 || sheet.GroupID != nil || sheet.Lang != "ar" || sheet.Title != "" || sheet.Topic != "" {
		t.Errorf("sheet = %+v", sheet)
	}
	if sheet.DocJSON != emptyDoc || sheet.Revision != 0 || sheet.Trashed || sheet.Starred {
		t.Errorf("sheet = %+v", sheet)
	}
	if sheet.CreatedAt <= 0 || sheet.UpdatedAt != sheet.CreatedAt {
		t.Errorf("times = %d, %d", sheet.CreatedAt, sheet.UpdatedAt)
	}
	if got := get(t, s, sheet.ID); got.DocJSON != emptyDoc {
		t.Errorf("stored doc = %s", got.DocJSON)
	}
}

func TestCreateInGroup(t *testing.T) {
	s, st := newSheets(t)
	_, err := st.DB.Exec(`INSERT INTO groups (id, name, position, created_at, updated_at) VALUES (7, 'g', 0, 1, 1)`)
	if err != nil {
		t.Fatal(err)
	}
	sheet, err := s.Create(ptr(int64(7)), "en")
	if err != nil {
		t.Fatal(err)
	}
	if sheet.GroupID == nil || *sheet.GroupID != 7 {
		t.Errorf("groupId = %v", sheet.GroupID)
	}
	_, err = s.Create(ptr(int64(8)), "en")
	wantCode(t, err, apperr.NotFound)
	_, err = s.Create(nil, "fr")
	wantCode(t, err, apperr.InvalidInput)
}

func TestNotFound(t *testing.T) {
	s, _ := newSheets(t)
	_, err := s.Get(99)
	wantCode(t, err, apperr.NotFound)
	_, err = s.SaveContent(SaveRequest{ID: 99, DocJSON: emptyDoc})
	wantCode(t, err, apperr.NotFound)
	_, err = s.UpdateMeta(99, MetaPatch{Title: ptr("x")})
	wantCode(t, err, apperr.NotFound)
}

func TestSaveContent(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	long := strings.Repeat("é", 130)
	res, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: paragraph("a\u202Eb " + long), WordCount: 2, CharCount: 133})
	if err != nil {
		t.Fatal(err)
	}
	if res.Revision != 1 || res.UpdatedAt < sheet.UpdatedAt {
		t.Errorf("result = %+v", res)
	}
	got := get(t, s, sheet.ID)
	if got.DocJSON != paragraph("ab "+long) || got.Revision != 1 || got.WordCount != 2 || got.CharCount != 133 || got.UpdatedAt != res.UpdatedAt {
		t.Errorf("sheet = %+v", got)
	}
	plain, excerpt, nameFold := derived(t, st, sheet.ID)
	wantExcerpt := "ab " + strings.Repeat("é", 117)
	if plain != "ab "+long || excerpt != wantExcerpt || nameFold != wantExcerpt || got.Excerpt != wantExcerpt {
		t.Errorf("plain = %q, excerpt = %q, name_fold = %q", plain, excerpt, nameFold)
	}
}

func TestSaveContentRejects(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	if _, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: paragraph("one")}); err != nil {
		t.Fatal(err)
	}
	_, err := s.SaveContent(SaveRequest{ID: sheet.ID, BaseRevision: 0, DocJSON: paragraph("stale")})
	wantCode(t, err, apperr.Conflict)
	_, err = s.SaveContent(SaveRequest{ID: sheet.ID, BaseRevision: 1, DocJSON: `{`})
	wantCode(t, err, apperr.InvalidInput)
	_, err = s.SaveContent(SaveRequest{ID: sheet.ID, BaseRevision: 1, DocJSON: emptyDoc, WordCount: -1})
	wantCode(t, err, apperr.InvalidInput)
	trash(t, st, sheet.ID)
	_, err = s.SaveContent(SaveRequest{ID: sheet.ID, BaseRevision: 1, DocJSON: paragraph("two")})
	wantCode(t, err, apperr.ReadOnly)
	_, err = s.UpdateMeta(sheet.ID, MetaPatch{Title: ptr("x")})
	wantCode(t, err, apperr.ReadOnly)

	got := get(t, s, sheet.ID)
	if got.DocJSON != paragraph("one") || got.Revision != 1 || got.Title != "" || !got.Trashed {
		t.Errorf("a rejected call changed the sheet: %+v", got)
	}
}

func TestUpdateMeta(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	if _, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: paragraph("Body Text"), WordCount: 2, CharCount: 9}); err != nil {
		t.Fatal(err)
	}
	check := func(wantFold string) {
		t.Helper()
		plain, excerpt, nameFold := derived(t, st, sheet.ID)
		if plain != "Body Text" || excerpt != "Body Text" || nameFold != wantFold {
			t.Errorf("plain = %q, excerpt = %q, name_fold = %q, want %q", plain, excerpt, nameFold, wantFold)
		}
	}

	sum, err := s.UpdateMeta(sheet.ID, MetaPatch{Topic: ptr("Why\u2067 Not?")})
	if err != nil {
		t.Fatal(err)
	}
	if sum.Topic != "Why Not?" || sum.Title != "" || sum.Lang != "en" || sum.Excerpt != "Body Text" {
		t.Errorf("summary = %+v", sum)
	}
	check("why not?")

	if sum, err = s.UpdateMeta(sheet.ID, MetaPatch{Title: ptr("\u200FMy Title")}); err != nil {
		t.Fatal(err)
	}
	if sum.Title != "My Title" || sum.Topic != "Why Not?" {
		t.Errorf("summary = %+v", sum)
	}
	check("my title")

	if _, err = s.UpdateMeta(sheet.ID, MetaPatch{Title: ptr(""), Topic: ptr("")}); err != nil {
		t.Fatal(err)
	}
	check("body text")

	// A language change keeps the text.
	if sum, err = s.UpdateMeta(sheet.ID, MetaPatch{Lang: ptr("ar")}); err != nil {
		t.Fatal(err)
	}
	got := get(t, s, sheet.ID)
	if sum.Lang != "ar" || got.DocJSON != paragraph("Body Text") || got.Revision != 1 || got.WordCount != 2 {
		t.Errorf("sheet = %+v", got)
	}

	// A content save keeps the title as the name.
	if _, err = s.UpdateMeta(sheet.ID, MetaPatch{Title: ptr("Kept")}); err != nil {
		t.Fatal(err)
	}
	if _, err = s.SaveContent(SaveRequest{ID: sheet.ID, BaseRevision: 1, DocJSON: paragraph("Body Text")}); err != nil {
		t.Fatal(err)
	}
	check("kept")
}

func TestUpdateMetaRejects(t *testing.T) {
	s, _ := newSheets(t)
	sheet := create(t, s, "en")
	for name, patch := range map[string]MetaPatch{
		"lang":  {Lang: ptr("fr")},
		"title": {Title: ptr(strings.Repeat("ع", 501))},
		"topic": {Topic: ptr(strings.Repeat("ع", 1001))},
	} {
		if _, err := s.UpdateMeta(sheet.ID, patch); err == nil {
			t.Errorf("%s: no error", name)
		} else {
			wantCode(t, err, apperr.InvalidInput)
		}
	}
	_, err := s.UpdateMeta(sheet.ID, MetaPatch{
		Title: ptr(strings.Repeat("ع", 500)),
		Topic: ptr(strings.Repeat("ع", 1000)),
	})
	if err != nil {
		t.Errorf("limit values: %v", err)
	}
}

func TestSaveListener(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	var seen []int64
	var revision int64
	OnSave(s, func(id int64) {
		seen = append(seen, id)
		// A query on the one connection blocks if the transaction is still open.
		if err := st.DB.QueryRow(`SELECT revision FROM sheets WHERE id = ?`, id).Scan(&revision); err != nil {
			t.Error(err)
		}
	})
	if _, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: emptyDoc}); err != nil {
		t.Fatal(err)
	}
	_, err := s.SaveContent(SaveRequest{ID: sheet.ID, DocJSON: emptyDoc})
	wantCode(t, err, apperr.Conflict)
	if len(seen) != 1 || seen[0] != sheet.ID || revision != 1 {
		t.Errorf("seen = %v, revision = %d", seen, revision)
	}
}

func wantTarget(t *testing.T, got *int, want int) {
	t.Helper()
	if want == 0 && got != nil || want != 0 && (got == nil || *got != want) {
		t.Errorf("wordTarget = %v, want %d (0 is none)", got, want)
	}
}

func TestWordTarget(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	wantTarget(t, sheet.WordTarget, 0)

	for _, target := range []int{1, 1_000_000, 1000} {
		sum, err := s.UpdateMeta(sheet.ID, MetaPatch{WordTarget: ptr(target)})
		if err != nil {
			t.Fatal(err)
		}
		wantTarget(t, sum.WordTarget, target)
	}
	for name, patch := range map[string]MetaPatch{
		"zero":            {WordTarget: ptr(0)},
		"too large":       {WordTarget: ptr(1_000_001)},
		"value and clear": {WordTarget: ptr(5), ClearWordTarget: true},
	} {
		t.Run(name, func(t *testing.T) {
			_, err := s.UpdateMeta(sheet.ID, patch)
			wantCode(t, err, apperr.InvalidInput)
		})
	}

	// Another change keeps the target.
	if _, err := s.UpdateMeta(sheet.ID, MetaPatch{Title: ptr("T")}); err != nil {
		t.Fatal(err)
	}
	wantTarget(t, get(t, s, sheet.ID).WordTarget, 1000)
	list, err := s.List(SheetQuery{Scope: "all", Sort: "updated", Order: "desc"})
	if err != nil || len(list) != 1 {
		t.Fatalf("list = %+v, %v", list, err)
	}
	wantTarget(t, list[0].WordTarget, 1000)
	copied, err := s.Duplicate(sheet.ID, "copy")
	if err != nil {
		t.Fatal(err)
	}
	wantTarget(t, copied.WordTarget, 1000)

	sum, err := s.UpdateMeta(sheet.ID, MetaPatch{ClearWordTarget: true})
	if err != nil {
		t.Fatal(err)
	}
	wantTarget(t, sum.WordTarget, 0)
	wantTarget(t, get(t, s, sheet.ID).WordTarget, 0)

	trash(t, st, sheet.ID)
	_, err = s.UpdateMeta(sheet.ID, MetaPatch{WordTarget: ptr(5)})
	wantCode(t, err, apperr.ReadOnly)
}

func TestDuplicateHook(t *testing.T) {
	s, st := newSheets(t)
	sheet := create(t, s, "en")
	var calls [][2]int64
	fail := false
	for range 2 {
		OnDuplicate(s, func(tx *sql.Tx, fromID, toID int64) error {
			calls = append(calls, [2]int64{fromID, toID})
			// The new row is visible only in the transaction of the copy.
			if _, err := tx.Exec(`UPDATE sheets SET topic = topic || 'h' WHERE id = ?`, toID); err != nil {
				return err
			}
			if fail {
				return apperr.New(apperr.ReadOnly, "stop")
			}
			return nil
		})
	}
	copied, err := s.Duplicate(sheet.ID, "copy")
	if err != nil {
		t.Fatal(err)
	}
	want := [][2]int64{{sheet.ID, copied.ID}, {sheet.ID, copied.ID}}
	if !slices.Equal(calls, want) || copied.Topic != "hh" {
		t.Errorf("calls = %v, topic = %q", calls, copied.Topic)
	}

	fail = true
	_, err = s.Duplicate(sheet.ID, "copy")
	wantCode(t, err, apperr.ReadOnly)
	var n int
	if err := st.DB.QueryRow(`SELECT count(*) FROM sheets`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 2 {
		t.Errorf("sheets = %d, want 2", n)
	}
}
