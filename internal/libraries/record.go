package libraries

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"maps"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"essayapp/internal/apperr"
	exporter "essayapp/internal/export"
	"essayapp/internal/platform/lock"
)

const (
	recordName    = "app.json"
	recordVersion = 1
	maxRecent     = 20
	lockWait      = 2 * time.Second
)

// Entry is one library of the recent list. OpenedAt is zero when the stored time is bad.
type Entry struct {
	Folder   string
	OpenedAt time.Time
}

// fields holds a JSON object with the keys that this version does not know.
type fields = map[string]json.RawMessage

// Record is the app record, app.json, outside all libraries (contracts/app-record.md).
// Each read and each write reads the file again, so two windows see one record.
type Record struct {
	path string

	mu   sync.Mutex
	last fields // the content of the last good read
	// pending holds the changes that are not in the file. Each read applies them again.
	pending  []func(fields)
	fresh    bool
	readOnly bool
}

// Load reads the record in appDir. A missing or damaged record is empty and fresh.
// Another read error stops the load, so that no write replaces an unread record.
func Load(appDir string) (*Record, error) {
	r := &Record{path: filepath.Join(appDir, recordName), last: fields{}}
	if _, err := r.read(); err != nil {
		return nil, apperr.New(apperr.Storage, err.Error())
	}
	return r, nil
}

// Fresh tells that the record holds no language and no theme: it is missing, damaged, or
// written before a carry-over could read the default library. A record of a later version
// is never fresh.
func (r *Record) Fresh() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.fresh
}

// ReadOnly tells that a later version wrote the record. Changes then stay in memory.
func (r *Record) ReadOnly() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.readOnly
}

// Recent gives the recent list, newest first.
func (r *Record) Recent() []Entry {
	var out []Entry
	for _, item := range recentOf(r.snapshot()) {
		at, err := time.Parse(time.RFC3339, textOf(item, "openedAt"))
		if err != nil {
			at = time.Time{}
		}
		out = append(out, Entry{Folder: textOf(item, "folder"), OpenedAt: at})
	}
	return out
}

// Last gives the folder of the last opened library, or "".
func (r *Record) Last() string {
	if last := textOf(r.snapshot(), "last"); filepath.IsAbs(last) {
		return last
	}
	return ""
}

// Shared gives the language and the theme of all libraries.
func (r *Record) Shared() (language, theme string) {
	data := r.snapshot()
	return valueOf(data, "language", "en", "ar"), valueOf(data, "theme", "light", "dark")
}

// SetShared stores the values that are not nil.
func (r *Record) SetShared(language, theme *string) error {
	if language == nil && theme == nil {
		return nil
	}
	// The change can run again later, so it holds copies of the values.
	values := map[string]string{}
	if language != nil {
		values["language"] = *language
	}
	if theme != nil {
		values["theme"] = *theme
	}
	return r.update(func(data fields) {
		for key, value := range values {
			data[key] = encode(value)
		}
	})
}

// Touch moves folder to the top of the recent list and makes it the last library.
func (r *Record) Touch(folder string, at time.Time) error {
	folder = canonicalOrClean(folder)
	return r.update(func(data fields) {
		entry := fields{}
		rest := recentOf(data)
		if i := slices.IndexFunc(rest, entryIs(folder)); i >= 0 {
			entry = rest[i]
			rest = slices.Delete(rest, i, i+1)
		}
		entry["folder"] = encode(folder)
		entry["openedAt"] = encode(at.UTC().Format(time.RFC3339))
		rest = slices.Insert(rest, 0, entry)
		data["recent"] = encode(rest[:min(len(rest), maxRecent)])
		data["last"] = encode(folder)
	})
}

// Remove takes folder out of the recent list. It changes no library.
func (r *Record) Remove(folder string) error {
	// The stored folder can be a path that is a link now, so both forms count.
	given, canon := filepath.Clean(folder), canonicalOrClean(folder)
	return r.update(func(data fields) {
		is := func(stored string) bool { return sameFolder(stored, given) || sameFolder(stored, canon) }
		data["recent"] = encode(slices.DeleteFunc(recentOf(data), func(item fields) bool {
			return is(textOf(item, "folder"))
		}))
		if is(textOf(data, "last")) {
			delete(data, "last")
		}
	})
}

// keep applies change to the reads of this run only.
func (r *Record) keep(change func(fields)) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.pending = append(r.pending, change)
}

