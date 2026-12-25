# Feature extraction: essay.app (input for the spec)

Sources: https://essay.app/guide/, https://essay.app/, /plans/, /changelog/ (read 2026-12-25).
The app at write.essay.app needs a login and was not read.

## 1. Method (the /guide/ page)

The guide is a ten-step essay method. It is not app documentation. The app tools map onto it:

1. Topic as a question. Reading list: 5-10 sources per 1,000 words.
2. Outline: 10-15 sentences (10 for a 1,000-word essay). Sub-outlines for long essays.
3. First draft about 25% longer than the target. One paragraph (10-15 sentences) per outline item.
4. Edit: at least three versions of each sentence. Pick the best. Then reorder sentences and paragraphs.
5. Rebuild the outline from memory, write again, and stop when no more improvement occurs.

The app calculates the word target for the first draft (target x 1.25).

## 2. Modules

Topic, Notes, Outline, Produce, Rewrite, Reorder, Save for Later, Feedback, Cite.
Phases: Plan / Produce / Edit / Cite / Share. The app never generates prose.

## 3. Editor (Produce)

- Block-based editor: paragraphs, headings, lists, checklists, blockquotes, images, links.
- Block menu: save for later, copy, delete (undo restores). Drag to reorder blocks.
- Selection across blocks: format, convert, comment, move, delete.
- Zoom 100%-175%, remembered.
- Smart paste from Word, Google Docs, Markdown keeps structure.
- Smart typography: curly quotes, `--` to dash.
- Lists: Backspace at item start makes a paragraph. Same-type lists join. Numbering: start at N, letters, Roman.
- Undo/redo per document and per note.
- Right-click: fix spelling, add to dictionary, add link, citation, footnote.
- Spell check (en-US, en-GB, en-AU, en-CA, es). Thesaurus on right-click.
- Find and replace, "Ignore diacritics" option.
- Stats: words, characters, page count, counts for the selection.

## 4. Rewrite and Reorder

- Rewrite: many versions per sentence, compare, choose. `Cmd/Ctrl+Enter` opens the current sentence in Rewrite.
- Rewrites follow the sentence when the text moves.
- Reorder: sort sentences inside a paragraph, move paragraphs and sections.
- Save for Later: move an idea out of the essay into a note.

## 5. Outline

- Topic tree. Sections have colors. `Cmd/Ctrl+Enter` saves a topic and starts the next one.
- Notes and research attach to outline items and to sentences.

## 6. Documents and storage

- Objects: essays, notes, references. Folders with subfolders, colors, icons, stars. Trash (view-only before restore).
- Templates from any essay. Home: recent work.
- Autosave. Version history: save, name, preview, restore. Sentence-level edit history.

## 7. Import and export

- Import: PDF, DOCX, Google Docs, Markdown.
- Export: PDF, DOCX, Google Docs, Markdown. Footnotes included.
- Format window: page preview, presets, APA / MLA / Chicago / Turabian layouts, title page, running header, page numbers.

## 8. Citations

- Reference library, DOI/ISBN lookup, Crossref and Open Library search, Zotero sync.
- In-text citations, footnotes or endnotes, bibliography.

## 9. Feedback and sharing

- Comments on sentences, categories with colors, "Needs work" / "Good work". Share link (read-only).
- Classroom product (teacher assignments).

## 10. Other

- Dark mode. Keyboard: `F6` / `Shift+F6` moves between editor and panels.
- Settings panel: view, spell check, section colors, comments, toolbar tools.

## Not found on the pages

Markdown syntax list, full shortcut table, focus or typewriter mode, font list, line width,
RTL or Arabic support, tables, file format on disk.
