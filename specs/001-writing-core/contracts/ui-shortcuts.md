# Contract: keyboard shortcuts and editor commands

`Mod` is `Ctrl` on Linux. Each shortcut has a menu or toolbar command too. The keys stay the same in the Arabic interface.
`Ctrl+Enter` is reserved for feature 002 (outline and rewrite). Feature 001 must not bind it.

| Shortcut | Command | Scope | Requirement |
|---|---|---|---|
| `Mod-N` | New essay in the selected group | App | FR-011 |
| `Mod-Shift-N` | New group | App | FR-009 |
| `Mod-1` | Show or hide the library pane | App | FR-002 |
| `Mod-2` | Show or hide the sheet list pane | App | FR-002 |
| `Mod-0` | Show all panes | App | FR-002 |
| `Mod-,` | Open settings | App | FR-003, FR-005 |
| `Mod-F` (in sheet list) | Focus the name filter | Sheet list | FR-014 |
| `Delete` (in sheet list) | Move the selected essay to the trash | Sheet list | FR-015 |
| `F6`, `Shift-F6` | Move focus between panes | App | FR-002 |
| `Mod-B`, `Mod-I` | Bold, italic | Editor | FR-025 |
| `Mod-Shift-X` | Strikethrough | Editor | FR-025 |
| `Mod-Shift-H` | Highlight | Editor | FR-025 |
| `Mod-Alt-1` to `Mod-Alt-3` | Heading 1 to 3 | Editor | FR-023 |
| `Mod-Alt-0` | Paragraph | Editor | FR-023 |
| `Mod-Shift-8` | Bullet list | Editor | FR-023 |
| `Mod-Shift-7` | Numbered list | Editor | FR-023 |
| `Mod-Shift-9` | Checklist | Editor | FR-023 |
| `Mod-Shift-B` | Blockquote | Editor | FR-023 |
| `Mod-K` | Add or edit link | Editor | FR-024 |
| `Ctrl+click` on a link | Open the link in the default browser (`http`, `https`, `mailto` only). In view-only mode, a plain click opens it. | Editor | FR-024 |
| `Mod-Alt-F` | Add footnote at the cursor | Editor | FR-024 |
| `Mod-Shift-L` | Mark or unmark foreign term | Editor | FR-032 |
| `Alt-Shift-ArrowUp`, `Alt-Shift-ArrowDown` | Move the current block up or down | Editor | FR-026 |
| `Mod-Z`, `Mod-Shift-Z`, `Mod-Y` | Undo, redo | Editor | FR-029 |
| `Backspace` right after an auto replacement | Undo the replacement (quote or dash) | Editor | FR-028 |

**Markdown-style input rules** (WYSIWYG result, no markup kept): `# `, `## `, `### `, `- `, `* `, `1. `, `[ ] `, `> `.

**Context menu**: inside the editor, footnote editor, title, and topic, the native WebKit menu shows (spelling suggestions, Ignore Spelling, Learn Spelling, Cut, Copy, Paste). Elsewhere the frontend blocks the native menu. The frontend also blocks it on a link, because that menu has "Open Link" (FR-024).
