# Contract: Demo library and `make demo`

## `make demo`

Add to the `Makefile` after the 004 targets `package` and `pdf-check`. Add `demo` to `.PHONY`. Nothing else in the file changes.

```make
# The demo: a new library in build/demo/, then the app on it with the tour.
# DEMO_LANG=en or DEMO_LANG=ar sets the interface language. The default follows the system.
DEMO_LANG ?= system

demo:
	tools/demo/run.sh $(DEMO_LANG)
```

The target has no `build` prerequisite. `run.sh` builds only when necessary (research R19). The 004 targets and the 001 targets keep their lines.

## `tools/demo/run.sh`

Bash, `set -euo pipefail`. Runs from the repository root. Steps:

1. If `uname` is not `Linux`, print "make demo runs on Linux only." and exit 2 (research R25).
2. If `build/bin/essayapp` is missing, or a file in `main.go`, `go.mod`, `internal/`, `frontend/src/`, or `frontend/package.json` is newer, run `make build`.
3. If a demo window holds the lock of `build/demo/data/essayapp/`, print "Close the demo window first." and exit 1. Then remove `build/demo/`.
4. Run `go run -tags webkit2_41 ./tools/demo -out "$PWD/build/demo" -ui "$1"`, with Node 22 from nvm on `PATH` as the Makefile does.
5. Start `build/bin/essayapp` with these variables, in the foreground:
   - `XDG_DATA_HOME=$PWD/build/demo/data`
   - `XDG_CONFIG_HOME=$PWD/build/demo/config`
   - `XDG_CACHE_HOME=$PWD/build/demo/cache`

`HOME`, the locale, the display, and the session bus stay as they are. The own library, settings, and personal dictionary are under the normal XDG folders, which the demo does not read (FR-018).

## One running copy (`main.go`)

`SingleInstanceLock.UniqueId` is `essayapp` when the data folder is the default folder. The default folder is `app.DataDir` with a `getenv` that gives "" for `XDG_DATA_HOME`. `run.sh` sets that variable, so the demo gets its own id. For any other data folder, it is `essayapp-` plus the first 8 hex digits of the SHA-256 of the absolute data folder path (research R12). A Go test covers both cases and the Windows path rule.

## `tools/demo` command

```
go run -tags webkit2_41 ./tools/demo -out DIR [-ui system|en|ar] [-content DIR]
```

- `-out` must be an absolute path after `filepath.Abs`. If `DIR/data/essayapp/` exists, the command fails with exit 1 and changes nothing.
- `-content` is the folder of the content. The default is `tools/demo/content`, so the command runs from the repository root, as `run.sh` does. default (D113)
- The command checks the manifests of both languages before it makes a folder. default (D113)
- The command sets `XDG_DATA_HOME` and `XDG_CONFIG_HOME` for its own process to `DIR/data` and `DIR/config`. Then it opens the library with `app.DataDir` and the 001 store.
- It makes no network call (FR-022).
- Exit 0 prints one line: "Demo library: DIR/data/essayapp. Samples: DIR/samples."

Order of work, each part in its own transaction:

1. Groups of both languages (`library` 001 API).
2. Essays from the Markdown files, through the 004 importer. The manifest sets the group, the topic, star, and trash.
3. Method data: outline, links, `sentenceRef` marks, versions, set-aside material (document attributes, saved with `Sheets.SaveContent`), the word target (`UpdateMeta`), notes (002 `notes.Service`).
4. Versions (003 history service): one named version (origin `writer`), then a content change, then one automatic version (origin `before_replace_all`).
5. Guide state (006 guide service) and the reading list.
6. Import samples: the seeder imports the `sample` essay of each language into a scratch library, not the demo library. Then `model.Build` and `export.Render` give the MD, TXT, and DOCX bytes. The seeder writes them to `DIR/samples/<lang>/` as `sample.md`, `sample.txt`, and `sample.docx`. default (D113)
7. Settings: `tour.demo` with `settings.SetDemo`. `ui.language` from `-ui`. `guideIntroSeen` true, so the 006 intro never shows in the demo.

API rules from the Phase 0 audit:

- `ImportPaths` takes one group for each call. It reports a failed file in `Report.Files[i]`, not as an error. The seeder checks each `OK`.
- The importer detects the language of each file. The seeder sets `Lang` to the manifest `lang` with `UpdateMeta`.
- `SaveContent` takes the word and character counts from the caller. `countDoc` in `internal/library/counts.go` is not exported. Phase 5 exports it.
- `history.Save` takes no content. It saves the stored content at `BaseRevision`.

