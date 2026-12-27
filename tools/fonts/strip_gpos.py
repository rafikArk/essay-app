"""Remove the GPOS table from the bundled Noto Naskh Arabic fonts.

WebKitGTK 2.52 applies the GPOS "mark" feature in the wrong place. A word with a shadda
moves up, and the shadda hides in the letter. Without GPOS, the shadda shows. Some words
still move, because HarfBuzz also gives vertical mark offsets.
The SIL Open Font License 1.1 permits this change (see frontend/src/assets/fonts/README.md).

Run it from the repository root after each update of these fonts. It needs fontTools.
A second run changes nothing.

    python3 tools/fonts/strip_gpos.py
"""

from fontTools.ttLib import TTFont

FILES = (
    "frontend/src/assets/fonts/NotoNaskhArabic-Regular.ttf",
    "frontend/src/assets/fonts/NotoNaskhArabic-Bold.ttf",
)


def main():
    for path in FILES:
        # The time stamp stays, so the same input always gives the same file.
        font = TTFont(path, recalcTimestamp=False)
        if "GPOS" not in font:
            print(f"{path}: no GPOS table")
            continue
        del font["GPOS"]
        font.save(path)
        print(f"{path}: removed the GPOS table")


if __name__ == "__main__":
    main()
