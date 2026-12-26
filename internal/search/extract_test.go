package search

import (
	"reflect"
	"testing"

	"essayapp/internal/library"
)

// Ids of the test documents, 12 base-36 characters.
const (
	blockA  = "aaaaaaaaaaaa"
	blockB  = "bbbbbbbbbbbb"
	blockC  = "cccccccccccc"
	footID  = "ffffffffffff"
	itemID  = "111111111111"
	asideID = "222222222222"
	sentID  = "333333333333"
)

const fullDoc = `{"type":"doc","attrs":{
 "outline":[{"id":"111111111111","text":"outline words","level":1},{"id":"444444444444","text":"","level":1}],
 "versions":{"333333333333":{"list":[null,[{"type":"text","text":"unchosen words"}]],"aliases":[]}},
 "setAside":[{"id":"222222222222","savedAt":1,"slice":{"openStart":0,"openEnd":0,"content":[
   {"type":"paragraph","content":[{"type":"text","text":"aside "},{"type":"footnote","attrs":{"id":"g","text":"aside note"}},{"type":"text","text":"words"}]},
   {"type":"paragraph","content":[{"type":"text","text":"second line"}]}]}}]},
"content":[
 {"type":"heading","attrs":{"id":"aaaaaaaaaaaa","level":1},"content":[{"type":"text","text":"Head"}]},
 {"type":"bulletList","attrs":{"id":"bbbbbbbbbbbb"},"content":[
   {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"كَتَ"},{"type":"text","text":"بَ","marks":[{"type":"bold"}]},
     {"type":"footnote","attrs":{"id":"ffffffffffff","text":"foot words"}},{"type":"hardBreak"},{"type":"text","text":"next"}]}]},
   {"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"item two","marks":[{"type":"sentenceRef","attrs":{"id":"333333333333"}}]}]}]}]},
 {"type":"paragraph","attrs":{"id":"cccccccccccc"}}]}`

func ref(s string) *string { return &s }

func TestExtract(t *testing.T) {
	sheet := library.Sheet{DocJSON: fullDoc}
	sheet.Title, sheet.Topic = "The Title", "The Topic"
	got := Extract(sheet, []NoteText{{ID: 7, Text: "first note"}, {ID: 8, Text: ""}, {ID: 12, Text: "ملاحظة"}})
	want := []Row{
		{Kind: "title", Text: "The Title"},
		{Kind: "topic", Text: "The Topic"},
		{Kind: "block", Ref: ref(blockA), Text: "Head"},
		{Kind: "block", Ref: ref(blockB), Text: "كَتَبَ\nnext\nitem two"},
		{Kind: "footnote", Ref: ref(footID), Text: "foot words"},
		{Kind: "outline", Ref: ref(itemID), Text: "outline words"},
		{Kind: "note", Ref: ref("7"), Text: "first note"},
		{Kind: "note", Ref: ref("12"), Text: "ملاحظة"},
		{Kind: "setAside", Ref: ref(asideID), Text: "aside words\naside note\nsecond line"},
	}
	for i := range want {
		want[i].Pos = i
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("rows:\n got %+v\nwant %+v", got, want)
	}
}

// A slice of a sentence has inline nodes at the top level.
func TestExtractInlineSlice(t *testing.T) {
	sheet := library.Sheet{DocJSON: `{"type":"doc","attrs":{"setAside":[{"id":"222222222222","slice":{"content":[
		{"type":"text","text":"one "},{"type":"text","text":"two","marks":[{"type":"italic"}]}]}}]},"content":[{"type":"paragraph"}]}`}
	got := Extract(sheet, nil)
	want := []Row{{Kind: "setAside", Ref: ref(asideID), Text: "one two"}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("rows: %+v", got)
	}
}

// An empty sheet has no rows. A bad document keeps the rows of the other places.
func TestExtractEmpty(t *testing.T) {
	sheet := library.Sheet{DocJSON: `{"type":"doc","content":[{"type":"paragraph","attrs":{"id":"aaaaaaaaaaaa"}}]}`}
	if got := Extract(sheet, nil); len(got) != 0 {
		t.Fatalf("rows: %+v", got)
	}
	sheet.Title, sheet.DocJSON = "T", "not json"
	if got := Extract(sheet, nil); len(got) != 1 || got[0].Kind != "title" {
		t.Fatalf("rows: %+v", got)
	}
}