// read reads the file and applies the pending changes.
func (r *Record) read() (fields, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.readLocked()
}

func (r *Record) readLocked() (fields, error) {
	raw, err := os.ReadFile(r.path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, err
	}
	data, later := parse(raw)
	for _, change := range r.pending {
		change(data)
	}
	_, hasLanguage := data["language"]
	_, hasTheme := data["theme"]
	r.last, r.readOnly = data, later
	r.fresh = !later && !hasLanguage && !hasTheme
	return data, nil
}

// snapshot is read for the getters: after a read error it gives the last good content.
func (r *Record) snapshot() fields {
	r.mu.Lock()
	defer r.mu.Unlock()
	data, err := r.readLocked()
	if err != nil {
		log.Printf("libraries: read of the app record: %v", err)
		return r.last
	}
	return data
}

// update applies one change to the file, under the lock that all windows use.
func (r *Record) update(change func(fields)) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	fail := func(err error) error {
		log.Printf("libraries: write of the app record: %v", err)
		return apperr.New(apperr.Storage, err.Error())
	}
	// AcquireWait also makes the app folder, with mode 0700.
	held, err := lock.AcquireWait(r.path+".lock", lockWait)
	if err != nil {
		return fail(err)
	}
	defer held.Release()

	data, err := r.readLocked()
	if err != nil {
		return fail(err)
	}
	before := maps.Clone(data)
	change(data)
	if maps.EqualFunc(before, data, func(a, b json.RawMessage) bool { return bytes.Equal(a, b) }) {
		return nil
	}
	if r.readOnly {
		r.pending = append(r.pending, change)
		return nil
	}
	data["version"] = encode(recordVersion)
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(data); err != nil {
		return fail(err)
	}
	err = exporter.WriteFile(r.path, func(w io.Writer) error {
		_, err := w.Write(out.Bytes())
		return err
	})
	if err != nil {
		return fail(err)
	}
	_, hasLanguage := data["language"]
	_, hasTheme := data["theme"]
	r.fresh = !hasLanguage && !hasTheme
	return nil
}

// parse gives the object of a record. A damaged record is empty. later tells that a later
// version wrote it.
func parse(raw []byte) (data fields, later bool) {
	if json.Unmarshal(raw, &data) != nil || data == nil {
		return fields{}, false
	}
	if v, ok := data["version"]; ok {
		var version float64
		if json.Unmarshal(v, &version) != nil {
			return fields{}, false
		}
		later = version > recordVersion
	}
	return data, later
}

// recentOf gives the good entries of the recent list, one for each folder.
func recentOf(data fields) []fields {
	var items []json.RawMessage
	if json.Unmarshal(data["recent"], &items) != nil {
		items = nil // A list of another type counts as no list.
	}
	// Not nil, so that an empty list is [] in the file.
	out := []fields{}
	for _, raw := range items {
		var item fields
		if json.Unmarshal(raw, &item) != nil {
			continue
		}
		folder := textOf(item, "folder")
		if filepath.IsAbs(folder) && !slices.ContainsFunc(out, entryIs(folder)) && len(out) < maxRecent {
			out = append(out, item)
		}
	}
	return out
}

func entryIs(folder string) func(fields) bool {
	return func(item fields) bool { return sameFolder(textOf(item, "folder"), folder) }
}

// textOf gives the string at key, or "".
func textOf(data fields, key string) string {
	var s string
	if json.Unmarshal(data[key], &s) != nil {
		return ""
	}
	return s
}

// valueOf gives the value at key when it is one of the known values, else "system".
func valueOf(data fields, key string, known ...string) string {
	if v := textOf(data, key); slices.Contains(known, v) {
		return v
	}
	return "system"
}

// encode is for strings, numbers, and objects that were read from JSON: it cannot fail.
func encode(v any) json.RawMessage {
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
	return bytes.TrimSpace(out.Bytes())
}

// canonicalOrClean is Canonical for a path that the caller cannot resolve, for example
// with no permission on a parent folder.
func canonicalOrClean(folder string) string {
	if canon, err := Canonical(folder); err == nil {
		return canon
	}
	return filepath.Clean(folder)
}

// sameFolder compares two canonical folders. Windows paths ignore the case.
func sameFolder(a, b string) bool {
	if runtime.GOOS == "windows" {
		return strings.EqualFold(a, b)
	}
	return a == b
}
