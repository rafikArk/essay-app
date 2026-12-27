package pdf

import (
	"bytes"
	"fmt"
	"slices"
	"strconv"
	"strings"
)

const (
	fontSize = 10.0             // points
	fromEdge = 12 * 72.0 / 25.4 // 12 mm in points
)

type glyph struct {
	advance int
	path    string // PDF path operators in font units
}

type digitSet struct {
	em     int
	glyphs [10]glyph
}

// StampPageNumbers draws the page number at the bottom center of each page, in the
// digits of the essay language (plan D9), and adds the text of the glyphs that WebKit left
// out (tounicode.go). It appends a new revision to the file and does
// not change the bytes of data.
func StampPageNumbers(data []byte, lang string) ([]byte, error) {
	f, err := read(data)
	if err != nil {
		return nil, err
	}
	pages, err := f.pages()
	if err != nil {
		return nil, err
	}
	size, err := strconv.Atoi(f.trailer.get("/Size"))
	if err != nil {
		return nil, bad("no /Size")
	}
	set := latinDigits
	if lang == "ar" {
		set = arabicDigits
	}

	out := bytes.NewBuffer(slices.Clone(data))
	out.WriteByte('\n')
	offsets := map[int]location{}
	add := func(n, gen int, body string) {
		offsets[n] = location{offset: out.Len(), gen: gen}
		fmt.Fprintf(out, "%d %d obj\n%s\nendobj\n", n, gen, body)
	}
	stream := func(content string) string {
		n := size
		size++
		add(n, 0, fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", len(content), content))
		return strconv.Itoa(n) + " 0 R"
	}

	// The page content of WebKit changes the coordinates. "q" and "Q" keep that change
	// away from the number.
	save := stream("q")
	for i, p := range pages {
		contents, err := f.contents(p)
		if err != nil {
			return nil, err
		}
		contents = append(append([]string{save}, contents...), stream("Q\n"+draw(i+1, set, p.box)))
		var body strings.Builder
		body.WriteString("<<")
		for _, e := range p.dict {
			if e.key != "/Contents" {
				body.WriteString(" " + e.key + " " + e.value)
			}
		}
		body.WriteString(" /Contents [" + strings.Join(contents, " ") + "] >>")
		add(p.number, f.objects[p.number].gen, body.String())
	}

	cmaps, err := f.glyphMaps()
	if err != nil {
		return nil, err
	}
	for _, n := range sortedKeys(cmaps) {
		add(n, f.objects[n].gen, cmaps[n])
	}

	start := out.Len()
	out.WriteString("xref\n0 1\n0000000000 65535 f \n")
	numbers := sortedKeys(offsets)
	for i := 0; i < len(numbers); {
		end := i + 1
		for end < len(numbers) && numbers[end] == numbers[end-1]+1 {
			end++
		}
		fmt.Fprintf(out, "%d %d\n", numbers[i], end-i)
		for _, n := range numbers[i:end] {
			fmt.Fprintf(out, "%010d %05d n \n", offsets[n].offset, offsets[n].gen)
		}
		i = end
	}
	fmt.Fprintf(out, "trailer\n<< /Size %d", size)
	for _, key := range []string{"/Root", "/Info", "/ID"} {
		if value := f.trailer.get(key); value != "" {
			out.WriteString(" " + key + " " + value)
		}
	}
	fmt.Fprintf(out, " /Prev %d >>\nstartxref\n%d\n%%%%EOF\n", f.start, start)
	return out.Bytes(), nil
}

// draw gives the operators that draw n in black, in the middle of the page. The digits
// go from left to right, in Arabic essays also.
func draw(n int, set digitSet, box [4]float64) string {
	digits := strconv.Itoa(n)
	scale := fontSize / float64(set.em)
	width := 0.0
	for _, d := range digits {
		width += float64(set.glyphs[d-'0'].advance) * scale
	}
	x := (box[0]+box[2])/2 - width/2
	y := min(box[1], box[3]) + fromEdge
	var out strings.Builder
	out.WriteString("q\n0 g\n")
	for _, d := range digits {
		g := set.glyphs[d-'0']
		fmt.Fprintf(&out, "q %g 0 0 %g %.2f %.2f cm\n%s f\nQ\n", scale, scale, x, y, g.path)
		x += float64(g.advance) * scale
	}
	out.WriteString("Q")
	return out.String()
}
