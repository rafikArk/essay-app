"""Empty the GPOS table of the bundled Noto Naskh Arabic fonts.

WebKitGTK 2.52 raises or lowers a word if one of its marks has a vertical offset.
The GPOS "mark" and "mkmk" features give such offsets, and the shadda hides in the letter.
If the font has no GPOS table, HarfBuzz computes its own vertical offsets, and words still move.
An empty GPOS table stops both. The table stays, but it has no features and no lookups.
The cost: a mark loses its horizontal anchor, so some marks sit to the side.
The SIL Open Font License 1.1 permits this change (see frontend/src/assets/fonts/README.md).

After each update of these fonts, copy the original upstream files into the font folder.
Then run this command from the repository root. It needs fontTools.
A second run changes nothing.

    python3 tools/fonts/empty_gpos.py
"""

import sys

from fontTools.ttLib import TTFont

FILES = (
    "frontend/src/assets/fonts/NotoNaskhArabic-Regular.ttf",
    "frontend/src/assets/fonts/NotoNaskhArabic-Bold.ttf",
)


def empty(table):
    """Remove all features and lookups. Keep the script list."""
    table.FeatureList.FeatureRecord = []
    table.FeatureList.FeatureCount = 0
    for record in table.ScriptList.ScriptRecord:
        systems = [record.Script.DefaultLangSys]
        systems += [r.LangSys for r in record.Script.LangSysRecord]
        for system in filter(None, systems):
            system.FeatureIndex = []
            system.FeatureCount = 0
    table.LookupList.Lookup = []
    table.LookupList.LookupCount = 0


def main():
    for path in FILES:
        # The time stamp stays, so the same input always gives the same file.
        font = TTFont(path, recalcTimestamp=False)
        if "GPOS" not in font:
            sys.exit(f"{path}: no GPOS table. Copy the original upstream file, then run again.")
        table = font["GPOS"].table
        if not table.FeatureList.FeatureCount and not table.LookupList.LookupCount:
            print(f"{path}: the GPOS table is empty")
            continue
        empty(table)
        font.save(path)
        print(f"{path}: emptied the GPOS table")


if __name__ == "__main__":
    main()
