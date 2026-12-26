package pdf

import (
	"bytes"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// smallPDF makes a file with a classic xref table. Object 1 is the catalog, object 2 the
// page tree, object 3 a middle node, and object 4 one content stream that all pages use.
// The first page has a content array, and the last page has no content. Each extra object
// comes after the pages. A %d in an extra object is the number of the next object.
func smallPDF(pages int, extra ...string) []byte {
	var kids []string
	for i := range pages {
		kids = append(kids, fmt.Sprintf("%d 0 R", 5+i))
	}
	stream := "0.5 0 0 0.5 0 0 cm (a >> ] string) Tj"
	objects := []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		fmt.Sprintf("<< /Type /Pages /Kids [3 0 R] /Count %d /MediaBox [0 0 600 800] >>", pages),
		fmt.Sprintf("<< /Type /Pages /Parent 2 0 R /Kids [%s] /Count %d >>", strings.Join(kids, " "), pages),
		fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", len(stream), stream),
	}
	for i := range pages {
		contents := " /Contents 4 0 R"
		switch i {
		case 0:
			contents = " /Contents [4 0 R 4 0 R]"
		case pages - 1:
			contents = ""
		}
		objects = append(objects, "<</Type/Page/Parent 3 0 R/Resources<<>>/Title (x\\)>>)"+
			strings.ReplaceAll(contents, " /Contents ", "/Contents ")+">>")
	}
	for _, body := range extra {
		if strings.Contains(body, "%d 0 R") {
			body = fmt.Sprintf(body, len(objects)+2)
		}
		objects = append(objects, body)
	}
	var out bytes.Buffer
	out.WriteString("%PDF-1.4\n")
	var offsets []int
	for i, body := range objects {
		offsets = append(offsets, out.Len())
		fmt.Fprintf(&out, "%d 0 obj\n%s\nendobj\n", i+1, body)
	}
	start := out.Len()
	fmt.Fprintf(&out, "xref\n0 %d\n0000000000 65535 f \n", len(objects)+1)
	for _, at := range offsets {
		fmt.Fprintf(&out, "%010d 00000 n \n", at)
	}
	fmt.Fprintf(&out, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, start)
	return out.Bytes()
}

// drawn gives the number stream of each page of a stamped file, in page order.
func drawn(t *testing.T, stamped []byte) []string {
	t.Helper()
	file, err := read(stamped)
	if err != nil {
		t.Fatal(err)
	}
	pages, err := file.pages()
	if err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, p := range pages {
		contents, err := file.contents(p)
		if err != nil {
			t.Fatal(err)
		}
		if len(contents) < 2 {
			t.Fatalf("page %d has contents %v", p.number, contents)
		}
		for _, edge := range []struct{ ref, start string }{{contents[0], "q"}, {contents[len(contents)-1], "Q"}} {
			id, err := strconv.Atoi(strings.Fields(edge.ref)[0])
			if err != nil {
				t.Fatal(err)
			}
			body, err := file.object(id)
			if err != nil {
				t.Fatal(err)
			}
			_, stream, _ := strings.Cut(string(body), "stream\n")
			if !strings.HasPrefix(stream, edge.start) {
				t.Fatalf("stream = %q, want it to start with %s", stream, edge.start)
			}
			if edge.start == "Q" {
				out = append(out, stream)
			}
		}
	}
	return out
}

func TestStampPageNumbers(t *testing.T) {
	original := smallPDF(12)
	for lang, set := range map[string]digitSet{"en": latinDigits, "ar": arabicDigits} {
		t.Run(lang, func(t *testing.T) {
			got, err := StampPageNumbers(original, lang)
			if err != nil {
				t.Fatal(err)
			}
			if !bytes.HasPrefix(got, original) {
				t.Fatal("the original bytes changed")
			}
			streams := drawn(t, got)
			if len(streams) != 12 {
				t.Fatalf("%d pages", len(streams))
			}
			if !strings.Contains(streams[2], set.glyphs[3].path) {
				t.Error("page 3 does not draw the digit 3")
			}
			// Page 12 draws 1 and then 2, from left to right.
			one, two := strings.Index(streams[11], set.glyphs[1].path), strings.Index(streams[11], set.glyphs[2].path)
			if one < 0 || two < one {
				t.Errorf("page 12 = %q", streams[11])
			}
			x := regexp.MustCompile(`([\d.]+) ([\d.]+) cm`).FindAllStringSubmatch(streams[11], -1)
			if len(x) != 2 {
				t.Fatalf("page 12 has %d transforms", len(x))
			}
			first, _ := strconv.ParseFloat(x[0][1], 64)
			second, _ := strconv.ParseFloat(x[1][1], 64)
			width := float64(set.glyphs[1].advance+set.glyphs[2].advance) * fontSize / float64(set.em)
			// The number is in the middle of the 600 point page, 12 mm from the edge.
			if diff := first + width/2 - 300; diff > 0.01 || diff < -0.01 || second <= first || x[0][2] != "34.02" {
				t.Errorf("first %v, second %v, y %s", first, second, x[0][2])
			}
		})
	}
}

func TestStampErrors(t *testing.T) {
	stream := "%PDF-1.5\n1 0 obj\n<< /Type /XRef /Size 1 >>\nstream\nx\nendstream\nendobj\nstartxref\n9\n%%EOF\n"
	good := smallPDF(2)
	for name, data := range map[string][]byte{
		"xref stream":  []byte(stream),
		"empty":        nil,
		"no startxref": []byte("%PDF-1.4\n"),
		"wrong count":  bytes.Replace(good, []byte("/Count 2 /MediaBox"), []byte("/Count 3 /MediaBox"), 1),
		"encrypted":    bytes.Replace(good, []byte("/Root 1 0 R"), []byte("/Root 1 0 R /Encrypt 9 0 R"), 1),
		"bad offset":   []byte("%PDF-1.4\nstartxref\n999999\n%%EOF\n"),
		"cut table":    []byte("%PDF-1.4\nxref\n0 5\n0000000000 65535 f \nstartxref\n9\n%%EOF\n"),
	} {
		if _, err := StampPageNumbers(data, "en"); err == nil {
			t.Errorf("%s: no error", name)
		}
	}
}
