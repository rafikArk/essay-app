# Quickstart: essayApp Guided Mode (006)

This guide runs the tests and checks the four user stories by hand.
Setup, prerequisites, and build commands are the same as 001: [../001-writing-core/quickstart.md](../001-writing-core/quickstart.md) sections 1 and 2.
Contracts: [contracts/](contracts/). Data model: [data-model.md](data-model.md). Reasons: [research.md](research.md).

**Start condition**: features 005 and 002 are merged into `main`, and `006-guided-mode` is rebased on it. The 002 method API, the method pane, and `tools/audit/capture.py` then exist.

## 1. Tests at the end of each phase

| Step | Command | Expected result |
|---|---|---|
| Go tests | `go test ./...` | All pass. Includes migration `000N`, `guide.Service`, the duplicate hook, the cascade, and the crash test. |
| Frontend tests | `cd frontend && npm run test` | All pass. Includes `progress`, `readingRange`, `daysSince`, `transitions`, `chain`, the prepared essay set (SC-003), i18n parity, the originality test, the shortcut registry, the token lint, and logical CSS. |
| Type check | `cd frontend && npm run check` | No errors. |
| Build | `wails build -tags webkit2_41` | `build/bin/essayapp` exists. |

## 2. Window check (end of each story phase)

Run the 005 capture tool with the states of the story ([contracts/screens.md](contracts/screens.md), "Window checks"). Run it in the background and write a log:

```bash
tools/audit/capture.py "${TMPDIR:-/tmp}/check-006-<story>" --only <states> \
  --lang en,ar --theme light,dark --size 800x600,1280x800 \
  > "${TMPDIR:-/tmp}/check-006-<story>.log" 2>&1
```

Open each image. Check direction, mirroring, clipping, contrast, the 005 hierarchy, and about 40 characters per line at 800x600. No pane must close on its own. No guide text must be cut or overlap a control (SC-006).

## 3. Prepared essays (SC-003)

`testdata/guide/essays.json` holds about 12 documents, 6 in each language. Each has a word target, a reading list, an outline, paragraphs, and versions. Each has the expected `progress` result for all nine steps. The frontend test loads each document and compares each count and each `met` value. Expected: 100% match.

## 4. Manual checks

Use a sample library with one English essay and one Arabic essay (`make sample-library`). Do each check in both essays and in both interface languages.

### US1: Turn on the guide and know the next action

1. Press `Mod-N`. Expected: the offer banner shows. Choose "Turn on guide". Expected: the "Before you start" note shows once, then step 1 with goal, actions, numbers, and done condition.
2. Ask a person who does not know the method to name the next action. Expected: under 30 seconds (SC-001).
3. Go to step 4. Choose "Skip". Expected: step 4 shows the skip mark, and step 5 is current.
4. On step 5, click step 2 in the list. Expected: step 2 is current. No other mark changes.
5. On step 6, press `Mod-Shift-G` twice. Expected: the guide turns off, then on, at step 6 with the same marks.
6. Close and reopen the app. Expected: the same step and marks. The other essay has no guide.
7. Choose "Start again" in the `more` menu and confirm. Expected: step 1, no marks. The essay text, outline, and notes do not change.
8. Close the method pane. Expected: the status bar step button stays. `Mod-4` shows the Guide tab again.

### US2: Progress from the essay

1. Set a word target of 1,000. Expected: step 2 and step 5 show a draft target of 1,250. Step 3 shows "5 to 10 entries".
2. Add 9 outline items. Open step 4. Add one more item. Expected: the count shows 10 and "Met" within 1 second (FR-019). The current step does not change.
3. Link paragraphs to 7 of the 10 items. Open step 5. Expected: "7 of 10" and a list of the 3 items without a paragraph.
4. Open step 6. Expected: each paragraph with fewer than 10 sentences and fewer than 100 words is in the list. A heading, a list, and a quote are not.
5. Mark step 4 as done. Delete two items. Expected: step 4 stays done and shows "No longer met".
6. Set a target of 200. Expected: step 3 shows "1 to 2 entries" and the advice for short essays.
7. Type in a 20,000-word essay with the Guide tab open on step 7. Expected: no visible delay (SC-004).

### US3: Arabic

1. Switch the interface to Arabic. Expected: all guide text is Arabic, the pane and the step list mirror, and no text is cut.
2. Open the Arabic essay in the English interface. Expected: the topic and the outline items in the guide read right to left.
3. In the Arabic essay, write sentences that end with `.` `?` `!` `؟` `؛`. Expected: step 6 and step 7 counts equal the 002 status bar counts.

### US4: Rebuild and finish

1. Mark step 7 as done. Open step 8. Expected: "0 days since step 7". Choose "Start rebuild" and confirm. Expected: the essay column shows only the topic and an empty outline. The Notes and Set aside tabs are disabled.
2. Write 10 new items. Close and reopen the app. Expected: the same hidden view with the 10 items.
3. Choose "Show essay" and confirm. Expected: the essay shows. Step 8 lists each paragraph with no new item.
4. Link some paragraphs to new items. Set the others aside. Expected: the list empties. No text is gone: the set-aside tab holds the other paragraphs.
5. Open the earlier draft. Expected: the essay and the old outline as they were, read-only.
6. Open step 9. Put the cursor in a paragraph. Choose "Try a paragraph". Change the copy. Choose "Keep trial". Expected: the original paragraph is in set-aside.
7. Answer "Clearly better". Expected: buttons for step 6 and step 7. Run the test again and answer "Not clearly better". Expected: "Finished" in the guide and the status bar. Type text. Expected: the mark stays.
8. Move the computer date back one week. Expected: step 8 shows "0 days".

### Robustness

1. Run 20 close-and-reopen cycles with skip, back, repeat, off, and on (SC-005). Expected: no lost state or text.
2. Kill the app with `kill -9` during step 8 and during a trial. Expected: the same view returns, and no text is lost.
3. Move the essay to the trash. Expected: the guide shows, and all its actions are disabled.
4. Duplicate an essay with a guide. Expected: the copy has the same step, marks, reading list, and earlier drafts.
5. Change the essay language. Expected: the marks stay. Counts follow the new language.
6. Disconnect the network. Run all US1 to US4 checks (SC-007).
