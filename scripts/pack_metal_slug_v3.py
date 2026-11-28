"""Pack Pass 3 hand-drawn War-Machine Mini-Bosses, Captive Ally, Riot Shield, and Shell into transparent WebPs."""
from collections import deque
from pathlib import Path
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "art" / "metal-slug-v1"
MS_OUT = ROOT / "public" / "metal-slug-v1"
BRAIN = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")

SOURCES = {
    "minibosses-sheet-a.jpg": BRAIN / "minibosses_sheet_a_1795888690434.jpg",
    "minibosses-sheet-b.jpg": BRAIN / "minibosses_sheet_b_1795888716778.jpg",
}


def key_background(
    img: Image.Image,
    include_interior_white: bool = False,
    threshold: int = 236,
    feather: int = 210,
    max_sat: int = 20,
) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    bg = bytearray(w * h)

    def is_bg_pixel(r: int, g: int, b: int) -> bool:
        sat = max(r, g, b) - min(r, g, b)
        return r >= threshold and g >= threshold and b >= threshold and sat <= max_sat

    if include_interior_white:
        for y in range(h):
            row = y * w
            for x in range(w):
                if is_bg_pixel(*px[x, y][:3]):
                    bg[row + x] = 1
                    px[x, y] = (255, 255, 255, 0)
    else:
        visited = bytearray(w * h)
        q = deque()
        for x in range(w):
            for y in (0, h - 1):
                idx = y * w + x
                if not visited[idx] and is_bg_pixel(*px[x, y][:3]):
                    visited[idx] = 1
                    q.append((x, y))
        for y in range(h):
            for x in (0, w - 1):
                idx = y * w + x
                if not visited[idx] and is_bg_pixel(*px[x, y][:3]):
                    visited[idx] = 1
                    q.append((x, y))
        while q:
            x, y = q.popleft()
            idx = y * w + x
            bg[idx] = 1
            px[x, y] = (255, 255, 255, 0)
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if not visited[nidx]:
                        visited[nidx] = 1
                        if is_bg_pixel(*px[nx, ny][:3]):
                            q.append((nx, ny))

    # 2-pass border feather to dissolve JPEG halos
    for _ in range(2):
        updates = []
        for y in range(1, h - 1):
            row = y * w
            for x in range(1, w - 1):
                idx = row + x
                if bg[idx]:
                    continue
                if bg[idx - 1] or bg[idx + 1] or bg[idx - w] or bg[idx + w]:
                    r, g, b, a = px[x, y]
                    lum = (r + g + b) // 3
                    sat = max(r, g, b) - min(r, g, b)
                    if lum >= feather and sat <= max_sat + 14:
                        new_a = int(a * max(0.0, (threshold - lum) / max(1, threshold - feather)))
                        updates.append((x, y, (r, g, b, new_a), new_a == 0))
        for x, y, color, became_bg in updates:
            px[x, y] = color
            if became_bg:
                bg[y * w + x] = 1
    return rgba


def trim_alpha(img: Image.Image, min_alpha: int = 24) -> Image.Image:
    alpha = img.getchannel("A")
    mask = alpha.point(lambda v: 255 if v >= min_alpha else 0)
    bbox = mask.getbbox()
    return img.crop(bbox) if bbox else img


def fit_box(img: Image.Image, max_size: tuple[int, int], pad: int = 4) -> Image.Image:
    trimmed = trim_alpha(img)
    mw, mh = max_size
    scale = min((mw - pad * 2) / max(1, trimmed.width), (mh - pad * 2) / max(1, trimmed.height))
    nw = max(1, int(round(trimmed.width * scale)))
    nh = max(1, int(round(trimmed.height * scale)))
    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    canvas.alpha_composite(resized, (pad, pad))
    return canvas


def crop_quad(sheet: Image.Image, col: int, row: int) -> Image.Image:
    w, h = sheet.size
    hw, hh = w // 2, h // 2
    return sheet.crop((col * hw, row * hh, (col + 1) * hw, (row + 1) * hh))


def save_webp(img: Image.Image, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "WEBP", quality=92, method=6)
    print(f"Saved {out_path.relative_to(ROOT)} ({img.width}x{img.height})")


def build_contact_sheet(paths: list[Path], out_file: Path):
    cols = 4
    rows = (len(paths) + cols - 1) // cols
    cell_w, cell_h = 260, 240
    canvas = Image.new("RGBA", (cols * cell_w, rows * cell_h), (210, 214, 224, 255))
    draw = ImageDraw.Draw(canvas)
    for y in range(0, canvas.height, 16):
        for x in range(0, canvas.width, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                draw.rectangle((x, y, x + 15, y + 15), fill=(182, 188, 200, 255))
    for i, p in enumerate(paths):
        im = Image.open(p).convert("RGBA")
        im.thumbnail((cell_w - 24, cell_h - 36), Image.Resampling.LANCZOS)
        cx = (i % cols) * cell_w + (cell_w - im.width) // 2
        cy = (i // cols) * cell_h + (cell_h - 24 - im.height) // 2 + 6
        canvas.alpha_composite(im, (cx, cy))
        draw.text(((i % cols) * cell_w + 10, (i // cols) * cell_h + cell_h - 20), p.stem, fill=(20, 20, 32, 255))
    out_file.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_file)
    print(f"Contact sheet -> {out_file}")


def main():
    ART_DIR.mkdir(parents=True, exist_ok=True)
    MS_OUT.mkdir(parents=True, exist_ok=True)
    for name, src in SOURCES.items():
        if src.exists():
            shutil.copy2(src, ART_DIR / name)

    sheet_a = Image.open(ART_DIR / "minibosses-sheet-a.jpg")
    sheet_b = Image.open(ART_DIR / "minibosses-sheet-b.jpg")

    specs = [
        (sheet_a, 0, 0, "miniboss-l1.webp", (280, 220), True),
        (sheet_a, 1, 0, "miniboss-l2.webp", (280, 220), True),
        (sheet_a, 0, 1, "miniboss-l3.webp", (280, 220), False),
        (sheet_a, 1, 1, "miniboss-l4.webp", (280, 240), True),
        (sheet_b, 0, 0, "miniboss-l6.webp", (280, 220), True),
        (sheet_b, 1, 0, "captive-ally.webp", (132, 152), False),
        (sheet_b, 0, 1, "riot-shield.webp", (110, 160), False),
        (sheet_b, 1, 1, "miniboss-shell.webp", (84, 68), False),
    ]

    outputs = []
    for sheet, c, r, fname, max_sz, interior_white in specs:
        quad = crop_quad(sheet, c, r)
        cleaned = key_background(quad, include_interior_white=interior_white)
        packed = fit_box(cleaned, max_sz)
        out = MS_OUT / fname
        save_webp(packed, out)
        outputs.append(out)

    build_contact_sheet(outputs, BRAIN / "scratch" / "miniboss_pack_contact.png")


if __name__ == "__main__":
    main()
