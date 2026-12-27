# Checkpoint: G2 UI (branch `008-ui`)

Done: T010, T011, T012, T013. `make check` passes (2223 frontend tests).

## What changed

- T010: the `tour` icon has no dots. The pole is longer (to y=14), so the icon stays in the center of its box. `docs/design/icons.md` agrees.
- T011: a container query on the toolbar (below 248 px) shows the short label. The toolbar already used container queries.
  With the two panes open, this occurs at windows below about 1000 px. With the panes closed, the full label has space and stays.
  Below 96 px the button has no chevron, because "H1" does not fit with it at 800x600.
  The accessible name keeps the full type.
- T012: `:active` in `listRow.css`, Menu, Checkbox, Sidebar, OutlineRow, VersionCard, EssayHeader. `components.md` has the three lines.
  A selected or focused row keeps its fill. A checked box does not change.
- T013: About section in Settings, below the version and the library file. The link uses `openLink`.

## Arabic labels

- Short labels: "ف" (paragraph), "ع1", "ع2", "ع3" (headings).
- About: "حول التطبيق", "الرخصة: MIT", "الشيفرة المصدرية على GitHub", "المكوّنات المستخدمة", "Wails (رخصة MIT)",
  "خطوط Noto (رخصة OFL-1.1). ملفات Noto Naskh Arabic معدّلة: جدول GPOS فيها فارغ."

## Tests added

- `Toolbar.test.ts`: the short label, the accessible name, and the container query.
- `Settings.test.ts`: the About text and the link.

## Left

- A person checks the live press (person-only list).
- A native reader checks the new Arabic text.
- T030: check the step 9 card. The settings dialog is now taller. At 800x600 the card covers part of the About section.
