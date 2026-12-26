package notes_test

import (
	"reflect"
	"testing"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

// methodDoc has all method data of one essay. The set-aside entries name their places of
// origin by block id: whole blocks, and a part of the first block.
const methodDoc = `{"type":"doc","attrs":{
	"outline":[{"id":"item00000001","text":"One","level":1,"color":"red","collapsed":false}],
	"versions":{"sent00000001":{"list":[null,[{"type":"text","text":"Other."}]],"aliases":["alias0000001"]}},
	"setAside":[
		{"id":"entry0000001","savedAt":2,
			"slice":{"content":[{"type":"paragraph","attrs":{"id":"block0000009"},"content":[{"type":"text","text":"Whole.","marks":[{"type":"sentenceRef","attrs":{"id":"aside0000001"}}]}]}],"openStart":0,"openEnd":0},
			"origin":{"blockId":null,"offset":null,"prevBlockId":"block0000001","nextBlockId":"block0000002","outlineItem":null}},
		{"id":"entry0000002","savedAt":1,
			"slice":{"content":[{"type":"text","text":"part "}],"openStart":0,"openEnd":0},
			"origin":{"blockId":"block0000001","offset":2,"prevBlockId":null,"nextBlockId":null,"outlineItem":"item00000001"}}]},
	"content":[
		{"type":"paragraph","attrs":{"id":"block0000001","outlineItem":"item00000001"},"content":[{"type":"text","text":"S.","marks":[{"type":"sentenceRef","attrs":{"id":"sent00000001"}}]}]},
		{"type":"paragraph","attrs":{"id":"block0000002"},"content":[{"type":"text","text":"Last."}]}]}`

// withMethodData fills the sheet of the fixture and gives its stored document.
func (f *fixture) withMethodData() library.Sheet {
	f.t.Helper()
	f.saveSheet(methodDoc)
	target := 500
	if _, err := f.sheets.UpdateMeta(f.sheet, library.MetaPatch{WordTarget: &target}); err != nil {
		f.t.Fatal(err)
	}
	for _, to := range presentTargets() {
		f.save(f.create(to), paragraph("Note on "+to.Kind))
	}
	return f.get(f.sheet)
}

func (f *fixture) get(id int64) library.Sheet {
	f.t.Helper()
	sheet, err := f.sheets.Get(id)
	if err != nil {
		f.t.Fatal(err)
	}
	return sheet
}

// noteData gives the parts of the notes that a copy or a restore keeps.
func noteData(list []notes.Note) (out [][2]any) {
	for _, n := range list {
		out = append(out, [2]any{targets([]notes.Note{n})[0], n.DocJSON})
	}
	return
}

func parse(t *testing.T, docJSON string) *doc.Node {
	t.Helper()
	root, err := doc.Parse(docJSON)
	if err != nil {
		t.Fatal(err)
	}
	return root
}

func TestTrashAndRestoreKeepMethodData(t *testing.T) {
	f := newFixture(t)
	before, list := f.withMethodData(), f.list(f.sheet)
	f.trash()

	_, err := f.sheets.SaveContent(library.SaveRequest{ID: f.sheet, BaseRevision: before.Revision, DocJSON: paragraph("x")})
	wantCode(t, err, apperr.ReadOnly)
	_, err = f.sheets.UpdateMeta(f.sheet, library.MetaPatch{ClearWordTarget: true})
	wantCode(t, err, apperr.ReadOnly)
	if got := f.list(f.sheet); !reflect.DeepEqual(got, list) {
		t.Fatalf("notes in the trash = %+v, want %+v", got, list)
	}

	if _, err := f.sheets.Restore(f.sheet); err != nil {
		t.Fatal(err)
	}
	after := f.get(f.sheet)
	if after.DocJSON != before.DocJSON || after.WordTarget == nil || *after.WordTarget != 500 {
		t.Fatalf("restored sheet = %+v", after)
	}
	if got := f.list(f.sheet); !reflect.DeepEqual(got, list) {
		t.Fatalf("notes = %+v, want %+v", got, list)
	}
}

// A copy keeps all method data, also from the trash (FR-040).
func TestDuplicateKeepsMethodData(t *testing.T) {
	for _, trashed := range []bool{false, true} {
		f := newFixture(t)
		library.OnDuplicate(f.sheets, notes.CopyNotes)
		source, list := f.withMethodData(), f.list(f.sheet)
		if trashed {
			f.trash()
		}
		sheet, err := f.sheets.Duplicate(f.sheet, "Copy")
		if err != nil {
			t.Fatal(err)
		}
		if sheet.WordTarget == nil || *sheet.WordTarget != 500 {
			t.Fatalf("word target = %v", sheet.WordTarget)
		}
		if got := noteData(f.list(sheet.ID)); !reflect.DeepEqual(got, noteData(list)) {
			t.Fatalf("notes = %v, want %v", got, noteData(list))
		}

		old, root := parse(t, source.DocJSON), parse(t, sheet.DocJSON)
		for _, key := range []string{"outline", "versions"} {
			if !reflect.DeepEqual(root.Attrs[key], old.Attrs[key]) {
				t.Fatalf("%s = %v, want %v", key, root.Attrs[key], old.Attrs[key])
			}
		}
		if got := root.Content[0].Attrs["outlineItem"]; got != itemID {
			t.Fatalf("link = %v", got)
		}
		first, second := root.Content[0].Attrs["id"], root.Content[1].Attrs["id"]
		if first == "block0000001" || second == "block0000002" || first == second {
			t.Fatalf("block ids = %v, %v", first, second)
		}
		// The places of origin follow the new block ids, so put back works in the copy.
		entries := root.Attrs["setAside"].([]any)
		origin := func(i int) map[string]any {
			return entries[i].(map[string]any)["origin"].(map[string]any)
		}
		if origin(0)["prevBlockId"] != first || origin(0)["nextBlockId"] != second || origin(1)["blockId"] != first {
			t.Fatalf("origins = %v, %v; blocks %v, %v", origin(0), origin(1), first, second)
		}
		refs, err := doc.Refs(sheet.DocJSON)
		if err != nil || !refs.Sentences["aside0000001"] || !refs.Aliases[aliasID] {
			t.Fatalf("refs = %+v, %v", refs, err)
		}
		// The source stays.
		if got := f.get(f.sheet).DocJSON; got != source.DocJSON {
			t.Fatalf("source = %s", got)
		}
		if got := f.list(f.sheet); !reflect.DeepEqual(got, list) {
			t.Fatalf("source notes = %+v", got)
		}
	}
}

func TestDeleteForeverRemovesMethodData(t *testing.T) {
	f := newFixture(t)
	library.OnDuplicate(f.sheets, notes.CopyNotes)
	f.withMethodData()
	other, err := f.sheets.Duplicate(f.sheet, "Copy")
	if err != nil {
		t.Fatal(err)
	}
	f.trash()
	if _, err := f.sheets.DeleteForever([]int64{f.sheet}); err != nil {
		t.Fatal(err)
	}
	_, err = f.sheets.Get(f.sheet)
	wantCode(t, err, apperr.NotFound)
	// Only the notes of the copy stay.
	if got, want := f.count(), len(presentTargets()); got != want || len(f.list(other.ID)) != want {
		t.Fatalf("notes = %d, want %d", got, want)
	}
}

// A document of 001 has no method data. It opens and saves with no change.
func TestOldDocumentStays(t *testing.T) {
	f := newFixture(t)
	const old = `{"type":"doc","content":[{"type":"heading","attrs":{"id":"block0000001","level":2},"content":[{"type":"text","text":"Head"}]},{"type":"paragraph","attrs":{"id":"block0000002"},"content":[{"type":"text","marks":[{"type":"bold"}],"text":"Old."}]}]}`
	if _, err := f.st.DB.Exec(`UPDATE sheets SET doc_json = ? WHERE id = ?`, old, f.sheet); err != nil {
		t.Fatal(err)
	}
	f.create(essay)
	f.list(f.sheet)
	if got := f.get(f.sheet); got.DocJSON != old || got.WordTarget != nil {
		t.Fatalf("sheet = %+v", got)
	}
	f.saveSheet(old)
	want, got := parse(t, old), parse(t, f.get(f.sheet).DocJSON)
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("saved = %s", f.get(f.sheet).DocJSON)
	}
}
