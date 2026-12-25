#!/usr/bin/env python3
"""Make all essayApp icon files from one square source image.

The source is full-bleed square art (no rounded corners, no margin).
The script applies the macOS icon grid: a 1024 px canvas, an 824 px
rounded-square body at a 100 px offset, and a soft drop shadow.

Outputs:
  build/appicon.png                    1024 px icon for Wails builds
  docs/assets/icon/essayapp-<N>.png    sizes for Linux and the README

Usage:
  python3 tools/icons/make_icons.py [SOURCE]

The default SOURCE is docs/assets/icon/essayapp-icon-source.jpeg.
The script needs Pillow.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = ROOT / "docs/assets/icon/essayapp-icon-source.jpeg"
ICON_DIR = ROOT / "docs/assets/icon"
APPICON = ROOT / "build/appicon.png"

CANVAS = 1024
BODY = 824                     # macOS icon body size on a 1024 px canvas
OFFSET = (CANVAS - BODY) // 2  # 100 px margin on each side
RADIUS = 185                   # corner radius of the body
SHADOW_BLUR = 14
SHADOW_Y = 10
SHADOW_ALPHA = 80              # 0-255
SUPERSAMPLE = 4                # mask drawn at 4x, then reduced, for smooth edges
SIZES = (16, 24, 32, 48, 64, 128, 256, 512, 1024)


def body_mask() -> Image.Image:
    """Return an 8-bit mask of the rounded-square body on the canvas."""
    big = CANVAS * SUPERSAMPLE
    mask = Image.new("L", (big, big), 0)
    box = (
        OFFSET * SUPERSAMPLE,
        OFFSET * SUPERSAMPLE,
        (OFFSET + BODY) * SUPERSAMPLE - 1,
        (OFFSET + BODY) * SUPERSAMPLE - 1,
    )
    ImageDraw.Draw(mask).rounded_rectangle(box, RADIUS * SUPERSAMPLE, fill=255)
    return mask.resize((CANVAS, CANVAS), Image.LANCZOS)


def make_icon(source: Path) -> Image.Image:
    art = Image.open(source).convert("RGB")
    if art.width != art.height:
        sys.exit(f"error: the source image is not square: {art.width}x{art.height}")

    mask = body_mask()

    body = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    body.paste(art.resize((BODY, BODY), Image.LANCZOS), (OFFSET, OFFSET))
    body.putalpha(mask)

    shadow_alpha = mask.point(lambda v: v * SHADOW_ALPHA // 255)
    shadow = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    shadow.putalpha(shadow_alpha)
    shadow = shadow.transform(
        shadow.size, Image.AFFINE, (1, 0, 0, 0, 1, -SHADOW_Y)
    ).filter(ImageFilter.GaussianBlur(SHADOW_BLUR))

    return Image.alpha_composite(shadow, body)


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source.is_file():
        sys.exit(f"error: the source image does not exist: {source}")

    icon = make_icon(source)

    APPICON.parent.mkdir(parents=True, exist_ok=True)
    icon.save(APPICON, optimize=True)
    print(f"wrote {APPICON.relative_to(ROOT)}")

    ICON_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        out = ICON_DIR / f"essayapp-{size}.png"
        img = icon if size == CANVAS else icon.resize((size, size), Image.LANCZOS)
        img.save(out, optimize=True)
        print(f"wrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
