package pdf

import (
	"bytes"
	"compress/zlib"
	"fmt"
	"io"
	"strings"
	"testing"
)

// The lam and the alef of a lam-alef are two glyphs with no code point. WebKit gives
// them no text, so a search for a word with them finds nothing.
func TestStampAddsGlyphText(t *testing.T) {
	cmap := "begincmap\n2 beginbfchar\n<0013> <0622>\n<0006> <0000>\nendbfchar\n1 beginbfrange\n<0040> <0042> <0061>\nendbfrange\nendcmap\n"
	var packed bytes.Buffer
	z := zlib.NewWriter(&packed)
	z.Write([]byte(cmap))
	z.Close()
	original := smallPDF(1,
		"<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+NotoNaskhArabic-Regular /ToUnicode %d 0 R >>",
		fmt.Sprintf("<< /Filter /FlateDecode /Length %d >>\nstream\n%s\nendstream", packed.Len(), packed.String()))
	got, err := StampPageNumbers(original, "ar")
	if err != nil {
		t.Fatal(err)
	}
	file, err := read(got)
	if err != nil {
		t.Fatal(err)
	}
	// The stream is the last object of smallPDF with these extra objects.
	id := 7
	body, err := file.object(id)
	if err != nil {
		t.Fatal(err)
	}
	_, data, _ := strings.Cut(string(body), "stream\n")
	r, err := zlib.NewReader(strings.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	text, err := io.ReadAll(r)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"<0006> <0627>\n", "<01C2> <0644>\n", "<0013> <0622>\n", "endcmap"} {
		if strings.Count(string(text), want) != 1 {
			t.Errorf("%q is not there one time", want)
		}
	}
	// WebKit writes U+0000 for a glyph with no code point. That line gets the text.
	if strings.Contains(string(text), "<0000>") {
		t.Error("the empty text of a glyph stays")
	}
	// A glyph that WebKit gave a text keeps it.
	if strings.Contains(string(text), "<0041> <") {
		t.Error("a glyph of a range got a second text")
	}
}

// A font that is not an app font stays as it is.
func TestStampKeepsOtherFonts(t *testing.T) {
	original := smallPDF(1, "<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+DejaVuSans /ToUnicode %d 0 R >>",
		"<< /Length 2 >>\nstream\nok\nendstream")
	got, err := StampPageNumbers(original, "en")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(got[len(original):], []byte("\n7 0 obj")) {
		t.Error("the stream of the other font changed")
	}
}

// Noto Naskh Arabic Bold makes the alef of a lam-alef from a glyph with a number as its name.
// Only the substitution table of the font tells that it is an alef.
func TestGlyphTextOfSubstitutedAlef(t *testing.T) {
	if !strings.Contains(glyphText["NotoNaskhArabic-Bold"], "<061D> <0627>") {
		t.Error("the bold alef of a lam-alef has no text")
	}
}
