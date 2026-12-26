package library

import (
	"context"
	"database/sql"
	"errors"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/store"
)

const maxGroupName = 200

// Groups is the bound group API.
type Groups struct{ service }

// NewGroups makes a service with no store. Its methods wait for AttachGroups.
func NewGroups() *Groups { return &Groups{service: newService()} }

// AttachGroups gives the open store to the service. Call it one time.
func AttachGroups(g *Groups, st *store.Store) { g.attach(st) }

// EmitGroups sets the emitter of the change events. Call it before AttachGroups.
func EmitGroups(g *Groups, e Emitter) { g.emit = e }

const groupColumns = `id, parent_id, name, color, icon, position, created_at, updated_at`

// subtree is a group and all its descendants. Its argument is the group id.
const subtree = `WITH RECURSIVE subtree(id) AS (
	VALUES (?) UNION ALL SELECT g.id FROM groups g JOIN subtree s ON g.parent_id = s.id) `

type scanner interface{ Scan(dest ...any) error }

func scanGroup(row scanner) (Group, error) {
	var g Group
	err := row.Scan(&g.ID, &g.ParentID, &g.Name, &g.Color, &g.Icon, &g.Position, &g.CreatedAt, &g.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return Group{}, apperr.New(apperr.NotFound, "group")
	}
	if err != nil {
		return Group{}, apperr.From(err)
	}
	return g, nil
}

func readGroup(tx *sql.Tx, id int64) (Group, error) {
	return scanGroup(tx.QueryRow(`SELECT `+groupColumns+` FROM groups WHERE id = ?`, id))
}

// checkGroup accepts nil, which is the top level.
func checkGroup(tx *sql.Tx, id *int64) error {
	if id == nil {
		return nil
	}
	_, err := readGroup(tx, *id)
	return err
}

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(doc.StripBidi(name))
	if name == "" || utf8.RuneCountInString(name) > maxGroupName {
		return "", apperr.New(apperr.InvalidInput, "name")
	}
	return name, nil
}

