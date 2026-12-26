package main

// The notes of the long essay (002 TC015). Only the -notes flag adds them, so that the other
// states keep the same essay.

import (
	"encoding/json"
	"strings"

	"essayapp/internal/notes"
)

const (
	sentLead  = "auditsent001"
	sentTerm  = "auditsent002"
	sentShade = "auditsent003"
	sentAside = "auditsent004"
)

type noteText struct {
	item                                   string // a longer text for item 4, which is also written
	aside                                  string
	asideLong, asideOrigin                 string // more set-aside material
	asideList                              []string
	bullets, tasks                         []string
	intro, long, onItem, onWritten         string
	onLead, onTerm, onShade, onAside, last string
}

var noteTexts = map[string]noteText{
	"en": {
		item:        "Water cools the edge of a street, but the effect stops before the next corner",
		aside:       "A fountain in a closed yard cools nothing outside it.",
		asideLong:   "The old wind catchers, which builders call {{ملقف}} in Arabic, moved air through a house long before any machine did, and a street can learn the same lesson from them.",
		asideOrigin: "Shade first, then water.",
		asideList:   []string{"Pale paving near the schools", "Roof gardens on the depot"},
		intro:       "Before the second draft:",
		bullets:     []string{"Find the noon readings", "Ask about {{ملقف}} drawings"},
		tasks:       []string{"Records collected", "Map of shaded walks"},
		long:        "The panel asked for one number that a district office can act on, so keep the cost of each degree in view in every section",
		onItem:      "Open with the plane tree.",
		onWritten:   "Add the canal example here.",
		onLead:      "Cite the station records.",
		onTerm:      "Is the Arabic term in the first use enough?",
		onShade:     "Too short. Join it with the next sentence.",
		onAside:     "Use this if the panel asks about fountains.",
	},
	"ar": {
		item:        "الماء يبرد حواف الشارع، لكن أثره يتوقف قبل أن يصل إلى الناصية التالية",
		aside:       "النافورة في فناء مغلق لا تبرد شيئا خارجه.",
		asideLong:   "كانت ملاقف الهواء القديمة، ويسميها المهندسون {{wind catcher}} بالإنجليزية، تحرك الهواء في البيت قبل أي آلة بزمن طويل، ويستطيع الشارع أن يتعلم منها الدرس نفسه.",
		asideOrigin: "الظل أولا ثم الماء.",
		asideList:   []string{"رصف فاتح قرب المدارس", "حدائق على سطح المستودع"},
		intro:       "قبل المسودة الثانية:",
		bullets:     []string{"البحث عن قراءات الظهيرة", "السؤال عن رسوم {{wind catcher}}"},
		tasks:       []string{"جمع السجلات", "خريطة الممرات المظللة"},
		long:        "طلبت اللجنة رقما واحدا يستطيع مكتب الحي العمل به، فلتبق كلفة كل درجة حاضرة أمام القارئ في كل قسم من المقال",
		onItem:      "ابدأ بشجرة الدلب.",
		onWritten:   "أضف مثال القناة هنا.",
		onLead:      "أشر إلى سجلات محطات الرصد.",
		onTerm:      "هل يكفي المصطلح العربي عند أول استعمال؟",
		onShade:     "جملة قصيرة. صلها بالجملة التالية.",
		onAside:     "استعمل هذا إن سألت اللجنة عن النوافير.",
	},
}

// markSentence puts the sentenceRef mark on the sentence with this number in a paragraph.
// A footnote at the end of the sentence stays outside the mark.
func markSentence(p *node, number int, id string) {
	at, open := 0, []node{}
	ref := node{Type: "sentenceRef", Attrs: map[string]any{"id": id}}
	for _, n := range p.Content {
		if n.Type != "text" {
			open = append(open, n)
			continue
		}
		rest := n.Text
		for rest != "" {
			end := strings.Index(rest, ". ")
			if i := strings.Index(rest, "؟ "); i >= 0 && (end < 0 || i < end) {
				end = i + len("؟") - 1
			}
			part := rest
			if end >= 0 {
				part = rest[:end+1]
			}
			rest = rest[len(part):]
			piece := n
			piece.Text = part
			if at == number && strings.TrimSpace(part) != "" {
				piece.Marks = append(append([]node{}, n.Marks...), ref)
			}
			open = append(open, piece)
			if end >= 0 || (rest == "" && strings.HasSuffix(part, ".")) {
				at++
				// The space after the end mark is not a part of a sentence.
				if strings.HasPrefix(rest, " ") {
					open = append(open, node{Type: "text", Text: " ", Marks: n.Marks})
					rest = rest[1:]
				}
			}
		}
	}
	p.Content = open
}

