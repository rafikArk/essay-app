-- 001 writing-core. See specs/001-writing-core/data-model.md.
-- Later features add new migration files. They never edit this file.

CREATE TABLE groups (
    id         INTEGER PRIMARY KEY,
    parent_id  INTEGER NULL REFERENCES groups(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    color      TEXT NOT NULL DEFAULT 'none',
    icon       TEXT NOT NULL DEFAULT 'folder',
    position   INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE INDEX groups_parent_position ON groups (parent_id, position);

CREATE TABLE sheets (
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER NULL REFERENCES groups(id) ON DELETE SET NULL,
    title      TEXT NOT NULL DEFAULT '',
    topic      TEXT NOT NULL DEFAULT '',
    lang       TEXT NOT NULL CHECK (lang IN ('en', 'ar')),
    doc_json   TEXT NOT NULL,
    plain_text TEXT NOT NULL DEFAULT '',
    excerpt    TEXT NOT NULL DEFAULT '',
    name_fold  TEXT NOT NULL DEFAULT '',
    word_count INTEGER NOT NULL DEFAULT 0,
    char_count INTEGER NOT NULL DEFAULT 0,
    starred    INTEGER NOT NULL DEFAULT 0,
    trashed_at INTEGER NULL,
    revision   INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE INDEX sheets_group_trashed ON sheets (group_id, trashed_at);
CREATE INDEX sheets_starred_trashed ON sheets (starred, trashed_at);
CREATE INDEX sheets_trashed ON sheets (trashed_at);
CREATE INDEX sheets_name_fold ON sheets (name_fold);

CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
