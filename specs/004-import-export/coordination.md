# Coordination: 004 Import, Export, and Packaging

**Start condition**: 005 is merged into `main`, and this branch is rebased on `main`. **Phase 4 also needs 002 merged into `main`.** Phases 1 to 3 need only 005.

**Tasks**: [tasks.md](tasks.md). One agent does one phase.

## Phase log

| Phase | Tasks | Content | Status | Commit | Notes |
|---|---|---|---|---|---|
| 1 | T001-T008 | Foundation | not started | | |
| 2a | T009-T012 | DOCX writer | not started | | |
| 2b | T013-T019 | Export service and dialog | not started | | |
| 3a | T020-T023 | HTML writer | not started | | |
| 3b | T024-T031 | PDF | not started | | |
| 4 | T032-T039 | MD, TXT, method material (needs 002) | not started | | |
| 5 | T040-T047 | Import core, MD and TXT | not started | | |
| 6a | T048-T053 | DOCX reader | not started | | |
| 6b | T054-T058 | Import UI | not started | | |
| 7 | T059-T065 | Package | not started | | |
| 8a | T066-T068 | Speed and documents | not started | | |
| 8b | T069-T072 | Walks | not started | | |

## Notes for later phases

### Defaults for the user to check (plan D1 to D16)

| # | Decision | Default now |
|---|---|---|
| D1 | Spec open questions 1 to 5 | Outline and notes only on request; direction characters in MD and TXT; PDF footnotes at the end; no Windows-1256; no library backup. |
| D2 | PDF engine | Hidden WebKit view in the app process. |
| D3 | Fonts in the HTML export | Named, not embedded. |
| D4 | PDF page numbers | Own stamper with vector digits, bottom center. |
| D5 | Isolation in DOCX | Unicode isolate characters plus `w:bidi`, `w:rtl`, `w:lang`. |
| D6 | DOCX checklist | `w14:checkbox` content control. |
| D7 | TXT details | Quote lines indented by 4 spaces. Import takes the title from the file name. |
| D8 | Keys | `Control+Shift+E` export, `Control+O` import. 003 and 006 must not use them. |
| D9 | Generated digits | 0 to 9 in both languages. |
| D10 | DOCX language marks on import | Only from the run's own `w:lang` of `en` or `ar` that differs from the essay language. |
| D11 | Menu entry texts | `Name=essayApp`; Arabic generic name and comment as in contracts/package.md. |
| D12 | Export result messages | Status bar text on success, error dialog on failure. |
| D13 | Heading levels on import | The lowest level becomes level 1. Levels after 3 become 3. See H2 below. |
| D14 | Package version | `app.Version` (`0.1.0`). **User must set before a public release.** |
| D15 | Package maintainer and app license | `essayApp <essayapp@localhost>`; "License: see the project owner". No `LICENSE` file. **User must set before a public release.** |
| D16 | DOCX footnote with several paragraphs on import | The paragraphs join with a space. |

### Points from the analysis (2026-12-26)

No CRITICAL finding. All 43 FRs have tasks.

- **H1**: contracts/formats.md "Round trip" asks for equal marks. MD does not record `foreignTerm` (research R9, spec Assumptions). T047 ignores `foreignTerm` in the MD round trip. Correct the contract line in Phase 5.
- **H2**: D13 breaks SC-003 for an essay with only level 2 or 3 headings. Export writes level 1 as `##`, and import moves the lowest level to 1. Proposed rule for T041: if the file has a title (`#` or style `Title`), `##` or `Heading 1` is level 1. If not, use D13. Decide before Phase 5. T001 uses level 1, so the reference round trip does not show this.
- **M1**: MD round trip can lose empty paragraphs and can join two adjacent lists. SC-003 does not name these cases.
- **M2**: SC-006 and the Arabic menu entry need a person (T064).
- **M3**: Microsoft Word is not verified for the DOCX isolates (risk K1).
- **M4**: SC-005 needs two viewers. This machine can have only one.
- **M5**: T017 and T056 use the 005 Dialog, Select, and List rows. Check their names on `main` first.