// withNotes adds the sentence ids, the set-aside material, and a long item to the long essay.
func withNotes(lang string, doc node) node {
	t := noteTexts[lang]
	// Block 0 and block 1 are the lead paragraphs. Block 3 is the first body paragraph.
	markSentence(&doc.Content[0], 0, sentLead)
	markSentence(&doc.Content[0], 1, sentTerm)
	markSentence(&doc.Content[3], 0, sentShade)
	doc.Attrs["outline"].([]map[string]any)[4]["text"] = t.item
	versions := map[string]any{}
	for _, id := range []string{sentLead, sentTerm, sentShade, sentAside} {
		versions[id] = map[string]any{"list": []any{nil}, "aliases": []string{}}
	}
	doc.Attrs["versions"] = versions
	aside := para(lang, t.aside)
	markSentence(&aside, 0, sentAside)
	// Stored oldest first. The tab shows the newest first. An origin is an outline item or nothing.
	entry := func(id string, savedAt int64, item any, open int, blocks ...node) any {
		return map[string]any{
			"id": id, "savedAt": savedAt,
			"slice":  map[string]any{"content": blocks, "openStart": open, "openEnd": open},
			"origin": map[string]any{"blockId": nil, "offset": nil, "prevBlockId": nil, "nextBlockId": nil, "outlineItem": item},
		}
	}
	doc.Attrs["setAside"] = []any{
		entry("auditaside01", 1767225600000, nil, 1, aside),
		entry("auditaside02", 1767312000000, itemID(4), 0, listOf(lang, "bulletList", t.asideList)),
		entry("auditaside03", 1767398400000, itemID(0), 1, para(lang, t.asideOrigin)),
		entry("auditaside04", 1767484800000, itemID(4), 1, para(lang, t.asideLong)),
	}
	return doc
}

// notes writes the notes of the long essay, oldest first.
func (s *seeder) notes(lang string, sheetID int64) error {
	service := notes.New()
	notes.Attach(service, s.lib.Store)
	t := noteTexts[lang]
	doc := func(blocks ...node) node { return node{Type: "doc", Content: blocks} }
	plain := func(text string) node {
		if text == "" {
			return doc(node{Type: "paragraph"})
		}
		return doc(para(lang, text))
	}
	ref := func(kind, id string) notes.Target { return notes.Target{Kind: kind, Ref: &id} }
	essay := notes.Target{Kind: "essay"}
	for _, n := range []struct {
		target notes.Target
		doc    node
	}{
		{essay, doc(para(lang, t.intro), listOf(lang, "bulletList", t.bullets),
			listOf(lang, "orderedList", t.bullets), listOf(lang, "taskList", t.tasks))},
		{essay, plain(t.long)},
		{essay, plain("")},
		{ref("item", itemID(0)), plain(t.onItem)},
		{ref("item", itemID(4)), plain(t.onWritten)},
		{ref("sentence", sentLead), plain(t.onLead)},
		{ref("sentence", sentTerm), plain(t.onTerm)},
		{ref("sentence", sentShade), plain(t.onShade)},
		{ref("sentence", sentAside), plain(t.onAside)},
	} {
		made, err := service.Create(sheetID, n.target)
		if err != nil {
			return err
		}
		data, err := json.Marshal(n.doc)
		if err != nil {
			return err
		}
		if _, err := service.Save(notes.NoteSave{ID: made.ID, DocJSON: string(data)}); err != nil {
			return err
		}
	}
	return nil
}
