"""Cuts the medals out of their film and writes the pictures the site shows.

    python3 scripts/stickers/cut.py <the folder shoot.sh filled> public/images/stickers
"""
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

# The order the medals stand in on the film; the names are the shapes in src/lib/achievements.ts.
SHAPES = [
    "royal-coin", "duel-champion", "duel-crest", "triangle-pin", "hex-crest",
    "octagon-seal", "shield-crest", "diamond-prism", "night-coin", "pioneer-coin",
]
FRAMES = 36
FRAME_MS = 66
# Lifts the middle tones: the film is lit against a dark backdrop, the site shows it on white too.
LIFT = [round(255 * (v / 255) ** 0.82) for v in range(256)]


def cut(shot: Path, matte: Path) -> Image.Image:
    # The outer half of the soft edge still holds the dark backdrop, so the cut runs just inside it.
    edge = Image.open(matte).convert("L").filter(ImageFilter.GaussianBlur(0.8))
    picture = ImageEnhance.Color(Image.open(shot).convert("RGB").point(LIFT * 3)).enhance(1.22)
    picture.putalpha(edge.point(lambda v: max(0, min(255, round((v / 243 - 0.45) * 2 * 255)))))
    # The film leaves room around the medal; the page gives it only a few pixels, so none is wasted.
    trim = round(picture.width * 0.035)
    return picture.crop((trim, trim, picture.width - trim, picture.height - trim))


def main(film: Path, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for n, shape in enumerate(SHAPES):
        first = f"f{n * FRAMES}.png"
        if not (film / "stillm" / first).exists():
            continue
        still = cut(film / "still" / first, film / "stillm" / first)
        still.save(out / f"{shape}-large.webp", quality=88, method=6)
        small = still.convert("RGBa").resize((128, 128), Image.LANCZOS).convert("RGBA")
        small.save(out / f"{shape}-small.webp", quality=90, method=6)

        names = [f"f{n * FRAMES + i}.png" for i in range(FRAMES)]
        if not all((film / f"loopm{n}" / name).exists() for name in names):
            continue
        loop = [cut(film / f"loop{n}" / name, film / f"loopm{n}" / name) for name in names]
        loop[0].save(
            out / f"{shape}-loop.webp", save_all=True, append_images=loop[1:],
            duration=FRAME_MS, loop=0, quality=56, alpha_quality=70, method=4,
        )


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
