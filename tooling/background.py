"""
Turns the collage of children's drawings into the page background's mask,
`src/assets/images/page-drawings.webp` (page-background-drawings,
decision 6).

The site only uses the image's alpha channel: CSS paints it with
`--color-bg-drawings` (layout.css). The source is the collage in black on
white (a JPG or PNG exported from the design tool); a source with its own
transparency is used as it is. Then, at full resolution:

1. Alpha: white becomes transparent, black opaque, and the pencil greys
   partly transparent (alpha = 255 - luminance).
2. Paper noise: alpha below NOISE_ALPHA becomes 0 (the off-white of the
   paper and the compression noise of a JPG).
3. Specks: blobs smaller than SPECK_MAX_AREA px become transparent.
4. Export: at the source's width, never wider than MAX_WIDTH, as WebP with
   alpha at QUALITY.

The cleaning is deliberately light: anything stronger (removing faint
straight lines, for instance) also erases real pencil strokes. The thresholds
were chosen by comparing crops of the source and the result painted in the
site's pinks. To tune them, change the constants and rerun.

Usage (needs Pillow, numpy and scipy: `pip install pillow numpy scipy`):

    python3 tooling/background.py "Claude outputs/fundo.jpg"

The source is not versioned. Its edges must cut no drawing, because the site
repeats the image.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

MAX_WIDTH = 1920  # px; a wider source is scaled down
QUALITY = 50  # WebP quality, colour and alpha
NOISE_ALPHA = 16  # alpha below this is paper or compression noise
SPECK_MAX_AREA = 4  # px; smaller blobs are specks
OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "images" / "page-drawings.webp"


def to_alpha(image: Image.Image) -> np.ndarray:
    """Step 1: the drawings as alpha, from the source's own or from its luminance."""
    if "A" in image.getbands():
        return np.asarray(image.getchannel("A"))
    return 255 - np.asarray(image.convert("L"))


def clean(alpha: np.ndarray) -> np.ndarray:
    """Steps 2 and 3 on the full-resolution alpha channel."""
    out = alpha.copy()
    out[out < NOISE_ALPHA] = 0
    labels, count = ndimage.label(out > 0)
    areas = ndimage.sum(np.ones_like(out), labels, range(1, count + 1))
    out[np.isin(labels, np.flatnonzero(areas < SPECK_MAX_AREA) + 1)] = 0
    return out


def main(source: str) -> None:
    mask = Image.fromarray(clean(to_alpha(Image.open(source))))
    if mask.width > MAX_WIDTH:
        mask = mask.resize((MAX_WIDTH, round(mask.height * MAX_WIDTH / mask.width)), Image.LANCZOS)
    image = Image.new("RGBA", mask.size, (0, 0, 0, 0))
    image.putalpha(mask)
    image.save(OUT, "WEBP", quality=QUALITY, alpha_quality=QUALITY, method=6)
    print(f"{OUT.name}: {image.width} x {image.height}, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
