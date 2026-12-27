package importer

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"unicode/utf16"

	"essayapp/internal/apperr"
)

// code gives the code of an application error, or "".
func code(err error) apperr.Code {
	var app *apperr.Error
	if errors.As(err, &app) {
		return app.Code
	}
	return ""
}

func utf16Bytes(s string, big bool) []byte {
	out := []byte{0xff, 0xfe}
	if big {
		out = []byte{0xfe, 0xff}
	}
	for _, u := range utf16.Encode([]rune(s)) {
		if big {
			out = append(out, byte(u>>8), byte(u))
		} else {
			out = append(out, byte(u), byte(u>>8))
		}
	}
	return out
}

func TestDecode(t *testing.T) {
	const text = "Hello\nمرحبا 😀"
	for name, data := range map[string][]byte{
		"UTF-8":     []byte(text),
		"UTF-8 BOM": append([]byte("\xef\xbb\xbf"), text...),
		"UTF-16 LE": utf16Bytes(text, false),
		"UTF-16 BE": utf16Bytes(text, true),
		"CRLF":      []byte("Hello\r\nمرحبا 😀"),
		"CR":        []byte("Hello\rمرحبا 😀"),
	} {
		got, err := Decode(data)
		if err != nil || got != text {
			t.Errorf("%s: got %q, %v", name, got, err)
		}
	}
}

func TestDecodeRemovesBidiControls(t *testing.T) {
	const controls = "\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069"
	// U+200C joins or splits letters. It is text.
	got, err := Decode([]byte("a" + controls + "b\u200cc"))
	if err != nil || got != "ab\u200cc" {
		t.Errorf("got %q, %v", got, err)
	}
}

func TestDecodeErrors(t *testing.T) {
	for name, c := range map[string]struct {
		data []byte
		want apperr.Code
	}{
		"no bytes":           {nil, apperr.Empty},
		"only space":         {[]byte("\xef\xbb\xbf \n\t\r\n"), apperr.Empty},
		"only controls":      {[]byte("\u200f\n"), apperr.Empty},
		"Windows-1256":       {[]byte{0xe3, 0xd1, 0xcd, 0xc8, 0xc7}, apperr.UnsupportedEncoding},
		"NUL":                {[]byte("a\x00b"), apperr.UnsupportedEncoding},
		"UTF-16 without BOM": {utf16Bytes("abc", false)[2:], apperr.UnsupportedEncoding},
		"UTF-16 odd length":  {[]byte{0xff, 0xfe, 'a'}, apperr.UnsupportedEncoding},
		"UTF-16 surrogate":   {[]byte{0xff, 0xfe, 0x00, 0xd8, 'a', 0x00}, apperr.UnsupportedEncoding},
		"UTF-32":             {[]byte{0xff, 0xfe, 0, 0, 'a', 0, 0, 0}, apperr.UnsupportedEncoding},
	} {
		if _, err := Decode(c.data); code(err) != c.want {
			t.Errorf("%s: got %v, want %s", name, err, c.want)
		}
	}
}

func TestKind(t *testing.T) {
	for path, want := range map[string]string{
		"a.md": KindMD, "a.MARKDOWN": KindMD, "/x/a.Txt": KindTXT, "a.docx": KindDOCX,
	} {
		if got, err := Kind(path); err != nil || got != want {
			t.Errorf("%s: got %q, %v", path, got, err)
		}
	}
	for _, path := range []string{"a.doc", "a.html", "md", "a.md.bak"} {
		if _, err := Kind(path); code(err) != apperr.UnsupportedType {
			t.Errorf("%s: got %v", path, err)
		}
	}
}

func TestReadFile(t *testing.T) {
	dir := t.TempDir()
	write := func(name string, size int64) string {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		if err := os.Truncate(path, size); err != nil {
			t.Fatal(err)
		}
		return path
	}
	data, err := ReadFile(write("full.txt", MaxFileSize))
	if err != nil || len(data) != MaxFileSize {
		t.Errorf("20 MB: %d bytes, %v", len(data), err)
	}
	if _, err := ReadFile(write("big.txt", MaxFileSize+1)); code(err) != apperr.TooLarge {
		t.Errorf("big: %v", err)
	}
	if _, err := ReadFile(filepath.Join(dir, "none.txt")); code(err) != apperr.NotFound {
		t.Errorf("missing: %v", err)
	}
	if _, err := ReadFile(dir); code(err) != apperr.Unreadable {
		t.Errorf("folder: %v", err)
	}
}
