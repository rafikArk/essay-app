# Final review: 001-writing-core (2026-12-26)

Result: 0 critical, 2 high, 2 medium, 6 low.
`make check` passes (exit 0). The Go results came from the test cache.

## Findings

### High

1. **A save retry can leave newer text unsaved** (FR-038, FR-039).
   - Location: `frontend/src/lib/stores/saver.ts:81-86` and `:151-160`.
   - Cause: `failed` stays set while the retry runs. `changed()` then returns with no timer.
   - When the retry passes, no code starts a new save.
   - Effect: text typed during the retry stays unsaved until the next edit or a flush. A crash loses it.
   - Proof: a script ran a copy of `saver.ts`. Edit B was still unsaved 15 s later. Only A was saved.
   - Fix: after a passed cycle, if `dirty()` is true, call `run()`. Add a test.
2. **A mark splits the isolation of an English phrase in an Arabic essay** (FR-031, Principle II).
   - Location: `frontend/src/lib/editor/extensions/bidi-isolation.ts:34-50`.
   - Bold or a link inside the phrase splits the `bdi` element. The words then show in the wrong order.
   - The same split occurs for a quote against the essay direction. Words there can lose `spellcheck="false"` or spell check.
   - Source: `coordination.md`, walk Phase 16. This review did not reproduce it.

### Medium

3. **`Mod-Enter` is bound** (contracts/ui-shortcuts.md reserves `Ctrl+Enter`).
   - Location: `frontend/src/lib/editor/schema.ts:19-27`.
   - `StarterKit` includes `HardBreak`, which binds `Mod-Enter` to `setHardBreak`.
   - Fix: remove that key binding. Keep `Shift-Enter`.
4. **A footnote inside a quote splits the quote** (FR-031).
   - Location: `bidi-isolation.ts:34-50`. The cause is the same as finding 2.
   - No task covers it.

### Low

5. Go does not check the 2,000-character footnote limit (`internal/doc/sanitize.go:167`).
   A paste of HTML with `data-footnote` also skips the limit (`frontend/src/lib/editor/extensions/footnote.ts`, `parseHTML`).
6. `plan.md:57` says `unicode-bidi: plaintext` for title and topic. The code and FR-031 use `isolate`.
7. `events.md` defines `storage:error`. No Go file emits it.
   Settings errors return through the Promise, so the writer still sees them.
8. `browserUrl` percent-encodes `[` and `]` (`frontend/src/lib/editor/linkPolicy.ts:17`, `:53-58`).
   A link with an IPv6 host then does not open.
9. Not tested: a drop of a link or a file outside the editor can load it in the webview (FR-024).
   `linkPolicy.ts` blocks `dragstart` only in view-only mode. `main.go` sets no drag-and-drop option.
10. Not tested: title and topic can flag words of the other script (spec assumption on spell check).
    Location: `frontend/src/lib/components/EssayHeader.svelte`.

## Converge: spec, plan, tasks, contracts

- `tasks.md` has no open task.
- Unbuilt or wrong: findings 1 to 5. Contract drift: findings 3 and 7. Document drift: finding 6.
- USER steps stay open: SC-001, the offline walk (SC-009), Story 5 step 5, and the physical keyboard checks.
- The bidi set has 33 English and 32 Arabic cases (SC-002 needs 30 each).

## Constitution

| Principle | Result |
|---|---|
| I. Offline and private | Pass. Finding 9 needs a check. |
| II. Arabic and English are equal | Fail until finding 2 is fixed. Finding 4 is a smaller case. |
| III. The writer writes | Pass. |
| IV. Test-first for logic | Pass. Finding 1 has no test. |
| V. Simple and self-contained | Pass. The cgo bridge is small. The Yjs packages add weight (see below). |
| VI. Original design | Pass by the plan. This review did not inspect the icons or assets. |

## Recommendations for the open items

| Item | Decision | Reason |
|---|---|---|
| Marks split English text in an Arabic sentence | Fix in 001 | It breaks FR-031 and Principle II in normal writing. |
| Marks and footnotes split an opposite-direction quote | Fix in 001 | One fix for the decoration structure can cover both. |
| Drag handle pulls in Yjs | Accept | The handle works, and a custom one adds code and walk effort. |
| Open `<select>` list stays light | Accept | GTK draws it, and it stays readable. |
| Right click selects the word; `Mod-A` selects the window | Accept the first, defer the second | Spelling actions need the selection; `Mod-A` outside fields causes no data loss. |
| No spell menu on link words; URL encoding | Accept | FR-024 has priority. Finding 8 is a small separate fix. |
| Screen reader sees only drawn rows | Defer | Add it with an accessibility or search feature. |
| Go does not check the footnote limit | Accept | The editor limits input, and a rejected save is worse than a long note. |
| Actions panel stays open; old zero counts | Accept | Both are cosmetic, and an edit corrects the counts. |

## Scope of this review

Read: close and save flow, sanitizer, bidi, spell bridge, link policy, library services, and most components.
Not checked in a window. Not checked task by task against the code.

Checkpoint: the review is complete. Next: the coordinator decides on findings 1 to 4.
