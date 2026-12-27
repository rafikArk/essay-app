package model

import (
	"cmp"
	"slices"
	"strings"

	"essayapp/internal/doc"
	"essayapp/internal/notes"
)

// method is the only function that reads the data of 002 (research R13, risk K8).
// It reads the topic, the outline, and the notes. It does not read versions, except
// for the alias ids, and it does not read set-aside material (FR-022).
func (b builder) method(root *doc.Node, topic string, list []notes.Note, opts Options) error {
	words := labelsFor(b.d.Lang)
	items, byID := []OutlineItem{}, map[string]string{}
	raw, _ := root.Attrs["outline"].([]any)
	for _, v := range raw {
		entry, _ := v.(map[string]any)
		id, _ := entry["id"].(string)
		text, _ := entry["text"].(string)
		text = cmp.Or(strings.TrimSpace(text), words.noText)
		byID[id] = text
		items = append(items, OutlineItem{Text: text, Level: min(max(number(entry["level"]), 1), 3)})
	}
	topic = strings.TrimSpace(topic)
	if opts.Outline && (topic != "" || len(items) > 0) {
		b.d.Outline = &Outline{Topic: topic, Items: items}
	}
	if !opts.Notes {
		return nil
	}

	sentences := sentenceTexts(root)
	list = slices.Clone(list)
	slices.SortStableFunc(list, func(a, b notes.Note) int {
		return cmp.Or(cmp.Compare(a.CreatedAt, b.CreatedAt), cmp.Compare(a.ID, b.ID))
	})
	// The footnotes of a note do not go into the list of the essay. A note has none.
	own := builder{d: &Document{Lang: b.d.Lang}}
	for _, n := range list {
		content, err := doc.Parse(n.DocJSON)
		if err != nil {
			return err
		}
		blocks := own.blocks(content.Content)
		if !hasText(blocks) {
			continue
		}
		label := words.essay
		if ref := n.Target.Ref; ref != nil {
			switch n.Target.Kind {
			case "item":
				label = cmp.Or(byID[*ref], label)
			case "sentence":
				label = cmp.Or(sentences[*ref], sentences[aliasOwner(root, *ref)], label)
			}
		}
		b.d.Notes = append(b.d.Notes, Note{Label: label, Blocks: blocks})
	}
	return nil
}

// sentenceTexts gives the text of each sentenceRef in the body.
func sentenceTexts(root *doc.Node) map[string]string {
	out := map[string]string{}
	for _, top := range root.Content {
		doc.Walk(top, func(n *doc.Node) bool {
			for _, m := range n.Marks {
				if m.Type != "sentenceRef" {
					continue
				}
				id, _ := m.Attrs["id"].(string)
				if n.Type == "hardBreak" {
					out[id] += " "
				}
				out[id] += n.Text
			}
			return true
		})
	}
	for id, text := range out {
		out[id] = strings.TrimSpace(text)
	}
	return out
}

// aliasOwner gives the sentence that a join merged the id into.
func aliasOwner(root *doc.Node, ref string) string {
	versions, _ := root.Attrs["versions"].(map[string]any)
	for id, v := range versions {
		entry, _ := v.(map[string]any)
		aliases, _ := entry["aliases"].([]any)
		if slices.Contains(aliases, any(ref)) {
			return id
		}
	}
	return ""
}

func hasText(blocks []Block) bool {
	return slices.ContainsFunc(blocks, func(b Block) bool {
		return len(b.Inlines) > 0 || hasText(b.Children)
	})
}

// Sections gives the blocks of the optional sections, which follow the body (FR-021).
// Each writer renders them as it renders the body. The result is nil when there are none.
func (d Document) Sections() []Block {
	b := builder{d: &Document{Lang: d.Lang}}
	words := labelsFor(d.Lang)
	var out []Block
	heading := func(text string) {
		block := b.footnote(text)
		block.Kind, block.Level = Heading, 1
		out = append(out, block)
	}
	if o := d.Outline; o != nil {
		heading(words.outline)
		if o.Topic != "" {
			out = append(out, b.footnote(o.Topic))
		}
		if len(o.Items) > 0 {
			out = append(out, b.outlineList(o.Items))
		}
	}
	if len(d.Notes) > 0 {
		heading(words.notes)
		for _, n := range d.Notes {
			label := b.footnote(n.Label)
			bold(label.Inlines)
			out = append(append(out, label), n.Blocks...)
		}
	}
	return out
}

// outlineList makes a nested list. The deeper items after an item are its children.
func (b builder) outlineList(items []OutlineItem) Block {
	list := Block{Kind: Bullet}
	for i := 0; i < len(items); {
		next := i + 1
		for next < len(items) && items[next].Level > items[i].Level {
			next++
		}
		item := Block{Kind: Item, Children: []Block{b.footnote(items[i].Text)}}
		if next > i+1 {
			item.Children = append(item.Children, b.outlineList(items[i+1:next]))
		}
		list.Children = append(list.Children, item)
		i = next
	}
	return list
}

func bold(inlines []Inline) {
	for i := range inlines {
		if inlines[i].Kind == Isolate {
			bold(inlines[i].Children)
		} else {
			inlines[i].Marks |= Bold
		}
	}
}

// Body gives the blocks of the essay and then the optional sections.
func (d Document) Body() []Block { return append(slices.Clip(d.Blocks), d.Sections()...) }
