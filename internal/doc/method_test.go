package doc

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

// Item, sentence, and entry ids of 12 base-36 characters.
const (
	id1 = "aaaaaaaaaaa1"
	id2 = "aaaaaaaaaaa2"
	id3 = "aaaaaaaaaaa3"
	id4 = "aaaaaaaaaaa4"
)

func withAttrs(attrs, blocks string) string {
	return `{"type":"doc","attrs":` + attrs + `,"content":[` + blocks + `]}`
}

func text(s string) string { return `{"type":"text","text":"` + s + `"}` }

func ref(s, id string) string {
	return `{"type":"text","text":"` + s + `","marks":[{"type":"sentenceRef","attrs":{"id":"` + id + `"}}]}`
}

func item(id, txt string, level int, color string) string {
	b, _ := json.Marshal(map[string]any{"id": id, "text": txt, "level": level, "color": nil, "collapsed": false})
	if color != "" {
		return strings.Replace(string(b), `"color":null`, `"color":"`+color+`"`, 1)
	}
	return string(b)
}

const noOrigin = `{"blockId":null,"offset":null,"prevBlockId":null,"nextBlockId":null,"outlineItem":null}`

func entry(id, content, origin string) string {
	return `{"id":"` + id + `","savedAt":1766700000000,"slice":{"content":[` + content + `],"openStart":1,"openEnd":1},"origin":` + origin + `}`
}

func checkSanitize(t *testing.T, in, want string) {
	t.Helper()
	got, err := Sanitize(in)
	if err != nil {
		t.Fatal(err)
	}
	equalJSON(t, got, want)
}

// A document with each method attribute in its clean form.
func methodDoc() string {
	return withAttrs(`{
		"outline":[`+item(id1, "One", 1, "red")+`,`+item(id2, "Two", 2, "")+`],
		"versions":{"`+id3+`":{"list":[[`+text("old")+`,{"type":"hardBreak"}],null,[]],"aliases":["`+id4+`"]}},
		"setAside":[`+entry(id1, text("aside"), `{"blockId":"bbbbbbbbbbbb","offset":3,"prevBlockId":null,"nextBlockId":null,"outlineItem":"`+id1+`"}`)+`]}`,
		`{"type":"paragraph","attrs":{"id":"bbbbbbbbbbbb","outlineItem":"`+id1+`"},"content":[`+ref("S.", id3)+`]}`)
}

func TestSanitizeKeepsMethodData(t *testing.T) {
	checkSanitize(t, methodDoc(), methodDoc())
}

func TestSanitizeKeeps001Document(t *testing.T) {
	in := wrap(`{"type":"heading","attrs":{"id":"a","level":1},"content":[` + text("T") + `]},` + para(text("x")))
	checkSanitize(t, in, in)
	out, err := Sanitize(withAttrs(`{"outline":null,"versions":null,"setAside":null}`, para(text("x"))))
	if err != nil {
		t.Fatal(err)
	}
	if want := wrap(para(text("x"))); out != want {
		t.Errorf("got %s, want %s", out, want)
	}
}

// Rule 7.
func TestSanitizeDropsOtherAttrs(t *testing.T) {
	checkSanitize(t,
		withAttrs(`{"other":1,"outline":"no","versions":[],"setAside":{}}`, para(text("x"))),
		wrap(para(text("x"))))
}

// Rule 8.
func TestSanitizeOutline(t *testing.T) {
	long := strings.Repeat("ع", 1001)
	in := withAttrs(`{"outline":[
		`+item(id1, "  a"+controls+"b\nc  ", 3, "pink")+`,
		`+item("short", "bad id", 1, "")+`,
		`+item(id1, "duplicate", 1, "")+`,
		`+item(id2, long, 3, "blue")+`,
		{"id":"`+id3+`","text":"bad level","level":4},
		5,
		{"id":"`+id4+`","level":1,"color":"gray","collapsed":true,"extra":1}]}`, para(""))
	want := withAttrs(`{"outline":[
		`+item(id1, "ab c", 1, "")+`,
		`+item(id2, strings.Repeat("ع", 1000), 2, "")+`,
		{"id":"`+id4+`","text":"","level":1,"color":"gray","collapsed":true}]}`, `{"type":"paragraph"}`)
	checkSanitize(t, in, want)
}

