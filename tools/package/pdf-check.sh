#!/usr/bin/env bash
# Runs the automatic PDF checks of specs/004-import-export/quickstart.md, "US1: PDF".
# Usage: pdf-check.sh [folder]
# If the folder has ref-en.pdf and ref-ar.pdf, the script checks them.
# If not, exportref makes them first. This needs a DISPLAY.
set -euo pipefail
cd "$(dirname "$0")/../.."

out=${1:-$(mktemp -d)}
failed=0
for lang in en ar; do
	pdf=$out/ref-$lang.pdf
	if [ ! -f "$pdf" ]; then
		go run -tags webkit2_41 ./tools/exportref \
			-in "testdata/export/input/ref-$lang.json" -format pdf -out "$pdf"
	fi
	echo "== $pdf"
	pdfinfo "$pdf" | grep -E 'Pages|Page size'
	fonts=$(pdffonts "$pdf")
	echo "$fonts"
	# The last five columns of pdffonts are emb, sub, uni, and the object ID.
	if ! echo "$fonts" | awk 'NR > 2 { rows++; if ($1 !~ /^([A-Z]+\+)?Noto/ || /Type 3/ ||
			$(NF-4) != "yes" || $(NF-3) != "yes" || $(NF-2) != "yes") bad = 1 }
			END { exit (bad || !rows) }'; then
		echo "FAIL: $lang fonts" >&2
		failed=1
	fi
	read -r -d '' -a words < "testdata/export/input/ref-$lang.words" || true
	if ! pdftotext "$pdf" - | python3 -c 'import sys, unicodedata as u
text = u.normalize("NFKC", sys.stdin.read())
sys.exit(0 if all(w in text for w in sys.argv[1:]) else 1)' "${words[@]}"; then
		echo "FAIL: $lang words" >&2
		failed=1
	fi
	pdftoppm -r 80 -png "$pdf" "$out/ref-$lang-page"
done
# The desktop text scale must not change the PDF (US1 scenario 5).
for scale in 1 1.5; do
	GDK_DPI_SCALE=$scale go run -tags webkit2_41 ./tools/exportref \
		-in testdata/export/input/ref-en.json -format pdf -out "$out/scale-$scale.pdf"
	pdftotext -bbox "$out/scale-$scale.pdf" - | grep '<word' >"$out/scale-$scale.words"
done
if ! cmp -s "$out/scale-1.words" "$out/scale-1.5.words"; then
	echo "FAIL: the desktop text scale changes the PDF" >&2
	failed=1
fi
echo "PDF files and page images: $out"
exit "$failed"
