package pdf

// A small reader of the plain PDF that WebKit writes: a classic xref table and no
// object streams (research R2). It reads only what the page numbers need.

import (
	"bytes"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var errPDF = errors.New("the PDF has a structure that the page numbers cannot use")

func bad(what string) error { return fmt.Errorf("%w: %s", errPDF, what) }

const (
	space     = "\x00\t\n\f\r "
	delimiter = space + "()<>[]{}/%"
	// maxDepth stops a loop in a broken file.
	maxDepth = 100
)

// skipSpace gives the index of the next byte that is not space and not in a comment.
func skipSpace(b []byte, i int) int {
	for i < len(b) {
		switch {
		case strings.IndexByte(space, b[i]) >= 0:
			i++
		case b[i] == '%':
			for i < len(b) && b[i] != '\n' && b[i] != '\r' {
				i++
			}
		default:
			return i
		}
	}
	return i
}

// word gives the end of the token that starts at i.
func word(b []byte, i int) int {
	for i < len(b) && strings.IndexByte(delimiter, b[i]) < 0 {
		i++
	}
	return i
}

var reference = regexp.MustCompile(`^\d+[\x00\t\n\f\r ]+\d+[\x00\t\n\f\r ]+R\b`)

// skipValue gives the index after the value that starts at i.
func skipValue(b []byte, i, depth int) (int, error) {
	if i >= len(b) || depth > maxDepth {
		return 0, bad("a value has no end")
	}
	switch {
	case bytes.HasPrefix(b[i:], []byte("<<")), b[i] == '[':
		end := "]"
		if b[i] == '<' {
			end = ">>"
		}
		for i = skipSpace(b, i+len(end)); !bytes.HasPrefix(b[i:], []byte(end)); i = skipSpace(b, i) {
			next, err := skipValue(b, i, depth+1)
			if err != nil {
				return 0, err
			}
			i = next
		}
		return i + len(end), nil
	case b[i] == '(':
		for open := 0; i < len(b); i++ {
			switch b[i] {
			case '\\':
				i++
			case '(':
				open++
			case ')':
				if open--; open == 0 {
					return i + 1, nil
				}
			}
		}
	case b[i] == '<':
		if end := bytes.IndexByte(b[i:], '>'); end >= 0 {
			return i + end + 1, nil
		}
	case b[i] == '/':
		return word(b, i+1), nil
	default:
		if m := reference.Find(b[i:]); m != nil {
			return i + len(m), nil
		}
		if end := word(b, i); end > i {
			return end, nil
		}
	}
	return 0, bad("a value has no end")
}

type entry struct{ key, value string }

type dict []entry

func (d dict) get(key string) string {
	for _, e := range d {
		if e.key == key {
			return e.value
		}
	}
	return ""
}

// parseDict reads the dictionary at the start of b.
func parseDict(b []byte) (dict, error) {
	i := skipSpace(b, 0)
	if !bytes.HasPrefix(b[i:], []byte("<<")) {
		return nil, bad("no dictionary")
	}
	var out dict
	for i = skipSpace(b, i+2); !bytes.HasPrefix(b[i:], []byte(">>")); i = skipSpace(b, i) {
		if i >= len(b) || b[i] != '/' {
			return nil, bad("a dictionary key is not a name")
		}
		keyEnd := word(b, i+1)
		start := skipSpace(b, keyEnd)
		end, err := skipValue(b, start, 0)
		if err != nil {
			return nil, err
		}
		out = append(out, entry{string(b[i:keyEnd]), string(b[start:end])})
		i = end
	}
	return out, nil
}

// elements gives the values of an array.
func elements(array string) ([]string, error) {
	b := []byte(array)
	if len(b) < 2 || b[0] != '[' {
		return nil, bad("no array")
	}
	var out []string
	for i := skipSpace(b, 1); i < len(b) && b[i] != ']'; i = skipSpace(b, i) {
		end, err := skipValue(b, i, 0)
		if err != nil {
			return nil, err
		}
		out = append(out, string(b[i:end]))
		i = end
	}
	return out, nil
}

// refNumber gives the object number of "12 0 R".
func refNumber(ref string) (int, error) {
	if !reference.MatchString(ref) {
		return 0, bad("no object reference")
	}
	return strconv.Atoi(strings.Fields(ref)[0])
}

type location struct {
	offset, gen int
	used        bool
}

type file struct {
	data    []byte
	objects map[int]location
	trailer dict
	start   int // the offset of the last xref table
}

// read reads the xref tables, the newest first, and the last trailer.
func read(data []byte) (*file, error) {
	at := bytes.LastIndex(data, []byte("startxref"))
	if at < 0 {
		return nil, bad("no startxref")
	}
	fields := bytes.Fields(data[at+len("startxref"):])
	if len(fields) == 0 {
		return nil, bad("no xref offset")
	}
	start, err := strconv.Atoi(string(fields[0]))
	if err != nil {
		return nil, bad("no xref offset")
	}
	f := &file{data: data, objects: map[int]location{}, start: start}
	seen := map[int]bool{}
	for offset := start; ; {
		if offset < 0 || offset >= len(data) || seen[offset] {
			return nil, bad("a wrong xref offset")
		}
		seen[offset] = true
		trailer, err := f.table(offset)
		if err != nil {
			return nil, err
		}
		if trailer.get("/Encrypt") != "" || trailer.get("/XRefStm") != "" {
			return nil, bad("encryption or an xref stream")
		}
		if f.trailer == nil {
			f.trailer = trailer
		}
		prev := trailer.get("/Prev")
		if prev == "" {
			return f, nil
		}
		if offset, err = strconv.Atoi(prev); err != nil {
			return nil, bad("a wrong /Prev")
		}
	}
}

// table reads one xref table and gives its trailer.
func (f *file) table(offset int) (dict, error) {
	rest := f.data[offset:]
	if !bytes.HasPrefix(rest, []byte("xref")) {
		return nil, bad("no classic xref table")
	}
	i := len("xref")
	next := func() string {
		i = skipSpace(rest, i)
		end := word(rest, i)
		token := string(rest[i:end])
		i = end
		return token
	}
	for {
		token := next()
		if token == "trailer" {
			return parseDict(rest[i:])
		}
		first, err1 := strconv.Atoi(token)
		count, err2 := strconv.Atoi(next())
		if err1 != nil || err2 != nil || count < 0 {
			return nil, bad("a wrong xref table")
		}
		for n := first; n < first+count; n++ {
			at, err1 := strconv.Atoi(next())
			gen, err2 := strconv.Atoi(next())
			kind := next()
			if err1 != nil || err2 != nil || kind != "n" && kind != "f" {
				return nil, bad("a wrong xref entry")
			}
			if _, newer := f.objects[n]; !newer {
				f.objects[n] = location{at, gen, kind == "n"}
			}
		}
	}
}

// object gives the value of an object, with its stream if it has one.
func (f *file) object(n int) ([]byte, error) {
	at, ok := f.objects[n]
	if !ok || !at.used || at.offset < 0 || at.offset >= len(f.data) {
		return nil, bad("a missing object")
	}
	b := f.data[at.offset:]
	i := 0
	for _, want := range []string{strconv.Itoa(n), "", "obj"} {
		i = skipSpace(b, i)
		end := word(b, i)
		if want != "" && string(b[i:end]) != want {
			return nil, bad("a wrong object offset")
		}
		i = end
	}
	start := skipSpace(b, i)
	end, err := skipValue(b, start, 0)
	if err != nil {
		return nil, err
	}
	if after := skipSpace(b, end); bytes.HasPrefix(b[after:], []byte("stream")) {
		length := bytes.Index(b[after:], []byte("endstream"))
		if length < 0 {
			return nil, bad("a stream has no end")
		}
		end = after + length + len("endstream")
	}
	return b[start:end], nil
}

// resolve gives the value, or the value of the object that it refers to.
func (f *file) resolve(value string) (string, error) {
	if !reference.MatchString(value) {
		return value, nil
	}
	n, err := refNumber(value)
	if err != nil {
		return "", err
	}
	body, err := f.object(n)
	return string(body), err
}

type page struct {
	number int
	dict   dict
	box    [4]float64 // the MediaBox
}

// pages walks the page tree and gives the pages in their order.
func (f *file) pages() ([]page, error) {
	root, err := f.dictAt(f.trailer.get("/Root"))
	if err != nil {
		return nil, err
	}
	top := root.get("/Pages")
	tree, err := f.dictAt(top)
	if err != nil {
		return nil, err
	}
	var out []page
	seen := map[int]bool{}
	var walk func(ref, box string) error
	walk = func(ref, box string) error {
		n, err := refNumber(ref)
		if err != nil {
			return err
		}
		if seen[n] {
			return bad("a loop in the page tree")
		}
		seen[n] = true
		node, err := f.dictAt(ref)
		if err != nil {
			return err
		}
		if own := node.get("/MediaBox"); own != "" {
			box = own
		}
		if node.get("/Type") != "/Page" {
			array, err := f.resolve(node.get("/Kids"))
			if err != nil {
				return err
			}
			kids, err := elements(array)
			if err != nil {
				return err
			}
			for _, kid := range kids {
				if err := walk(kid, box); err != nil {
					return err
				}
			}
			return nil
		}
		p := page{number: n, dict: node}
		if p.box, err = f.box(box); err != nil {
			return err
		}
		out = append(out, p)
		return nil
	}
	if err := walk(top, ""); err != nil {
		return nil, err
	}
	if count, err := strconv.Atoi(tree.get("/Count")); err != nil || count != len(out) || count == 0 {
		return nil, bad("a wrong page count")
	}
	return out, nil
}

func (f *file) dictAt(ref string) (dict, error) {
	n, err := refNumber(ref)
	if err != nil {
		return nil, err
	}
	body, err := f.object(n)
	if err != nil {
		return nil, err
	}
	return parseDict(body)
}

func (f *file) box(value string) ([4]float64, error) {
	var out [4]float64
	array, err := f.resolve(value)
	if err != nil {
		return out, err
	}
	numbers, err := elements(array)
	if err != nil || len(numbers) != len(out) {
		return out, bad("a wrong MediaBox")
	}
	for i, n := range numbers {
		if out[i], err = strconv.ParseFloat(n, 64); err != nil {
			return out, bad("a wrong MediaBox")
		}
	}
	return out, nil
}

// contents gives the references of the content streams of a page.
func (f *file) contents(p page) ([]string, error) {
	value := p.dict.get("/Contents")
	if value == "" {
		return nil, nil
	}
	resolved, err := f.resolve(value)
	if err != nil {
		return nil, err
	}
	if strings.HasPrefix(resolved, "[") {
		return elements(resolved)
	}
	return []string{value}, nil
}
