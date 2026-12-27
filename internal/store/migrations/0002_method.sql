-- 002 method tools. See specs/002-method-tools/data-model.md.

-- NULL means no target. Go checks the range.
ALTER TABLE sheets ADD COLUMN word_target INTEGER NULL;

CREATE TABLE notes (
    id          INTEGER PRIMARY KEY,
    sheet_id    INTEGER NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
    target_kind TEXT NOT NULL CHECK (target_kind IN ('essay', 'item', 'sentence')),
    target_ref  TEXT NULL,
    doc_json    TEXT NOT NULL,
    plain_text  TEXT NOT NULL DEFAULT '',
    revision    INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
);

CREATE INDEX notes_sheet_target ON notes (sheet_id, target_kind, target_ref);
CREATE INDEX notes_sheet_created ON notes (sheet_id, created_at);
