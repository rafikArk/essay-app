package main

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"essayapp/internal/doc"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/notes"
)

const sentenceRef = "sentenceRef"

// edit changes the document of a sheet and saves it with new counts.
func (s seeder) edit(id int64, change func(root *doc.Node) error) (revision int64, err error) {
	sheet, err := s.sheets.Get(id)
	if err != nil {
		return 0, err
	}
	root, err := doc.Parse(sheet.DocJSON)
	if err != nil {
		return 0, err
	}
	if err := change(root); err != nil {
		return 0, err
	}
	data, err := json.Marshal(root)
	if err != nil {
		return 0, err
	}
	words, chars, err := library.CountDoc(string(data))
	if err != nil {
		return 0, err
	}
	saved, err := s.sheets.SaveContent(library.SaveRequest{
		ID: id, BaseRevision: sheet.Revision, DocJSON: string(data), WordCount: words, CharCount: chars,
	})
	return saved.Revision, err
}

// addMethod adds the marks, the method data of the document, and the notes.
// It gives the sentence id of each marked sentence.
func (s seeder) addMethod(id int64, lang string, e Essay) (map[string]string, error) {
	refs := map[string]string{}
	if len(e.ForeignTerms)+len(e.Outline)+len(e.Versions)+len(e.Notes)+len(e.SetAside) == 0 {
		return refs, nil
	}
	_, err := s.edit(id, func(root *doc.Node) error {
		for _, t := range e.ForeignTerms {
			mark := doc.Mark{Type: "foreignTerm", Attrs: map[string]any{"lang": t.Lang}}
			if err := addMark(root, t.Text, mark); err != nil {
				return err
			}
		}
		sentences := []string{}
		for _, v := range e.Versions {
			sentences = append(sentences, v.Sentence)
		}
		for _, n := range e.Notes {
			if text, ok := strings.CutPrefix(n.Target, noteSentence); ok {
				sentences = append(sentences, text)
			}
		}
		for _, text := range sentences {
			if refs[text] != "" {
				continue
			}
			refs[text] = doc.NewID()
			mark := doc.Mark{Type: sentenceRef, Attrs: map[string]any{"id": refs[text]}}
			if err := addMark(root, text, mark); err != nil {
				return err
			}
		}
		setMethodAttrs(root, e, refs)
		return nil
	})
	if err != nil {
		return nil, err
	}
	for _, n := range e.Notes {
		if err := s.addNote(id, n, refs); err != nil {
			return nil, fmt.Errorf("note %q: %w", n.Target, err)
		}
	}
	return refs, nil
}

// addMark puts mark on the one place of text. It splits the text nodes at the limits.
func addMark(root *doc.Node, text string, mark doc.Mark) error {
	found := findText(root, text)
	if len(found) != 1 {
		return fmt.Errorf("the text %q occurs %d times, not one time", text, len(found))
	}
	m, offset := found[0], 0
	var out []*doc.Node
	for _, n := range m.block.Content {
		length := len(inlineText(n))
		from := min(max(m.start-offset, 0), length)
		to := min(max(m.end-offset, 0), length)
		offset += length
		if n.Type != "text" || from == to {
			out = append(out, n)
			continue
		}
		piece := func(s string, marks []doc.Mark) {
			if s != "" {
				out = append(out, &doc.Node{Type: "text", Text: s, Marks: marks})
			}
		}
		if mark.Type == sentenceRef && slices.ContainsFunc(n.Marks, func(m doc.Mark) bool { return m.Type == sentenceRef }) {
			return fmt.Errorf("the sentence %q overlaps another marked sentence", text)
		}
		piece(n.Text[:from], n.Marks)
		piece(n.Text[from:to], append(slices.Clone(n.Marks), mark))
		piece(n.Text[to:], n.Marks)
	}
	m.block.Content = out
	return nil
}

func paragraph(text string) *doc.Node {
	return &doc.Node{
		Type:    "paragraph",
		Attrs:   map[string]any{"id": doc.NewID()},
		Content: []*doc.Node{{Type: "text", Text: text}},
	}
}

func setAttr(n *doc.Node, key string, value any) {
	if n.Attrs == nil {
		n.Attrs = map[string]any{}
	}
	n.Attrs[key] = value
}

// setMethodAttrs adds the outline, the links, the versions, and the set-aside material.
// The manifest checks give indexes that are in range.
func setMethodAttrs(root *doc.Node, e Essay, refs map[string]string) {
	blocks := bodyBlocks(root)
	var outline []any
	for _, item := range e.Outline {
		var color any
		if item.Color != "" {
			color = item.Color
		}
		outline = append(outline, map[string]any{
			"id": item.ID, "text": item.Text, "level": item.Level, "color": color, "collapsed": false,
		})
		for _, i := range item.Paragraphs {
			setAttr(blocks[i], "outlineItem", item.ID)
		}
	}
	versions := map[string]any{}
	for _, v := range e.Versions {
		// The nil slot is the chosen version. Its text is in the body.
		list := []any{nil}
		for _, alternative := range v.Alternatives {
			list = append(list, []*doc.Node{{Type: "text", Text: alternative}})
		}
		versions[refs[v.Sentence]] = map[string]any{"list": list, "aliases": []string{}}
	}
	var aside []any
	for _, a := range e.SetAside {
		block := blocks[a.AfterParagraph]
		var next any
		if i := slices.Index(root.Content, block) + 1; i < len(root.Content) {
			next = root.Content[i].Attrs["id"]
		}
		aside = append(aside, map[string]any{
			"id":      doc.NewID(),
			"savedAt": time.Now().UnixMilli(),
			"slice":   map[string]any{"content": []*doc.Node{paragraph(a.Text)}, "openStart": 0, "openEnd": 0},
			"origin": map[string]any{
				"blockId": nil, "offset": nil, "prevBlockId": block.Attrs["id"], "nextBlockId": next, "outlineItem": nil,
			},
		})
	}
	setAttr(root, "outline", outline)
	setAttr(root, "versions", versions)
	setAttr(root, "setAside", aside)
}

func (s seeder) addNote(sheetID int64, n Note, refs map[string]string) error {
	target := notes.Target{Kind: "essay"}
	if ref, ok := strings.CutPrefix(n.Target, noteItem); ok {
		target = notes.Target{Kind: "item", Ref: &ref}
	}
	if text, ok := strings.CutPrefix(n.Target, noteSentence); ok {
		ref := refs[text]
		target = notes.Target{Kind: "sentence", Ref: &ref}
	}
	note, err := s.notes.Create(sheetID, target)
	if err != nil {
		return err
	}
	data, err := json.Marshal(&doc.Node{Type: "doc", Content: []*doc.Node{paragraph(n.Text)}})
	if err != nil {
		return err
	}
	_, err = s.notes.Save(notes.NoteSave{ID: note.ID, BaseRevision: note.Revision, DocJSON: string(data)})
	return err
}

// addHistory saves a named version, adds a paragraph, and saves an automatic version.
func (s seeder) addHistory(id int64, h History) error {
	sheet, err := s.sheets.Get(id)
	if err != nil {
		return err
	}
	save := func(revision int64, name, origin string) error {
		_, err := s.history.Save(history.SaveVersionRequest{
			SheetID: id, BaseRevision: revision, Name: name, Origin: origin,
		})
		return err
	}
	if err := save(sheet.Revision, h.Name, "writer"); err != nil {
		return err
	}
	revision, err := s.edit(id, func(root *doc.Node) error {
		root.Content = append(root.Content, paragraph(h.AddParagraph))
		return nil
	})
	if err != nil {
		return err
	}
	return save(revision, "", "before_replace_all")
}
