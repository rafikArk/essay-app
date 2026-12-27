package search

import (
	"slices"
	"strings"
	"testing"

	"essayapp/internal/library"
)

// scEssay is one essay of the SC-002 set. A body with a "{" is a document.
type scEssay struct {
	name, title, topic string
	body               []string
	doc                string
	note               string
	trashed            bool
}

// The methodDoc holds the places that are not paragraphs: a footnote, a list, the outline,
// the set-aside material, and an unchosen sentence version.
const methodDoc = `{"type":"doc","attrs":{
	"outline":[{"id":"item0000000a","text":"Harbour tides","level":1,"color":null,"collapsed":false}],
	"setAside":[{"id":"aside000000a","slice":{"content":[{"type":"text","text":"a discarded lighthouse"}]}}]},
	"content":[
	{"type":"paragraph","attrs":{"id":"block000000a","versions":[{"id":"v1","text":"unchosen submarine"}]},
	"content":[{"type":"text","text":"Boats leave at dawn."},
	{"type":"footnote","attrs":{"id":"note0000000a","text":"Compass readings, 1907."}}]},
	{"type":"bulletList","attrs":{"id":"block000000b"},"content":[{"type":"listItem","content":[
	{"type":"paragraph","content":[{"type":"text","text":"anchors and ropes"}]}]}]}]}`

const arabicMethodDoc = `{"type":"doc","attrs":{
	"outline":[{"id":"item0000000b","text":"مَدُّ المِينَاءِ","level":1,"color":null,"collapsed":false}],
	"setAside":[{"id":"aside000000b","slice":{"content":[{"type":"text","text":"مَنَارَةٌ قديمة"}]}}]},
	"content":[
	{"type":"paragraph","attrs":{"id":"block000000c","versions":[{"id":"v1","text":"غواصة متروكة"}]},
	"content":[{"type":"text","text":"تُبْحِرُ القواربُ فَجْرًا."},
	{"type":"footnote","attrs":{"id":"note0000000b","text":"قراءات البَوْصَلَة compass."}}]}]}`

var scEnglish = []scEssay{
	{name: "river", title: "The River Nile", topic: "Water and cities",
		body: []string{"A river runs north through Cairo.", "Farmers wait for the flood."}},
	{name: "cafe", title: "Morning café", topic: "Habits",
		body: []string{"I drink coffee at the CAFE by the river."}, note: "Ask about the price of beans."},
	{name: "harbour", title: "Leaving port", doc: methodDoc},
	{name: "mixed", title: "Borrowed words", topic: "Language",
		body: []string{"The word نَهْر means river.", "Year 2024, not ٢٠٢٤."}},
	{name: "symbols", title: "Signs", body: []string{"Use and/or, (a+b), a*b, 100% and \"quotes\"."}},
	{name: "gone", title: "Old river draft", body: []string{"coffee flood anchors"}, trashed: true},
}

var scArabic = []scEssay{
	{name: "nile", title: "نَهْرُ النِّيلِ", topic: "المَاءُ والمدن",
		body: []string{"يجري النهر شمالًا عبر القاهرة.", "ينتظر الفلاحون الفيضان."}},
	{name: "writing", title: "عن الكِتَابَة", topic: "العادات",
		body: []string{"كَتَبَ الولدُ درسه.", "والكتاـــب مفتوح."}, note: "اسأل عن ثمن القهوة."},
	{name: "port", title: "مغادرة الميناء", doc: arabicMethodDoc},
	{name: "loan", title: "كلمات مستعارة", topic: "اللغة English",
		body: []string{"أمل في مدرسة على الطريق.", "عام ٢٠٢٤ و 2024، مُؤمن."}},
	{name: "mercy", title: "الرَّحْمَٰنِ", body: []string{"بسم الله الرحيم، river of light."}},
	{name: "trash", title: "مسودة النهر", body: []string{"القهوة الفيضان"}, trashed: true},
}

type scCase struct {
	query string
	want  string // names with spaces, in no order
}

