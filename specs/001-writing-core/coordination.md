# Coordination notes: 001-writing-core

## Notes for later phases

- Phase 9, T062a: title and topic inputs use `dir` from the essay language with `unicode-bidi: isolate`, not `plaintext`. The essay language always sets the field direction (FR-021). Update the FR-031 scope note in spec.md when you do T062a.
- Footnotes are plain text in 001 and have no foreign-term mark (FR-032 note).

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 1 Setup | done | e1c13de | `make check` passes (1 Vitest smoke test, no Go tests). Window exists in X tree; pixels not checked. `jsdom` 31 needs Node 22.22.2+ (have 22.20.0): install warns. Added TipTap drag-handle peers `extension-collaboration`, `extension-node-range`. |
