-- 006 guided mode. See specs/006-guided-mode/data-model.md.

-- One row for each essay that used the guide. No row means the default state.
CREATE TABLE guides (
    sheet_id      INTEGER PRIMARY KEY REFERENCES sheets(id) ON DELETE CASCADE,
    enabled       INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
    current_step  INTEGER NOT NULL DEFAULT 1 CHECK (current_step BETWEEN 1 AND 9),
    step_states   TEXT NOT NULL DEFAULT 'nnnnnnnnn',
    step7_done_at INTEGER NULL,
    finished_at   INTEGER NULL,
    rebuild_phase TEXT NULL CHECK (rebuild_phase IN ('outline', 'place')),
    trial_json    TEXT NULL,
    reading_list  TEXT NOT NULL DEFAULT '',
    updated_at    INTEGER NOT NULL
);

-- A read-only copy of the essay, one for each rebuild.
CREATE TABLE rebuilds (
    id         INTEGER PRIMARY KEY,
    sheet_id   INTEGER NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    title      TEXT NOT NULL,
    topic      TEXT NOT NULL,
    lang       TEXT NOT NULL CHECK (lang IN ('en', 'ar')),
    doc_json   TEXT NOT NULL,
    word_count INTEGER NOT NULL
);

CREATE INDEX rebuilds_sheet_created ON rebuilds (sheet_id, created_at);
