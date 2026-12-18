"""Pack Level 3 (Furnace), Level 4 (Witchwood), and Level 6 (Dread Planet)
branching-route underground transit vehicles and tunnel wall murals."""
from __future__ import annotations

import shutil
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "art/branching-routes-v2/sources"
BRAIN_DIR = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")

ASSETS = {
    "furnace": {
        "train": BRAIN_DIR / "furnace_ore_car_1797270431475.jpg",
        "wall": BRAIN_DIR / "furnace_tunnel_wall_1797270443463.jpg",
    },
    "witchwood": {
        "train": BRAIN_DIR / "witchwood_ferry_car_1797270442668.jpg",
        "wall": BRAIN_DIR / "witchwood_tunnel_wall_1797270452285.jpg",
    },
    "dread": {
        "train": BRAIN_DIR / "dread_maglev_car_v2_1797270466629.jpg",
        "wall": BRAIN_DIR / "dread_tunnel_wall_1797270472416.jpg",
    },
}


def flood_remove_white(im: Image.Image) -> Image.Image:
    """Remove exterior pure-white background via border flood-fill while preserving interior bright highlights."""
    rgba = np.array(im.convert("RGBA"), dtype=np.float32)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
    h, w = r.shape
    near_white = (r > 234) & (g > 234) & (b > 234) & (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < 22)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and near_white[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Feather 1-pixel anti-aliased fringe adjacent to removed background
    padded = np.pad(visited, 1, mode="constant", constant_values=False)
    adj = padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    soft_edge = adj & (~visited) & (lum > 205)

    alpha = np.where(visited, 0.0, np.where(soft_edge, np.clip((245.0 - lum) / 40.0, 0.0, 1.0) * 255.0, 255.0))
    rgba[:, :, 3] = alpha
    out = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")
    box = out.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    assert box, "Transit vehicle image must have solid pixels"
    cropped = np.array(out.crop(box), dtype=np.float32)
    ch = cropped.shape[0]
    cr, cg, cb = cropped[: int(ch * 0.18), :, 0], cropped[: int(ch * 0.18), :, 1], cropped[: int(ch * 0.18), :, 2]
    rail_white = (cr > 224) & (cg > 224) & (cb > 224) & (np.maximum(np.maximum(cr, cg), cb) - np.minimum(np.minimum(cr, cg), cb) < 28)
    cropped[: int(ch * 0.18), :, 3] = np.where(rail_white, 0.0, cropped[: int(ch * 0.18), :, 3])
    return Image.fromarray(np.clip(cropped, 0, 255).astype(np.uint8), "RGBA")


def main() -> None:
    ART_DIR.mkdir(parents=True, exist_ok=True)
    for stage, paths in ASSETS.items():
        out_dir = ROOT / f"public/platformer/{stage}-routes"
        out_dir.mkdir(parents=True, exist_ok=True)

        train_src = ART_DIR / f"{stage}-train.jpg"
        if paths["train"].exists():
            shutil.copy2(paths["train"], train_src)
        train_rgba = flood_remove_white(Image.open(train_src))
        # Fit cleanly to max 732x200 preserving aspect ratio
        train_rgba.thumbnail((732, 200), Image.Resampling.LANCZOS)
        assert train_rgba.getextrema()[3][0] == 0, f"{stage} train must have transparent alpha"
        train_rgba.save(out_dir / "train.webp", quality=86, method=6)

        wall_src = ART_DIR / f"{stage}-wall.jpg"
        if paths["wall"].exists():
            shutil.copy2(paths["wall"], wall_src)
        wall_rgb = ImageOps.fit(Image.open(wall_src).convert("RGB"), (1000, 320), Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        wall_rgb.save(out_dir / "wall.webp", quality=84, method=6)
        print(f"Packed {stage}: train={train_rgba.size} ({(out_dir / 'train.webp').stat().st_size}B), wall={wall_rgb.size} ({(out_dir / 'wall.webp').stat().st_size}B)")


if __name__ == "__main__":
    main()
