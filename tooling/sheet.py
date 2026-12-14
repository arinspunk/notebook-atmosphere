"""
Cuts the drawing's sheet tiles from the author's spiral-notebook mockups
(spiral-notebook-sheet, decision 4):

- `src/assets/images/sheet-holes.png`: one period of the loose page's left
  strip, white paper with its hole and the slot lines transparent;
- `src/assets/images/sheet-rings.png`: one period of the wire ring, from where
  it starts outside the paper to past the knob that sits in the hole.

Both are 2x and exactly one period, 2 x --line px, tall, with the hole and the
knob centred at the same height, so CSS repeats them down the sheet at the
same offset and each knob sits in its hole however tall the sheet grows. The
rings tile is the overhang plus the holes tile wide, so its paper side lines
up with the holes tile.

1. The period is measured on each mockup: the holes (transparent) of the page
   and the knobs (dark grey) of the notebook are found along a column, and a
   line is fitted to their centres. The tile is cut around a hole near the
   middle and resampled to the period.
2. Holes: every pixel keeps its alpha and becomes white, which removes the
   cream fringe the export left on the edges.
3. Rings: outside the paper the mockup is used as it is. Over the paper, wire
   and paper share pixels: where the holes tile is transparent (the hole and
   the slot lines) the mockup is kept opaque, so the knob fills the hole and
   the strands cover the slot lines; elsewhere the alpha comes from the
   darkness, so the white paper goes and the ring's grey shading stays. The
   result is desaturated.
4. The values for theme.css are printed. The offset is the mockup's, lowered
   if needed so the part of a tile that repeats above the first hole is blank.

Usage (needs Pillow and numpy: `pip install pillow numpy`):

    python3 tooling/sheet.py "Claude outputs/notebook-page.png" "Claude outputs/notebook.png"

The mockups are not versioned.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

LINE = 30  # px: --line, the step of the rings
SCALE = 2  # the tiles are exported at 2x
PERIOD = LINE * SCALE  # tile height in px
HOLES_REACH = 64  # source px from the paper edge the holes tile covers (past the hole)
WIRE_MARGIN = 2  # source px kept left of where the wire starts
OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "images"


def rgba(path: str) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGBA")).astype(float)


def runs(mask: np.ndarray, bridge: int = 0) -> list[tuple[int, int]]:
    """Start and end (exclusive) of each run of True, joining runs less than `bridge` px apart."""
    edges = np.flatnonzero(np.diff(np.concatenate(([0], mask.astype(int), [0]))))
    out: list[tuple[int, int]] = []
    for a, b in zip(edges[::2], edges[1::2]):
        if out and a - out[-1][1] < bridge:
            out[-1] = (out[-1][0], int(b))
        else:
            out.append((int(a), int(b)))
    return out


def fit(centres: list[float]) -> tuple[float, float]:
    """First centre and step of evenly spaced centres (least squares)."""
    step, first = np.polyfit(np.arange(len(centres)), centres, 1)
    return first, step


def even_ceil(value: float) -> int:
    return int(np.ceil(value / 2) * 2)


def paper_edge(image: np.ndarray, y: int) -> int:
    """First column of the paper in row `y`, a row between holes, counting its antialiased edge."""
    return int(np.flatnonzero(image[y, :, 3] > 30)[0])


def cut(image: np.ndarray, box: tuple[float, float, float, float], width: int) -> np.ndarray:
    """`box` of `image`, resampled to `width` x PERIOD, premultiplied so transparent pixels do not bleed."""
    premult = image.copy()
    premult[..., :3] *= premult[..., 3:] / 255
    channels = [
        np.asarray(Image.fromarray(premult[..., c].astype(np.float32), "F").resize((width, PERIOD), Image.LANCZOS, box=box))
        for c in range(4)
    ]
    out = np.clip(np.stack(channels, -1), 0, 255)
    alpha = out[..., 3:]
    out[..., :3] = np.where(alpha > 0, out[..., :3] * 255 / np.maximum(alpha, 1e-6), 0)
    return np.clip(out, 0, 255)


def holes_tile(page: np.ndarray) -> tuple[np.ndarray, dict[str, float]]:
    # The holes along a column through them: transparent runs inside the paper.
    probe = int(np.argmax([(page[:, x, 3] < 128).sum() for x in range(20, 80)])) + 20
    found = [(a + b - 1) / 2 for a, b in runs(page[:, probe, 3] < 128) if 15 < b - a < 40]
    first, step = fit(found)
    middle = found[len(found) // 2]
    edge = paper_edge(page, int(middle + step / 2))
    scale = PERIOD / step
    width = even_ceil(HOLES_REACH * scale)
    box = (edge, middle - step / 2, edge + width / scale, middle + step / 2)
    tile = cut(page, box, width)
    tile[..., :3] = 255  # step 2: white paper, alpha kept
    hole_x = float(np.mean([(a + b - 1) / 2 for a, b in runs(page[int(middle), edge:, 3] < 128) if b - a > 15][:1]))
    top = np.flatnonzero(page[:, page.shape[1] // 2, 3] > 128)[0]
    return tile, {
        "scale": scale,
        "hinge": hole_x * scale / SCALE,
        # Where the first hole is from the paper's top, minus where it is in the tile.
        "offset": ((first - top) * scale - PERIOD / 2) / SCALE % LINE,
        "step": step,
    }


def rings_tile(notebook: np.ndarray, holes: np.ndarray) -> tuple[np.ndarray, dict[str, float]]:
    grey = notebook[..., :3].mean(-1)
    knob = (notebook[..., 3] > 200) & (grey < 180)
    probe = int(np.argmax(knob[:, :400].sum(0)))
    # The knobs' highlights split each dark run: join runs a few px apart.
    found = [(a + b - 1) / 2 for a, b in runs(knob[:, probe], bridge=10) if 15 < b - a < 40]
    _, step = fit(found)
    middle = found[len(found) // 2]
    between = int(middle + step / 2)
    edge = paper_edge(notebook, between)
    period = notebook[int(middle - step / 2) : int(middle + step / 2), :edge, 3]
    wire = int(np.flatnonzero((period > 30).any(0))[0]) - WIRE_MARGIN
    scale = PERIOD / step
    overhang = even_ceil((edge - wire) * scale)
    width = overhang + holes.shape[1]
    box = (edge - overhang / scale, middle - step / 2, edge + holes.shape[1] / scale, middle + step / 2)
    tile = cut(notebook, box, width)

    # Step 3, over the paper only.
    paper = tile[:, overhang:]
    open_ = 1 - holes[..., 3:] / 255  # 1 where the page is cut away
    darkness = 255 - paper[..., :3].mean(-1, keepdims=True)
    alpha = open_ * 255 + (1 - open_) * darkness
    colour = np.where(alpha > 0, open_ * 255 * paper[..., :3] / np.maximum(alpha, 1e-6), 0)
    tile[:, overhang:, :3] = colour
    tile[:, overhang:, 3:] = alpha
    tile[..., :3] = tile[..., :3].mean(-1, keepdims=True)  # desaturate
    return tile, {"overhang": overhang / SCALE, "step": step}


def save(tile: np.ndarray, name: str) -> None:
    Image.fromarray(np.round(tile).astype(np.uint8), "RGBA").save(OUT / name, optimize=True)
    print(f"{name}: {tile.shape[1]} x {tile.shape[0]}, {(OUT / name).stat().st_size} bytes")


def offset(measured: float, holes: np.ndarray, rings: np.ndarray) -> float:
    """
    The tiles' vertical offset in px, to half a px. With an offset, `repeat-y`
    also paints the end of a tile above the first hole: the offset is lowered
    until that part is blank in both tiles (no slot line, no strand), so no
    cut ring shows at the top of the sheet.
    """
    used = (holes[..., 3] < 200).any(1) | (rings[:, : rings.shape[1] - holes.shape[1], 3] > 20).any(1)
    blank_px = (PERIOD - 1 - np.flatnonzero(used)[-1]) / SCALE
    return np.floor(min(measured, blank_px) * 2) / 2


def rem(px: float) -> str:
    return f"{px / 16:g}rem"


def main(page_path: str, notebook_path: str) -> None:
    holes, h = holes_tile(rgba(page_path))
    rings, r = rings_tile(rgba(notebook_path), holes)
    save(holes, "sheet-holes.png")
    save(rings, "sheet-rings.png")
    print(f"steps: page {h['step']:.2f} px, notebook {r['step']:.2f} px")
    print(f"--sheet-holes-width: {rem(holes.shape[1] / SCALE)};")
    print(f"--sheet-rings-width: {rem(rings.shape[1] / SCALE)};")
    print(f"--sheet-rings-overhang: {rem(r['overhang'])};")
    print(f"--sheet-hinge: {rem(round(h['hinge'] * 2) / 2)};")
    print(f"--sheet-rings-offset: {rem(offset(h['offset'], holes, rings))};")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
