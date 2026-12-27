# 008 G1 text: checkpoint (2026-12-27)

T001-T007 are done on `008-text`. `make check` passes (146 test files, 2220 tests, Go tests).

## What changed

- `en.json`, `ar.json`: items 1 and 2, the term choices, rows 1-36, and the small items.
- Row 33: the `start.welcome` step now has the keys `tour.next`, `tour.previous`, and `tour.exit` (`steps.ts`).
- Rows 38-40: the Arabic demo essays and the set-aside text in `manifest.json`. Row 35: `essayapp.desktop`.
- `specs/007-app-tour/contracts/tour-steps.md`: row 1 lists the three keys.

## Conflicts and choices to check

- Step 6 `missing`: item 2 says row 9 is the "first sentence". Row 9 replaces only the "no such text" sentence. The Foreign term sentence stays first.
- Row 37: no change. The spec (006 FR-009) says a restart keeps "versions". The Arabic means sentence versions (الصيغ).
- Row 22 lists 5 imperative buttons. The term table lists 6, so `tour.offer.start` is now "بدء الجولة".
- "Comfort" had no suggested text. The new section name is "Panes and settings" / "اللوحات والإعدادات".
- Row 40: the `guide` essay topic in `manifest.json` still has "سوقا" without tanween. The row names only the set-aside text.
- The small item on `writing.md:13-15` needs no change.

## Tests changed

- `steps.test.ts`: keys of `start.welcome`.
- `StepList.test.ts`: "تمت" is now "منجزة".

## Left

- The new tour capture run (T030).
- The Arabic sign-off by a native reader (a person must do this).
