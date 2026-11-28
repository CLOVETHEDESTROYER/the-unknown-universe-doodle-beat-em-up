"""Pack hand-drawn Rideable Doodle Slug Mech sprites into transparent WebPs."""
from collections import deque
from pathlib import Path
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "art" / "metal-slug-v1"
MS_OUT = ROOT / "public" / "metal-slug-v1"
BRAIN = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")
SRC = BRAIN / "doodle_slug_sheet_1795902419444.jpg"


def key_background(img: Image.Image, threshold: int = 236, feather: int = 210, max_sat: int = 20) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    bg = bytearray(w * h)
    visited = bytearray(w * h)

    def is_bg(r: int, g: int, b: int) -> bool:
        return r >= threshold and g >= threshold and b >= threshold and (max(r, g, b) - min(r, g, b)) <= max_sat

    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(*px[x, y][:3]):
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(*px[x, y][:3]):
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
                    if is_bg(*px[nx, ny][:3]):
                        q.append((nx, ny))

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
    mask = img.getchannel("A").point(lambda v: 255 if v >= min_alpha else 0)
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


def main():
    ART_DIR.mkdir(parents=True, exist_ok=True)
    MS_OUT.mkdir(parents=True, exist_ok=True)
    if SRC.exists():
        shutil.copy2(SRC, ART_DIR / "doodle-slug-sheet.jpg")
    sheet = Image.open(ART_DIR / "doodle-slug-sheet.jpg")
    w, h = sheet.size
    hw, hh = w // 2, h // 2

    specs = [
        (0, 0, "doodle-slug-idle.webp", (240, 195)),
        (1, 0, "doodle-slug-piloted.webp", (240, 205)),
        (0, 1, "doodle-slug-mortar.webp", (96, 68)),
        (1, 1, "doodle-slug-wreck.webp", (240, 190)),
    ]
    outputs = []
    for c, r, fname, max_sz in specs:
        quad = sheet.crop((c * hw, r * hh, (c + 1) * hw, (r + 1) * hh))
        packed = fit_box(key_background(quad), max_sz)
        out = MS_OUT / fname
        packed.save(out, "WEBP", quality=92, method=6)
        print(f"Saved {out.relative_to(ROOT)} ({packed.width}x{packed.height})")
        outputs.append(out)

    # Checkered contact sheet
    cell_w, cell_h = 260, 230
    canvas = Image.new("RGBA", (4 * cell_w, cell_h), (210, 214, 224, 255))
    draw = ImageDraw.Draw(canvas)
    for y in range(0, canvas.height, 16):
        for x in range(0, canvas.width, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                draw.rectangle((x, y, x + 15, y + 15), fill=(182, 188, 200, 255))
    for i, p in enumerate(outputs):
        im = Image.open(p).convert("RGBA")
        im.thumbnail((cell_w - 20, cell_h - 32), Image.Resampling.LANCZOS)
        canvas.alpha_composite(im, (i * cell_w + (cell_w - im.width) // 2, (cell_h - 24 - im.height) // 2 + 6))
        draw.text((i * cell_w + 10, cell_h - 20), p.stem, fill=(20, 20, 32, 255))
    contact = BRAIN / "scratch" / "doodle_slug_contact.png"
    canvas.save(contact)
    print(f"Contact sheet -> {contact}")


if __name__ == "__main__":
    main()
