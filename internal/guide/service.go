// Package guide stores the state of guided mode (contracts/go-bindings.md "guide.Service").
package guide

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
)

const (
	noStates       = "nnnnnnnnn"
	maxReadingList = 50_000 // characters
)

var statesForm = regexp.MustCompile(`^[nds]{9}$`)

// Service is the bound guide API.
type Service struct {
	ready chan struct{}
	store *store.Store
}

// New makes a service with no store. Its methods wait for Attach.
func New() *Service { return &Service{ready: make(chan struct{})} }

// Attach gives the open store to the service. Call it one time.
// It is not a method, because Wails binds each exported method.
func Attach(s *Service, st *store.Store) {
	s.store = st
	close(s.ready)
}

// tx waits for the store, and then runs fn in one transaction.
func (s *Service) tx(fn func(tx *sql.Tx) error) error {
	<-s.ready
	return s.store.Tx(context.Background(), fn)
}

// Get reads the guide of a sheet. A sheet with no row has the default state.
func (s *Service) Get(sheetID int64) (State, error) {
	var out State
	err := s.tx(func(tx *sql.Tx) (err error) {
		if _, err = sheetTrashed(tx, sheetID); err != nil {
			return err
		}
		out, err = readState(tx, sheetID)
		return err
	})
	if err != nil {
		return State{}, err
	}
	return out, nil
}

// Save checks the patch, and then changes the guide of the sheet.
func (s *Service) Save(sheetID int64, p StatePatch) (State, error) {
	if err := checkPatch(p); err != nil {
		return State{}, err
	}
	var out State
	err := s.tx(func(tx *sql.Tx) error {
		old, err := editable(tx, sheetID)
		if err != nil {
			return err
		}
		out = apply(old, p, time.Now().UnixMilli())
		return writeState(tx, out)
	})
	if err != nil {
		return State{}, err
	}
	return out, nil
}

// SaveReadingList stores the reading list of a sheet, and gives the time of the save.
func (s *Service) SaveReadingList(sheetID int64, text string) (int64, error) {
	text = strings.ReplaceAll(doc.StripBidi(text), "\r\n", "\n")
	if runes := []rune(text); len(runes) > maxReadingList {
		text = string(runes[:maxReadingList])
	}
	now := time.Now().UnixMilli()
	err := s.tx(func(tx *sql.Tx) error {
		state, err := editable(tx, sheetID)
		if err != nil {
			return err
		}
		state.ReadingList, state.UpdatedAt = text, now
		return writeState(tx, state)
	})
	if err != nil {
		return 0, err
	}
	return now, nil
}

// sheetTrashed tells whether a sheet is in the trash. An unknown sheet is not_found.
func sheetTrashed(tx *sql.Tx, id int64) (trashed bool, err error) {
	err = tx.QueryRow(`SELECT trashed_at IS NOT NULL FROM sheets WHERE id = ?`, id).Scan(&trashed)
	if errors.Is(err, sql.ErrNoRows) {
		err = apperr.New(apperr.NotFound, "sheet")
	}
	return trashed, err
}

// checkWritable fails for a sheet that the writer cannot change.
func checkWritable(tx *sql.Tx, sheetID int64) error {
	trashed, err := sheetTrashed(tx, sheetID)
	if err == nil && trashed {
		err = apperr.New(apperr.ReadOnly, "sheet")
	}
	return err
}

// editable reads a guide that the writer can change.
func editable(tx *sql.Tx, sheetID int64) (State, error) {
	if err := checkWritable(tx, sheetID); err != nil {
		return State{}, err
	}
	return readState(tx, sheetID)
}

func readState(tx *sql.Tx, sheetID int64) (State, error) {
	s := State{SheetID: sheetID, CurrentStep: 1, StepStates: noStates}
	var trial *string
	err := tx.QueryRow(`SELECT enabled, current_step, step_states, step7_done_at, finished_at,
		rebuild_phase, trial_json, reading_list, updated_at FROM guides WHERE sheet_id = ?`, sheetID).
		Scan(&s.Enabled, &s.CurrentStep, &s.StepStates, &s.Step7DoneAt, &s.FinishedAt,
			&s.RebuildPhase, &trial, &s.ReadingList, &s.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return s, nil
	}
	if err != nil || trial == nil {
		return s, err
	}
	// A bad stored trial reads as no trial.
	var t Trial
	if json.Unmarshal([]byte(*trial), &t) == nil && validTrial(t) {
		s.Trial = &t
	}
	return s, nil
}

func writeState(tx *sql.Tx, s State) error {
	var trial *string
	if s.Trial != nil {
		data, err := json.Marshal(s.Trial)
		if err != nil {
			return err
		}
		text := string(data)
		trial = &text
	}
	_, err := tx.Exec(`INSERT OR REPLACE INTO guides (sheet_id, enabled, current_step, step_states,
		step7_done_at, finished_at, rebuild_phase, trial_json, reading_list, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		s.SheetID, s.Enabled, s.CurrentStep, s.StepStates, s.Step7DoneAt, s.FinishedAt,
		s.RebuildPhase, trial, s.ReadingList, s.UpdatedAt)
	return err
}

// apply gives the state after a valid patch.
func apply(s State, p StatePatch, now int64) State {
	s.UpdatedAt = now
	if p.Restart {
		s.CurrentStep, s.StepStates = 1, noStates
		s.FinishedAt, s.RebuildPhase, s.Trial = nil, nil, nil
		return s
	}
	if p.Enabled != nil {
		s.Enabled = *p.Enabled
	}
	if p.CurrentStep != nil {
		s.CurrentStep = *p.CurrentStep
	}
	if p.StepStates != nil {
		// The time of step 7 changes only when the step becomes done.
		if (*p.StepStates)[6] == 'd' && s.StepStates[6] != 'd' {
			s.Step7DoneAt = &now
		}
		s.StepStates = *p.StepStates
	}
	if p.FinishedAt != nil || p.ClearFinished {
		s.FinishedAt = p.FinishedAt
	}
	if p.RebuildPhase != nil || p.ClearRebuild {
		s.RebuildPhase = p.RebuildPhase
	}
	if p.Trial != nil || p.ClearTrial {
		s.Trial = p.Trial
	}
	return s
}

func checkPatch(p StatePatch) error {
	invalid := func(name string) error { return apperr.New(apperr.InvalidInput, name) }
	switch {
	case p.Restart && p != StatePatch{Restart: true}:
		return invalid("restart")
	case p.CurrentStep != nil && (*p.CurrentStep < 1 || *p.CurrentStep > 9):
		return invalid("currentStep")
	case p.StepStates != nil && !statesForm.MatchString(*p.StepStates):
		return invalid("stepStates")
	case p.FinishedAt != nil && p.ClearFinished:
		return invalid("finishedAt")
	case p.RebuildPhase != nil && (p.ClearRebuild || (*p.RebuildPhase != "outline" && *p.RebuildPhase != "place")):
		return invalid("rebuildPhase")
	case p.Trial != nil && (p.ClearTrial || !validTrial(*p.Trial)):
		return invalid("trial")
	}
	return nil
}

// validTrial checks the shape and the id forms. It does not check that the ids are in the essay.
func validTrial(t Trial) bool {
	if t.StartedAt <= 0 {
		return false
	}
	switch t.Kind {
	case "sentence":
		return doc.ValidID(t.Ref) && t.OriginalBlockID == "" && t.TrialBlockID == ""
	case "paragraph":
		return t.Ref == "" && doc.ValidID(t.OriginalBlockID) && doc.ValidID(t.TrialBlockID)
	}
	return false
}
