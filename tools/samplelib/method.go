package main

// The method data of the long essay (002 TC030).

import (
	"encoding/json"
	"fmt"
	"strings"

	"essayapp/internal/notes"
	"essayapp/internal/store"
)

const (
	versioned = 1000 // sentences with one more version
	items     = 30   // outline items, one for each of the first sections
	itemNotes = 30
	sentNotes = 69
)

func itemID(n int) string     { return fmt.Sprintf("item%08d", n) }
func sentenceID(n int) string { return fmt.Sprintf("sent%08d", n) }

// withMethod adds the sentence versions and the outline. The body text does not change.
func withMethod(root *node, lang string) {
	versions := map[string]any{}
	outline := []map[string]any{}
	sentences, paragraphs := 0, 0
	for i := range root.Content {
		block := &root.Content[i]
		if block.Type != "paragraph" {
			continue
		}
		// The first paragraph of a section is the text of an outline item.
		if paragraphs%parasPerTitle == 0 && len(outline) < items {
			n := len(outline)
			var color any
			if n%3 == 0 {
				color = []string{"red", "green", "blue"}[n/3%3]
			}
			outline = append(outline, map[string]any{
				"id": itemID(n), "text": fmt.Sprintf("%s %d", words[lang][n%len(words[lang])], n+1),
				"level": n%3 + 1, "color": color, "collapsed": false})
			block.Attrs = map[string]any{"outlineItem": itemID(n)}
		}
		paragraphs++

		parts := strings.SplitAfter(block.Content[0].Text, ". ")
		block.Content = nil
		for _, part := range parts {
			text := strings.TrimSuffix(part, " ")
			marked := node{Type: "text", Text: text}
			if sentences < versioned {
				id := sentenceID(sentences)
				marked.Marks = []node{{Type: "sentenceRef", Attrs: map[string]any{"id": id}}}
				other := []node{{Type: "text", Text: "Another form: " + text}}
				versions[id] = map[string]any{"list": []any{nil, other}, "aliases": []string{}}
				sentences++
			}
			block.Content = append(block.Content, marked)
			if text != part {
				block.Content = append(block.Content, node{Type: "text", Text: " "})
			}
		}
	}
	root.Attrs = map[string]any{"outline": outline, "versions": versions}
}

// writeNotes writes one essay note, the item notes, and the sentence notes.
func writeNotes(st *store.Store, sheetID int64, lang string) error {
	service := notes.New()
	notes.Attach(service, st)
	targets := []notes.Target{{Kind: "essay"}}
	ref := func(kind, id string) { targets = append(targets, notes.Target{Kind: kind, Ref: &id}) }
	for i := range itemNotes {
		ref("item", itemID(i))
	}
	for i := range sentNotes {
		ref("sentence", sentenceID(i*7))
	}
	data, err := json.Marshal(node{Type: "doc", Content: []node{{Type: "paragraph",
		Content: []node{{Type: "text", Text: strings.Join(words[lang][:8], " ")}}}}})
	if err != nil {
		return err
	}
	for _, target := range targets {
		made, err := service.Create(sheetID, target)
		if err != nil {
			return err
		}
		save := notes.NoteSave{ID: made.ID, BaseRevision: made.Revision, DocJSON: string(data)}
		if _, err := service.Save(save); err != nil {
			return err
		}
	}
	return nil
}