// Rule 9 and FR-045.
func TestSanitizeVersions(t *testing.T) {
	in := withAttrs(`{"versions":{
		"`+id1+`":{"list":[[{"type":"text","text":"a`+controls+`b","marks":[{"type":"bold"},{"type":"sentenceRef","attrs":{"id":"`+id2+`"}},{"type":"underline"}]},
			{"type":"footnote","attrs":{"id":"f","text":"n"}},{"type":"paragraph","content":[`+text("c")+`,{"type":"footnote"}]}]],"aliases":["`+id2+`","bad",7,"`+id2+`"]},
		"`+id2+`":{"list":[null,[`+text("x")+`],null,"bad"]},
		"`+id3+`":{},
		"bad":{"list":[null]},
		"`+id4+`":7}}`, para(""))
	want := withAttrs(`{"versions":{
		"`+id1+`":{"list":[null,[{"type":"text","text":"ab","marks":[{"type":"bold"}]},`+text("c")+`]],"aliases":["`+id2+`"]},
		"`+id2+`":{"list":[null,[`+text("x")+`]],"aliases":[]},
		"`+id3+`":{"list":[null],"aliases":[]}}}`, `{"type":"paragraph"}`)
	checkSanitize(t, in, want)
}

// Rule 10.
func TestSanitizeSetAside(t *testing.T) {
	block := `{"type":"paragraph","attrs":{"id":"b","outlineItem":"bad"},"content":[{"type":"text","text":"a` + controls + `b"}]}`
	li := `{"type":"listItem","content":[` + para(text("li")) + `]}`
	in := withAttrs(`{"setAside":[
		`+entry(id1, block, `{"blockId":"c","offset":-1,"prevBlockId":5,"outlineItem":"bad","extra":1}`)+`,
		`+entry(id2, li+","+li, `null`)+`,
		`+entry(id3, "", noOrigin)+`,
		`+entry(id4, text(controls), noOrigin)+`,
		{"id":"`+id4+`"}, 5]}`, para(""))
	want := withAttrs(`{"setAside":[
		`+entry(id1, `{"type":"paragraph","attrs":{"id":"b","outlineItem":null},"content":[`+text("ab")+`]}`,
		`{"blockId":"c","offset":null,"prevBlockId":null,"nextBlockId":null,"outlineItem":null}`)+`,
		`+entry(id2, li+","+li, noOrigin)+`]}`, `{"type":"paragraph"}`)
	checkSanitize(t, in, want)
}

// A bad entry id must not lose the text of the writer.
func TestSanitizeSetAsideBadID(t *testing.T) {
	out, err := Sanitize(withAttrs(`{"setAside":[`+entry("bad", text("keep"), noOrigin)+`]}`, para("")))
	if err != nil {
		t.Fatal(err)
	}
	refs, err := Parse(out)
	if err != nil {
		t.Fatal(err)
	}
	list, _ := refs.Attrs["setAside"].([]any)
	if len(list) != 1 || !strings.Contains(out, "keep") {
		t.Fatalf("got %s", out)
	}
	if id, _ := list[0].(map[string]any)["id"].(string); !ValidID(id) {
		t.Errorf("id = %q", id)
	}
}

