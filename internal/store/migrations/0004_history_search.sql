-- 003 find, history, and search. See specs/003-history-search/data-model.md.

-- One row for each saved version. Only name changes after the insert.
CREATE TABLE essay_versions (
    id          INTEGER PRIMARY KEY,
    sheet_id    INTEGER NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
    created_at  INTEGER NOT NULL,
    name        TEXT NULL,
    origin      TEXT NOT NULL CHECK (origin IN ('writer', 'before_restore', 'before_replace_all')),
    format      INTEGER NOT NULL,
    title       TEXT NOT NULL,
    topic       TEXT NOT NULL,
    lang        TEXT NOT NULL CHECK (lang IN ('en', 'ar')),
    doc_json    TEXT NOT NULL,
    word_target INTEGER NULL,
    word_count  INTEGER NOT NULL,
    char_count  INTEGER NOT NULL,
    notes_json  TEXT NOT NULL
);

CREATE INDEX essay_versions_sheet_created ON essay_versions (sheet_id, created_at);

-- The search index is derived data. Go can delete and build it again at any time.
CREATE TABLE search_rows (
    id       INTEGER PRIMARY KEY,
    sheet_id INTEGER NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
    kind     TEXT NOT NULL CHECK (kind IN ('title', 'topic', 'block', 'footnote', 'outline', 'note', 'setAside')),
    ref      TEXT NULL,
    pos      INTEGER NOT NULL,
    text     TEXT NOT NULL,
    fold     TEXT NOT NULL
);

CREATE INDEX search_rows_sheet ON search_rows (sheet_id);

CREATE VIRTUAL TABLE search_fts USING fts5(
    fold,
    content = 'search_rows',
    content_rowid = 'id',
    tokenize = 'trigram'
);

-- The external content commands of FTS5. The cascade from sheets fires the delete trigger.
CREATE TRIGGER search_rows_insert AFTER INSERT ON search_rows BEGIN
    INSERT INTO search_fts (rowid, fold) VALUES (new.id, new.fold);
END;

CREATE TRIGGER search_rows_delete AFTER DELETE ON search_rows BEGIN
    INSERT INTO search_fts (search_fts, rowid, fold) VALUES ('delete', old.id, old.fold);
END;

CREATE TRIGGER search_rows_update AFTER UPDATE ON search_rows BEGIN
    INSERT INTO search_fts (search_fts, rowid, fold) VALUES ('delete', old.id, old.fold);
    INSERT INTO search_fts (rowid, fold) VALUES (new.id, new.fold);
END;

CREATE TABLE search_sheets (
    sheet_id   INTEGER PRIMARY KEY REFERENCES sheets(id) ON DELETE CASCADE,
    indexed_at INTEGER NOT NULL,
    note_count INTEGER NOT NULL,
    rule       INTEGER NOT NULL
);