var scEnglishCases = []scCase{
	{"river", "cafe mixed river"},
	{"RIVER", "cafe mixed river"},
	{"riv", "cafe mixed river"},
	{"nile", "river"},
	{`"river nile"`, "river"},
	{`"nile river"`, ""},
	{"cairo river", "river"},
	{"flood", "river"},
	{"water cities", "river"},
	{"habits", "cafe"},
	{"café", "cafe"},
	{"cafe", "cafe"}, // the Latin accent stays, the body has CAFE
	{"coffee", "cafe"},
	{"beans", "cafe"}, // a note
	{"price coffee", "cafe"},
	{"tides", "harbour"},      // the outline
	{"lighthouse", "harbour"}, // set-aside material
	{"compass", "harbour"},    // a footnote
	{"1907", "harbour"},
	{"anchors", "harbour"}, // a list
	{"dawn boats", "harbour"},
	{"submarine", ""}, // an unchosen sentence version
	{"نهر", "mixed"},
	{"نَهْر", "mixed"},
	{"means نهر", "mixed"},
	{"2024", "mixed"},
	{"٢٠٢٤", "mixed"},
	{"and/or", "symbols"},
	{"(a+b)", "symbols"},
	{"a*b", "symbols"},
	{"100%", "symbols"},
	{"quotes", "symbols"},
	{"a.b", ""},
	{"draft", ""}, // the trash
	{"zebra", ""},
	{"river zebra", ""},
}

var scArabicCases = []scCase{
	{"نهر", "nile"},
	{"نَهْر", "nile"},
	{"النيل", "nile"},
	{"نهر النيل", "nile"},
	{`"النهر شمالا"`, "nile"},
	{`"شمالا النهر"`, ""},
	{"القاهرة النهر", "nile"},
	{"الفيضان", "nile"},
	{"المدن", "nile"},
	{"الماء", "nile"},
	{"كتب", "writing"},
	{"كَتَبَ", "writing"},
	{"كتاب", "writing"}, // with a prefix, and with tatweel
	{"الكتابة", "writing"},
	{"العادات", "writing"},
	{"القهوة", "writing"}, // a note
	{"المينا", "port"},
	{"مد الميناء", "port"}, // the outline
	{"منارة", "port"},      // set-aside material
	{"البوصلة", "port"},    // a footnote
	{"compass", "port"},
	{"فجرا", "port"},
	{"تبحر القوارب", "port"},
	{"غواصة", ""}, // an unchosen sentence version
	{"english", "loan"},
	{"اللغة english", "loan"},
	{"أمل", "loan"},
	{"\u0627\u0654مل", "loan"},
	{"إمل", ""},
	{"مدرسة", "loan"},
	{"مدرسه", ""},
	{"مؤمن", "loan"},
	{"مومن", ""},
	{"٢٠٢٤", "loan"},
	{"2024", "loan"},
	{"الرحمن", "mercy"},
	{"الرحيم", "mercy"},
	{"river light", "mercy"},
	{"مسودة", ""}, // the trash
	{"زرافة", ""},
}

func TestSC002(t *testing.T) {
	for _, set := range []struct {
		name   string
		essays []scEssay
		cases  []scCase
	}{{"English", scEnglish, scEnglishCases}, {"Arabic", scArabic, scArabicCases}} {
		t.Run(set.name, func(t *testing.T) {
			if len(set.cases) < 30 {
				t.Fatalf("%d searches, want at least 30", len(set.cases))
			}
			f := newFixture(t)
			names := map[int64]string{}
			for _, e := range set.essays {
				names[f.scCreate(e)] = e.name
			}
			for _, c := range set.cases {
				got := []string{}
				for _, id := range f.found(c.query) {
					got = append(got, names[id])
				}
				slices.Sort(got)
				if want := strings.Fields(c.want); !slices.Equal(got, want) {
					t.Errorf("Query(%q) = %v, want %v", c.query, got, want)
				}
			}
		})
	}
}

func (f *fixture) scCreate(e scEssay) int64 {
	f.t.Helper()
	id := f.create(e.title, e.body...)
	if e.topic != "" {
		f.meta(id, library.MetaPatch{Topic: &e.topic})
	}
	if e.doc != "" {
		s, err := f.sheets.Get(id)
		f.ok(err)
		_, err = f.sheets.SaveContent(library.SaveRequest{ID: id, BaseRevision: s.Revision, DocJSON: e.doc})
		f.ok(err)
	}
	if e.note != "" {
		f.note(id, e.note)
	}
	if e.trashed {
		_, err := f.sheets.Trash(id)
		f.ok(err)
	}
	return id
}