// Rules 11 and 12.
func TestSanitizeLinks(t *testing.T) {
	checkSanitize(t,
		wrap(`{"type":"paragraph","attrs":{"outlineItem":5},"content":[`+ref("a", "BAD")+`]},
			{"type":"paragraph","attrs":{"outlineItem":null},"content":[`+ref("b", id1+controls)+`]}`),
		wrap(`{"type":"paragraph","attrs":{"outlineItem":null},"content":[`+text("a")+`]},
			{"type":"paragraph","attrs":{"outlineItem":null},"content":[`+text("b")+`]}`))
}

func TestPlainTextBodyOnly(t *testing.T) {
	got, err := PlainText(methodDoc())
	if err != nil {
		t.Fatal(err)
	}
	if got != "S." {
		t.Errorf("got %q", got)
	}
}

func TestRefs(t *testing.T) {
	in := withAttrs(`{
		"outline":[`+item(id1, "One", 1, "")+`],
		"versions":{"`+id2+`":{"list":[null],"aliases":["`+id4+`"]}},
		"setAside":[`+entry(id1, `{"type":"paragraph","content":[`+ref("x", id3)+`]}`, noOrigin)+`]}`,
		`{"type":"blockquote","content":[`+para(ref("y", id2))+`]}`)
	got, err := Refs(in)
	if err != nil {
		t.Fatal(err)
	}
	want := RefSet{
		Items:     map[string]bool{id1: true},
		Sentences: map[string]bool{id2: true, id3: true},
		Aliases:   map[string]bool{id4: true},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v, want %+v", got, want)
	}
	if got, err = Refs(wrap(para(""))); err != nil || got.Items == nil || got.Sentences == nil || got.Aliases == nil {
		t.Errorf("got %+v, %v", got, err)
	}
	if _, err = Refs("nope"); err == nil {
		t.Error("bad JSON must fail")
	}
}

func TestReassignIDsInSetAside(t *testing.T) {
	aside := `{"type":"paragraph","attrs":{"id":"oldsplit0000"},"content":[` + ref("x", id3) + `]},` +
		`{"type":"blockquote","attrs":{"id":"oldaside0000"},"content":[{"type":"paragraph","attrs":{"id":"oldnested000"}}]}`
	in := withAttrs(`{
		"outline":[`+item(id1, "One", 1, "")+`],
		"setAside":[`+entry(id2, aside, `{"blockId":"oldsplit0000","offset":1,"prevBlockId":"oldprev00000","nextBlockId":"oldgone00000","outlineItem":"`+id1+`"}`)+`]}`,
		`{"type":"paragraph","attrs":{"id":"oldsplit0000","outlineItem":"`+id1+`"}},{"type":"paragraph","attrs":{"id":"oldprev00000"}}`)
	out, err := ReassignIDs(in)
	if err != nil {
		t.Fatal(err)
	}
	for _, old := range []string{"oldsplit0000", "oldaside0000", "oldnested000", "oldprev00000"} {
		if strings.Contains(out, old) {
			t.Errorf("%s stays: %s", old, out)
		}
	}
	var got struct {
		Attrs struct {
			SetAside []struct {
				ID     string
				Slice  struct{ Content []*Node }
				Origin struct{ BlockID, PrevBlockID, NextBlockID, OutlineItem string }
			}
		}
		Content []*Node
	}
	if err := json.Unmarshal([]byte(out), &got); err != nil {
		t.Fatal(err)
	}
	e := got.Attrs.SetAside[0]
	split, prev := got.Content[0].Attrs["id"], got.Content[1].Attrs["id"]
	if e.Origin.BlockID != split || e.Slice.Content[0].Attrs["id"] != split || e.Origin.PrevBlockID != prev {
		t.Errorf("origin = %+v, body ids = %v, %v", e.Origin, split, prev)
	}
	// An id with no block stays, and so do the item ids and the sentence ids.
	if e.ID != id2 || e.Origin.NextBlockID != "oldgone00000" || e.Origin.OutlineItem != id1 ||
		got.Content[0].Attrs["outlineItem"] != id1 || !strings.Contains(out, id3) {
		t.Errorf("got %s", out)
	}
}
