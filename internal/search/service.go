package search

import (
	"context"
	"database/sql"
	"log"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/library"
	"essayapp/internal/store"
)

const (
	// maxResults is the limit of essays in one answer (research R19).
	maxResults = 200
	// maxPlaces is the limit of places in one result.
	maxPlaces = 3
	// trigram is the length of the shortest term that MATCH can find.
	trigram = 3
	// idleDelay is the time with no save before a saved sheet is indexed (research R18).
	idleDelay = time.Second
)

// Service is the bound search API.
type Service struct {
	ready chan struct{}
	store *store.Store
	delay time.Duration

	mu     sync.Mutex
	timers map[int64]*time.Timer // one idle timer for each saved sheet
}

// New makes a service with no store. Its methods wait for Attach.
func New() *Service {
	return &Service{ready: make(chan struct{}), delay: idleDelay, timers: map[int64]*time.Timer{}}
}

// Attach gives the open store to the service, and starts the job that indexes all stale sheets.
// It also indexes each saved sheet after a time with no save. Call it one time, before the
// app starts. It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store, sheets *library.Sheets) {
	s.store = st
	library.OnSave(sheets, s.saved)
	go func() {
		defer close(s.ready)
		// Query does the same check again and returns its error to the writer.
		if err := reindexStale(st); err != nil {
			log.Printf("search: start-up index: %v", err)
		}
	}()
}

// saved starts the idle delay of a sheet again. It does not wait for the database.
func (s *Service) saved(sheetID int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	// Reset also starts a timer again after it ran.
	if timer := s.timers[sheetID]; timer != nil {
		timer.Reset(s.delay)
		return
	}
	s.timers[sheetID] = time.AfterFunc(s.delay, func() {
		err := s.store.Tx(context.Background(), func(tx *sql.Tx) error { return Reindex(tx, sheetID) })
		// The sheet stays stale, so the next query indexes it.
		if err != nil {
			log.Printf("search: index of sheet %d: %v", sheetID, err)
		}
	})
}

// Query finds the essays that hold each term of the text. It first indexes the stale sheets,
// so the results show all saved edits (FR-031). Title matches come first.
func (s *Service) Query(q SearchQuery) (SearchResponse, error) {
	<-s.ready
	out := SearchResponse{Results: []SearchResult{}}
	terms := ParseQuery(q.Text)
	if len(terms) == 0 {
		return out, nil
	}
	if err := reindexStale(s.store); err != nil {
		return SearchResponse{}, apperr.From(err)
	}
	err := s.store.Tx(context.Background(), func(tx *sql.Tx) error {
		if err := matching(tx, terms, &out); err != nil {
			return err
		}
		for i := range out.Results {
			if err := places(tx, terms, &out.Results[i]); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return SearchResponse{}, err
	}
	return out, nil
}

// anyTerm gives a condition that is true for a row with one of the terms, and its arguments.
func anyTerm(terms []Term) (string, []any) {
	var parts []string
	var args []any
	for _, t := range terms {
		parts = append(parts, `instr(r.fold, ?) > 0`)
		args = append(args, t.Fold)
	}
	return "(" + strings.Join(parts, " OR ") + ")", args
}

// matching fills the total and the results, with no places. A sheet matches when each term
// is in one of its rows. The trash does not show.
func matching(tx *sql.Tx, terms []Term, out *SearchResponse) error {
	title, args := anyTerm(terms)
	long, short := []string{}, []string{}
	var longArgs, shortArgs []any
	for _, t := range terms {
		if utf8.RuneCountInString(t.Fold) >= trigram {
			long = append(long, ` AND s.id IN (SELECT r.sheet_id FROM search_fts
				JOIN search_rows r ON r.id = search_fts.rowid WHERE search_fts MATCH ?)`)
			// A quoted string is one phrase, so no character of the term is an operator.
			longArgs = append(longArgs, `"`+strings.ReplaceAll(t.Fold, `"`, `""`)+`"`)
		} else {
			short = append(short, ` AND EXISTS (SELECT 1 FROM search_rows r
				WHERE r.sheet_id = s.id AND instr(r.fold, ?) > 0)`)
			shortArgs = append(shortArgs, t.Fold)
		}
	}
	// The long terms come first, so instr reads only the rows of the candidate sheets.
	args = append(append(args, longArgs...), shortArgs...)
	rows, err := tx.Query(`SELECT s.id, s.group_id, s.title, s.topic, s.excerpt, s.lang, s.starred,
		s.word_count, s.created_at, s.updated_at, s.word_target, coalesce(g.name, ''),
		EXISTS (SELECT 1 FROM search_rows r WHERE r.sheet_id = s.id AND r.kind = 'title'
			AND `+title+`) AS title_match
		FROM sheets s LEFT JOIN groups g ON g.id = s.group_id
		WHERE s.trashed_at IS NULL`+strings.Join(long, "")+strings.Join(short, "")+`
		ORDER BY title_match DESC, s.updated_at DESC, s.id DESC`, args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var r SearchResult
		if err := rows.Scan(&r.Sheet.ID, &r.Sheet.GroupID, &r.Sheet.Title, &r.Sheet.Topic,
			&r.Sheet.Excerpt, &r.Sheet.Lang, &r.Sheet.Starred, &r.Sheet.WordCount, &r.Sheet.CreatedAt,
			&r.Sheet.UpdatedAt, &r.Sheet.WordTarget, &r.GroupName, &r.TitleMatch); err != nil {
			return err
		}
		if out.Total++; out.Total <= maxResults {
			out.Results = append(out.Results, r)
		}
	}
	return rows.Err()
}

// places fills the places of a result, in the order of the rows.
func places(tx *sql.Tx, terms []Term, result *SearchResult) error {
	match, args := anyTerm(terms)
	rows, err := tx.Query(`SELECT r.kind, r.ref, r.text, r.fold FROM search_rows r
		WHERE r.sheet_id = ? AND `+match+` ORDER BY r.pos`, append([]any{result.Sheet.ID}, args...)...)
	if err != nil {
		return err
	}
	defer rows.Close()
	result.Places = []Place{}
	for rows.Next() {
		var p Place
		var text, fold string
		if err := rows.Scan(&p.Kind, &p.Ref, &text, &fold); err != nil {
			return err
		}
		if len(result.Places) == maxPlaces {
			result.MorePlaces++
			continue
		}
		for _, t := range terms {
			if strings.Contains(fold, t.Fold) {
				p.Term = t.Text
				p.Before, p.Match, p.After = Snippet(text, t)
				break
			}
		}
		result.Places = append(result.Places, p)
	}
	return rows.Err()
}
