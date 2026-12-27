# Checkpoint: G9 bidi (T046)

The reported fault does not exist. No product code changed.

- The tour captures (tour-09 and tour-10, ar) read "Ctrl+," and "Ctrl+/" from left to right. This is correct. Enlarge the pixels to check.
- Tooltips, menus, the shortcut list, the empty states, and the tour card already use `<bdi dir="ltr">`.
- The hidden `description` text of the tour card is a plain string for screen readers only. Screen readers read logical order, so it needs no isolate characters.
- `aria-keyshortcuts` is a fixed syntax. Do not add isolate characters to it.
- Added `frontend/src/lib/shortcutDirection.test.ts`. It holds the isolate for "Ctrl+," and "Ctrl+/" in ar.
- `make check` passes.
