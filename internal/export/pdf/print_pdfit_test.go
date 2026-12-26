//go:build webkit2_41 && pdfit

// Real WebKit output. It needs a display:
//
//	DISPLAY=:1 PDFIT_OUT=/abs/folder go test -tags "webkit2_41 pdfit" ./internal/export/pdf/
package pdf

import (
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"

	printer "essayapp/internal/platform/pdf"
)

func TestMain(m *testing.M) {
	code := 1
	if err := printer.Run(func() error { code = m.Run(); return nil }); err != nil {
		log.Fatal(err)
	}
	os.Exit(code)
}

func output(t *testing.T, name string, args ...string) string {
	t.Helper()
	out, err := exec.Command(name, args...).CombinedOutput()
	if err != nil {
		t.Fatalf("%s: %v: %s", name, err, out)
	}
	return string(out)
}

// norm does what a viewer does to the presentation forms of the two words.
var norm = strings.NewReplacer("\ufefb", "لا", "\ufefc", "لا", "\ufef7", "لأ", "\ufef8", "لأ",
	"\ufef5", "لآ", "\ufef6", "لآ", "\ufe8d", "ا", "\ufe8e", "ا", "\ufe83", "أ", "\ufe84", "أ",
	"\ufedf", "ل", "\ufee0", "ل", "\ufeed", "و", "\ufeee", "و", "\ufed1", "ف", "\ufed2", "ف",
	"\u202a", "", "\u202b", "", "\u202c", "").Replace

func TestWebKit(t *testing.T) {
	folder := os.Getenv("PDFIT_OUT")
	if folder == "" {
		folder = t.TempDir()
	}
	for name, paper := range map[string]string{"ref-en": "letter", "ref-ar": "a4"} {
		t.Run(name, func(t *testing.T) {
			d := build(t, name)
			page, err := PrintHTML(d, paper, fonts)
			if err != nil {
				t.Fatal(err)
			}
			path := filepath.Join(folder, name+".pdf")
			if err := printer.Print(page, path, paper); err != nil {
				t.Fatal(err)
			}
			printed, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			stamped, err := StampPageNumbers(printed, d.Lang)
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(path, stamped, 0o644); err != nil {
				t.Fatal(err)
			}

			// A search finds the words that have a lam-alef.
			text := norm(output(t, "pdftotext", path, "-"))
			for _, word := range map[string][]string{"ref-ar": {"آلاف", "الأول"}, "ref-en": {"means"}}[name] {
				if !strings.Contains(text, word) {
					t.Errorf("the text of the PDF does not have %q", word)
				}
			}
			size := map[string]string{"a4": "(A4)", "letter": "(letter)"}[paper]
			if info := output(t, "pdfinfo", path); !strings.Contains(info, size) {
				t.Errorf("not %s:\n%s", size, info)
			}
			// The columns of pdffonts are: name, type, encoding, emb, sub, uni, object, ID.
			lines := strings.Split(strings.TrimSpace(output(t, "pdffonts", path)), "\n")[2:]
			for _, line := range lines {
				fields := strings.Fields(line)
				if !strings.Contains(fields[0], "Noto") || fields[len(fields)-5] != "yes" {
					t.Errorf("a font is not an embedded app font: %s", line)
				}
			}
			// The margin is 20 mm, which is 56.7 points. The page number is a path, not a word.
			for _, m := range regexp.MustCompile(`<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)"`).
				FindAllStringSubmatch(output(t, "pdftotext", "-bbox", path, "-"), -1) {
				left, _ := strconv.ParseFloat(m[1], 64)
				right, _ := strconv.ParseFloat(m[3], 64)
				width := map[string]float64{"a4": 595, "letter": 612}[paper]
				if left < 50 || right > width-50 {
					t.Errorf("a word is in the margin: %s", m[0])
					break
				}
			}
			if len(lines) == 0 {
				t.Error("no font")
			}
			if err := exec.Command("pdftoppm", "-r", "80", "-png", path, filepath.Join(folder, name)).Run(); err != nil {
				t.Error(err)
			}
		})
	}
}
