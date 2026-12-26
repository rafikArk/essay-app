package pdf

import (
	"bytes"
	"compress/zlib"
	"fmt"
	"io"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// WebKit writes U+0000 as the text of a glyph that has no code point. Noto Naskh Arabic
// makes a lam-alef from two glyphs that have none, so "لا" is not in the text of the PDF
// and a search does not find its word (FR-016). The fix adds those glyphs to the
// /ToUnicode map of each app font. The glyph numbers of the subset are those of the font.

var (
	charBlock  = regexp.MustCompile(`(?s)beginbfchar(.*?)endbfchar`)
	rangeBlock = regexp.MustCompile(`(?s)beginbfrange(.*?)endbfrange`)
	charLine   = regexp.MustCompile(`<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]+)>`)
	rangeLine  = regexp.MustCompile(`<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]{4})>\s*(<[0-9A-Fa-f]+>|\[[^\]]*\])`)
)

// glyphMaps gives the new body of each /ToUnicode stream that needs more glyphs.
func (f *file) glyphMaps() (map[int]string, error) {
	out := map[int]string{}
	for _, n := range sortedKeys(f.objects) {
		if !f.objects[n].used {
			continue
		}
		body, err := f.object(n)
		if err != nil {
			return nil, err
		}
		if !bytes.Contains(body, []byte("/ToUnicode")) {
			continue
		}
		font, err := parseDict(body)
		if err != nil {
			return nil, err
		}
		_, face, _ := strings.Cut(font.get("/BaseFont"), "+")
		table := glyphText[face]
		if font.get("/Subtype") != "/Type0" || table == "" {
			continue
		}
		id, err := refNumber(font.get("/ToUnicode"))
		if err != nil {
			return nil, err
		}
		cmap, err := f.streamData(id)
		if err != nil {
			return nil, err
		}
		if more := addGlyphs(cmap, table); more != "" {
			var packed bytes.Buffer
			z := zlib.NewWriter(&packed)
			// The writes of a bytes.Buffer do not fail.
			_, _ = io.WriteString(z, more)
			_ = z.Close()
			out[id] = fmt.Sprintf("<< /Filter /FlateDecode /Length %d >>\nstream\n%s\nendstream",
				packed.Len(), packed.String())
		}
	}
	return out, nil
}

// streamData gives the content of a stream that has no filter or the Flate filter.
func (f *file) streamData(n int) (string, error) {
	body, err := f.object(n)
	if err != nil {
		return "", err
	}
	head, err := parseDict(body)
	if err != nil {
		return "", err
	}
	_, data, found := bytes.Cut(body, []byte("stream"))
	if !found {
		return "", bad("no stream")
	}
	data = bytes.TrimPrefix(bytes.TrimPrefix(data, []byte("\r")), []byte("\n"))
	if length, err := strconv.Atoi(head.get("/Length")); err == nil && length >= 0 && length <= len(data) {
		data = data[:length]
	} else {
		data = bytes.TrimSuffix(data, []byte("endstream"))
	}
	switch head.get("/Filter") {
	case "":
		return string(data), nil
	case "/FlateDecode":
		r, err := zlib.NewReader(bytes.NewReader(data))
		if err != nil {
			return "", bad(err.Error())
		}
		out, err := io.ReadAll(r)
		if err != nil {
			return "", bad(err.Error())
		}
		return string(out), nil
	}
	return "", bad("a stream filter")
}

// addGlyphs gives cmap with the text of table for each glyph that has no text in cmap.
// It gives an empty string when there is nothing to add.
func addGlyphs(cmap, table string) string {
	if !strings.Contains(cmap, "endcmap") {
		return ""
	}
	known := map[uint64]bool{}
	empty := map[uint64]string{} // the lines that give U+0000
	glyph := func(hex string) uint64 {
		n, _ := strconv.ParseUint(hex, 16, 16)
		return n
	}
	for _, block := range charBlock.FindAllStringSubmatch(cmap, -1) {
		for _, m := range charLine.FindAllStringSubmatch(block[1], -1) {
			if m[2] == "0000" {
				empty[glyph(m[1])] = m[0]
			} else {
				known[glyph(m[1])] = true
			}
		}
	}
	for _, block := range rangeBlock.FindAllStringSubmatch(cmap, -1) {
		for _, m := range rangeLine.FindAllStringSubmatch(block[1], -1) {
			for n := glyph(m[1]); n <= glyph(m[2]); n++ {
				known[n] = true
			}
		}
	}
	changed := false
	var lines []string
	for _, line := range strings.Split(table, "\n") {
		n := glyph(line[1:5])
		if old, ok := empty[n]; ok {
			cmap, changed = strings.Replace(cmap, old, line, 1), true
		} else if !known[n] {
			lines = append(lines, line)
		}
	}
	if len(lines) == 0 && !changed {
		return ""
	}
	end := strings.LastIndex(cmap, "endcmap")
	var out strings.Builder
	out.WriteString(cmap[:end])
	// A block holds 100 lines at most.
	for at := 0; at < len(lines); at += 100 {
		block := lines[at:min(at+100, len(lines))]
		fmt.Fprintf(&out, "%d beginbfchar\n%s\nendbfchar\n", len(block), strings.Join(block, "\n"))
	}
	out.WriteString(cmap[end:])
	return out.String()
}

func sortedKeys[V any](m map[int]V) []int {
	keys := make([]int, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}