## `manifest.json` (one per language)

```json
{
  "lang": "en",
  "searchWord": "harbor",
  "groups": [
    { "key": "city", "name": "City essays", "color": "teal", "icon": "<001 icon name>", "parent": null },
    { "key": "walks", "name": "Walks", "color": "orange", "icon": "<001 icon name>", "parent": "city" }
  ],
  "essays": [
    {
      "key": "writing",
      "file": "writing.md",
      "group": "walks",
      "topic": "Why do old harbors shape the streets around them?",
      "starred": true,
      "trashed": false,
      "foreignTerms": [{ "text": "<exact text in the essay>", "lang": "ar" }]
    },
    {
      "key": "method",
      "file": "method.md",
      "group": "city",
      "topic": "…",
      "target": 900,
      "outline": [
        { "id": "a1b2c3d4e5f6", "text": "…", "level": 1, "color": "blue", "paragraphs": [0, 1] }
      ],
      "versions": [
        { "sentence": "<exact sentence text in the essay>", "alternatives": ["…", "…"] }
      ],
      "notes": [
        { "target": "essay", "text": "…" },
        { "target": "item:a1b2c3d4e5f6", "text": "…" },
        { "target": "sentence:<exact sentence text>", "text": "…" }
      ],
      "setAside": [
        { "text": "…", "afterParagraph": 3 }
      ]
    },
    {
      "key": "history",
      "file": "history.md",
      "group": "city",
      "topic": "…",
      "history": { "name": "First draft", "addParagraph": "…" }
    },
    {
      "key": "guide",
      "file": "guide.md",
      "group": null,
      "topic": "…",
      "guide": { "step": 5, "states": "ddsdnnnnn", "readingList": "…" }
    },
    { "key": "trash", "file": "trash.md", "group": null, "topic": "…", "trashed": true },
    { "key": "sample", "file": "sample.md", "sampleOnly": true }
  ]
}
```

Rules:

- `key` values `writing`, `method`, `history`, and `guide` fill `DemoSet`. `rewriteRef` is the `sentenceRef` id of `versions[0]`.
- One essay has the key `sample` and `sampleOnly` true. default (D113)
- `foreignTerms` is optional. It marks terms of the other language, because Markdown has no syntax for this mark. default (D113)
- The text of `foreignTerms`, `versions`, and sentence notes must occur exactly one time in the essay body. Two marked sentences must not overlap. default (D113)
- `paragraphs` are indexes of top-level blocks that are not headings. The seeder fails on an index out of range.
- `sentence` text must occur exactly one time in the essay body. The seeder fails if not.
- Outline ids are 12 characters of base 36 (002 data model). Colors and levels follow the 002 rules.
- Guide `states` has 9 characters of `n`, `d`, `s`. It must hold at least one `d` and one `s`, and `step` is between 2 and 8.

## Content checklist (FR-019, SC-005)

For each language, `tools/demo` tests check:

| Feature | Content |
|---|---|
| 001 | Nested groups with colors and icons. One starred essay. One essay in the trash. |
| 001 | `writing`: title, topic, each block type, a link to `https://example.org/`, at least two footnotes, each mark, foreign terms, and a run of the other script. One word that the speller of the essay language marks. |
| 002 | `method`: 10 to 15 outline items, at least 3 sections with colors, linked paragraphs, a word target, one sentence with 3 versions, notes on the essay, an item, and a sentence, and at least one set-aside entry. |
| 003 | `history`: one named version and one automatic version. `searchWord` matches in the `history` essay and in at least one more essay, and in the outline or a note. |
| 004 | Samples: one MD, one TXT, one DOCX for each language. Each one imports back with no failure (`ImportPaths` in a scratch library). |
| 006 | `guide`: guide on, a middle step, a reading list, states with "done" and "skipped". |

## Originality (FR-020)

- All demo text is new. The essays are about cities, harbors, walks, and markets. No real person is quoted.
- A Go test reads each content file. It fails on any term of the 006 originality list (`banned` in `frontend/src/lib/guide/originality.test.ts`). Phase 6 moves the list to a shared JSON file, which both tests read. The Go test removes the Arabic vowel marks first, as the TypeScript test does.
- The Arabic text is written in Arabic, not translated word by word. It goes on the user review list (risk K5).
