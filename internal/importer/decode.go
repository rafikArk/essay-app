// Package importer reads MD, TXT, and DOCX files into new essays (004 US3).
package importer

import (
	"bytes"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf16"
	"unicode/utf8"

	"essayapp/internal/apperr"
	"essayapp/internal/doc"
	"essayapp/internal/importer/docx"
)

// MaxFileSize is the size limit of an MD or TXT file, in bytes. DOCX has docx.MaxSize.
const MaxFileSize = 20 << 20

// The file kinds that Kind gives.
const (
	KindMD   = "md"
	KindTXT  = "txt"
	KindDOCX = "docx"
)

// Kind gives the kind of a file from its extension.
func Kind(path string) (string, error) {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".md", ".markdown":
		return KindMD, nil
	case ".txt":
		return KindTXT, nil
	case ".docx":
		return KindDOCX, nil
	}
	return "", apperr.New(apperr.UnsupportedType, filepath.Base(path))
}

// ReadFile reads a regular file that is not larger than the limit of its kind.
func ReadFile(path string) ([]byte, error) {
	name := filepath.Base(path)
	fail := func(err error) error {
		if errors.Is(err, fs.ErrNotExist) {
			return apperr.New(apperr.NotFound, name)
		}
		return apperr.New(apperr.Unreadable, name)
	}
	limit := MaxFileSize
	if kind, _ := Kind(path); kind == KindDOCX {
		limit = docx.MaxSize
	}
	// The check comes before the open, because the open of a named pipe does not return.
	info, err := os.Stat(path)
	if err != nil {
		return nil, fail(err)
	}
	if !info.Mode().IsRegular() {
		return nil, apperr.New(apperr.Unreadable, name)
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, fail(err)
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, int64(limit)+1))
	if err != nil {
		return nil, fail(err)
	}
	if len(data) > limit {
		return nil, apperr.New(apperr.TooLarge, name)
	}
	return data, nil
}

// Decode gives the text of an MD or TXT file, with LF line ends and no bidi controls.
// It reads UTF-8, and UTF-16 with a byte order mark (research R10).
func Decode(data []byte) (string, error) {
	var text string
	switch {
	case bytes.HasPrefix(data, []byte{0xff, 0xfe}), bytes.HasPrefix(data, []byte{0xfe, 0xff}):
		var ok bool
		if text, ok = decodeUTF16(data[2:], data[0] == 0xfe); !ok {
			return "", apperr.New(apperr.UnsupportedEncoding, "UTF-16")
		}
	default:
		data = bytes.TrimPrefix(data, []byte("\xef\xbb\xbf"))
		if !utf8.Valid(data) {
			return "", apperr.New(apperr.UnsupportedEncoding, "UTF-8")
		}
		text = string(data)
	}
	if strings.ContainsRune(text, 0) {
		return "", apperr.New(apperr.UnsupportedEncoding, "NUL")
	}
	text = doc.StripBidi(strings.ReplaceAll(text, "\r\n", "\n"))
	text = strings.ReplaceAll(text, "\r", "\n")
	if strings.TrimSpace(text) == "" {
		return "", apperr.New(apperr.Empty, "no text")
	}
	return text, nil
}

// decodeUTF16 fails on an odd length and on a surrogate with no partner.
func decodeUTF16(data []byte, big bool) (string, bool) {
	if len(data)%2 != 0 {
		return "", false
	}
	units := make([]uint16, len(data)/2)
	for i := range units {
		hi, lo := data[2*i+1], data[2*i]
		if big {
			hi, lo = lo, hi
		}
		units[i] = uint16(hi)<<8 | uint16(lo)
	}
	var out strings.Builder
	for i := 0; i < len(units); i++ {
		r := rune(units[i])
		if utf16.IsSurrogate(r) {
			if i+1 == len(units) {
				return "", false
			}
			// DecodeRune gives U+FFFD for a bad pair. A pair cannot encode U+FFFD.
			if r = utf16.DecodeRune(r, rune(units[i+1])); r == utf8.RuneError {
				return "", false
			}
			i++
		}
		out.WriteRune(r)
	}
	return out.String(), true
}