// queryIDs reads all ids, and closes the rows before the next statement.
func queryIDs(tx *sql.Tx, query string, args ...any) ([]int64, error) {
	rows, err := tx.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// siblings gives the groups of one parent in order.
func siblings(tx *sql.Tx, parentID *int64) ([]int64, error) {
	return queryIDs(tx, `SELECT id FROM groups WHERE parent_id IS ? ORDER BY position, id`, parentID)
}

// renumber gives the positions 0, 1, 2 to the ids in order.
func renumber(tx *sql.Tx, ids []int64) error {
	for position, id := range ids {
		if _, err := tx.Exec(`UPDATE groups SET position = ? WHERE id = ?`, position, id); err != nil {
			return err
		}
	}
	return nil
}

// List gives all groups, ordered by parent and position.
func (g *Groups) List() ([]Group, error) {
	<-g.ready
	rows, err := g.store.DB.Query(`SELECT ` + groupColumns + ` FROM groups ORDER BY parent_id, position, id`)
	if err != nil {
		return nil, apperr.From(err)
	}
	defer rows.Close()
	out := []Group{}
	for rows.Next() {
		group, err := scanGroup(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, group)
	}
	if err := rows.Err(); err != nil {
		return nil, apperr.From(err)
	}
	return out, nil
}

// write runs one change in a transaction, gives the group, and sends the event.
func (g *Groups) write(change func(tx *sql.Tx) (int64, error)) (Group, error) {
	<-g.ready
	var out Group
	err := g.store.Tx(context.Background(), func(tx *sql.Tx) error {
		id, err := change(tx)
		if err != nil {
			return err
		}
		out, err = readGroup(tx, id)
		return err
	})
	if err != nil {
		return Group{}, err
	}
	g.changed(kindGroup, out.ID)
	return out, nil
}

// Create adds a group after its siblings. A nil parentID is the top level.
func (g *Groups) Create(parentID *int64, name string) (Group, error) {
	name, err := cleanName(name)
	if err != nil {
		return Group{}, err
	}
	return g.write(func(tx *sql.Tx) (int64, error) {
		if err := checkGroup(tx, parentID); err != nil {
			return 0, err
		}
		others, err := siblings(tx, parentID)
		if err != nil {
			return 0, err
		}
		now := time.Now().UnixMilli()
		res, err := tx.Exec(`INSERT INTO groups (parent_id, name, position, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?)`, parentID, name, len(others), now, now)
		if err != nil {
			return 0, err
		}
		return res.LastInsertId()
	})
}

// Rename changes the name of a group.
func (g *Groups) Rename(id int64, name string) (Group, error) {
	name, err := cleanName(name)
	if err != nil {
		return Group{}, err
	}
	return g.write(func(tx *sql.Tx) (int64, error) {
		_, err := tx.Exec(`UPDATE groups SET name = ?, updated_at = ? WHERE id = ?`,
			name, time.Now().UnixMilli(), id)
		return id, err
	})
}

// SetStyle changes the color and the icon of a group.
func (g *Groups) SetStyle(id int64, color, icon string) (Group, error) {
	if !validStyle(color, icon) {
		return Group{}, apperr.New(apperr.InvalidInput, "style")
	}
	return g.write(func(tx *sql.Tx) (int64, error) {
		_, err := tx.Exec(`UPDATE groups SET color = ?, icon = ?, updated_at = ? WHERE id = ?`,
			color, icon, time.Now().UnixMilli(), id)
		return id, err
	})
}

// Move puts a group at a position under a parent. A position after the end is the end.
func (g *Groups) Move(id int64, parentID *int64, position int) (Group, error) {
	if position < 0 {
		return Group{}, apperr.New(apperr.InvalidInput, "position")
	}
	return g.write(func(tx *sql.Tx) (int64, error) {
		old, err := readGroup(tx, id)
		if err != nil {
			return 0, err
		}
		if err := checkGroup(tx, parentID); err != nil {
			return 0, err
		}
		if parentID != nil {
			inside, err := queryIDs(tx, subtree+`SELECT id FROM subtree`, id)
			if err != nil {
				return 0, err
			}
			if slices.Contains(inside, *parentID) {
				return 0, apperr.New(apperr.InvalidInput, "parentId")
			}
		}
		if _, err := tx.Exec(`UPDATE groups SET parent_id = ?, updated_at = ? WHERE id = ?`,
			parentID, time.Now().UnixMilli(), id); err != nil {
			return 0, err
		}
		oldSiblings, err := siblings(tx, old.ParentID)
		if err != nil {
			return 0, err
		}
		if err := renumber(tx, oldSiblings); err != nil {
			return 0, err
		}
		others, err := siblings(tx, parentID)
		if err != nil {
			return 0, err
		}
		others = slices.DeleteFunc(others, func(other int64) bool { return other == id })
		return id, renumber(tx, slices.Insert(others, min(position, len(others)), id))
	})
}

// DeletePreview counts what Delete removes.
func (g *Groups) DeletePreview(id int64) (GroupDeletePreview, error) {
	<-g.ready
	var out GroupDeletePreview
	err := g.store.Tx(context.Background(), func(tx *sql.Tx) error {
		if _, err := readGroup(tx, id); err != nil {
			return err
		}
		return tx.QueryRow(subtree+`SELECT (SELECT count(*) - 1 FROM subtree),
			(SELECT count(*) FROM sheets WHERE trashed_at IS NULL AND group_id IN subtree)`, id).
			Scan(&out.Subgroups, &out.Sheets)
	})
	if err != nil {
		return GroupDeletePreview{}, err
	}
	return out, nil
}

// Delete removes a group and its subgroups. Their sheets go to the trash.
// The result is the number of sheets that it moved to the trash.
func (g *Groups) Delete(id int64) (int, error) {
	<-g.ready
	var groups, sheets []int64
	err := g.store.Tx(context.Background(), func(tx *sql.Tx) error {
		old, err := readGroup(tx, id)
		if err != nil {
			return err
		}
		if groups, err = queryIDs(tx, subtree+`SELECT id FROM subtree`, id); err != nil {
			return err
		}
		sheets, err = queryIDs(tx, subtree+`SELECT id FROM sheets
			WHERE trashed_at IS NULL AND group_id IN subtree`, id)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(subtree+`UPDATE sheets SET trashed_at = ?
			WHERE trashed_at IS NULL AND group_id IN subtree`, id, time.Now().UnixMilli()); err != nil {
			return err
		}
		// The foreign keys delete the subgroups and clear sheets.group_id.
		if _, err := tx.Exec(`DELETE FROM groups WHERE id = ?`, id); err != nil {
			return err
		}
		others, err := siblings(tx, old.ParentID)
		if err != nil {
			return err
		}
		return renumber(tx, others)
	})
	if err != nil {
		return 0, err
	}
	g.changed(kindGroup, groups...)
	g.changed(kindSheet, sheets...)
	return len(sheets), nil
}
