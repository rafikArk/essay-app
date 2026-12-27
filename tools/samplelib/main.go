// Command samplelib writes the sample library for the performance checks (SC-005, SC-006).
// It writes 1,000 essays and one 20,000-word essay under XDG_DATA_HOME.
// The long essay has sentence versions, an outline, and notes (002 SC-005).
// With -versions, the long essay also has that many named versions (003 SC-005).
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"essayapp/internal/app"
	"essayapp/internal/history"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

const (
	essays        = 1000
	longWords     = 20000
	wordsPerPara  = 80
	parasPerTitle = 8
	wordsPerSent  = 16
)

var words = map[string][]string{
	"en": strings.Fields("the writer keeps a clear argument and each paragraph adds one idea " +
		"to the essay because good structure helps the reader follow the evidence"),
	"ar": strings.Fields("يكتب الكاتب حجة واضحة وتضيف كل فقرة فكرة واحدة إلى المقال " +
		"لأن البناء الجيد يساعد القارئ على متابعة الدليل"),
}

// foreign is a word of the other language. It makes a mixed-direction run.
var foreign = map[string]string{"en": "كتاب", "ar": "Linux"}

type node struct {
	Type    string         `json:"type"`
	Attrs   map[string]any `json:"attrs,omitempty"`
	Content []node         `json:"content,omitempty"`
	Marks   []node         `json:"marks,omitempty"`
	Text    string         `json:"text,omitempty"`
}

// document gives a document of n words, with headings, and its character count.
func document(lang string, n int) (node, int) {
	root := node{Type: "doc"}
	chars := 0
	block := func(kind string, attrs map[string]any, text string) {
		chars += len([]rune(text))
		root.Content = append(root.Content,
			node{Type: kind, Attrs: attrs, Content: []node{{Type: "text", Text: text}}})
	}
	list := words[lang]
	for done, para := 0, 0; done < n; para++ {
		size := min(wordsPerPara, n-done)
		if para > 0 && para%parasPerTitle == 0 && size > 2 {
			title := list[para%len(list)] + " " + list[(para+1)%len(list)]
			block("heading", map[string]any{"level": 2}, title)
			done += 2
			size = min(wordsPerPara, n-done)
		}
		line := make([]string, size)
		for i := range line {
			line[i] = list[(para+i)%len(list)]
		}
		if size > 10 {
			line[10] = foreign[lang]
		}
		var text strings.Builder
		for i, word := range line {
			text.WriteString(word)
			switch {
			case i == size-1:
				text.WriteString(".")
			case (i+1)%wordsPerSent == 0:
				text.WriteString(". ")
			default:
				text.WriteString(" ")
			}
		}
		block("paragraph", nil, text.String())
		done += size
	}
	return root, chars
}

// add writes one essay. A nil change keeps the plain document.
func add(s *library.Sheets, lang, title string, size int, change func(*node)) (int64, error) {
	sheet, err := s.Create(nil, lang)
	if err != nil {
		return 0, err
	}
	if _, err := s.UpdateMeta(sheet.ID, library.MetaPatch{Title: &title}); err != nil {
		return 0, err
	}
	root, chars := document(lang, size)
	if change != nil {
		change(&root)
	}
	data, err := json.Marshal(root)
	if err != nil {
		return 0, err
	}
	_, err = s.SaveContent(library.SaveRequest{
		ID: sheet.ID, BaseRevision: sheet.Revision, DocJSON: string(data),
		WordCount: size, CharCount: chars,
	})
	return sheet.ID, err
}

// target gives the data folder. It refuses the real library of the user.
func target() (string, error) {
	base := os.Getenv("XDG_DATA_HOME")
	if !filepath.IsAbs(base) {
		return "", errors.New("set XDG_DATA_HOME to an absolute scratch folder")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	real, err := os.Stat(filepath.Join(home, ".local", "share"))
	if given, givenErr := os.Stat(base); err == nil && givenErr == nil && os.SameFile(real, given) {
		return "", errors.New("XDG_DATA_HOME is the real data folder")
	}
	// Not app.DataDir: on Windows it gives the real library.
	return filepath.Join(base, "essayapp"), nil
}

func run(longLang string, versions int) error {
	if words[longLang] == nil {
		return errors.New("-long must be en or ar")
	}
	dir, err := target()
	if err != nil {
		return err
	}
	lib, err := app.OpenLibrary(dir)
	if err != nil {
		return err
	}
	defer lib.Close()
	s := library.NewSheets()
	library.AttachSheets(s, lib.Store)

	old, err := s.List(library.SheetQuery{Scope: "all", Sort: "created", Order: "asc"})
	if err != nil {
		return err
	}
	if len(old) > 0 {
		return fmt.Errorf("the library in %s is not empty", dir)
	}
	for i := 1; i <= essays; i++ {
		lang, title := "en", fmt.Sprintf("Essay %04d", i)
		if i%2 == 0 {
			lang, title = "ar", fmt.Sprintf("مقال %04d", i)
		}
		if _, err := add(s, lang, title, 200, nil); err != nil {
			return err
		}
	}
	// The long essay is the last one, so it is at the top of the list.
	id, err := add(s, longLang, "Long essay", longWords, func(root *node) { withMethod(root, longLang) })
	if err != nil {
		return err
	}
	if err := writeNotes(lib.Store, id, longLang); err != nil {
		return err
	}
	if err := writeVersions(lib.Store, s, id, versions); err != nil {
		return err
	}
	fmt.Printf("wrote %d essays and one %d-word essay in %s\n", essays, longWords, dir)
	return nil
}

// writeVersions saves n named versions of the essay.
func writeVersions(st *store.Store, sheets *library.Sheets, id int64, n int) error {
	sheet, err := sheets.Get(id)
	if err != nil {
		return err
	}
	h := history.New()
	history.Attach(h, st, sheets)
	for i := 1; i <= n; i++ {
		_, err := h.Save(history.SaveVersionRequest{
			SheetID: id, BaseRevision: sheet.Revision,
			Name: fmt.Sprintf("Version %03d", i), Origin: "writer",
		})
		if err != nil {
			return err
		}
	}
	return nil
}

func main() {
	long := flag.String("long", "ar", "language of the 20,000-word essay: en or ar")
	versions := flag.Int("versions", 0, "number of named versions of the long essay")
	flag.Parse()
	if err := run(*long, *versions); err != nil {
		log.Fatal(err)
	}
}
