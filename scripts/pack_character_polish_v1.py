from collections import deque
from pathlib import Path
from PIL import Image

BRAIN = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")
PUB = Path(r"C:\Users\analo\Documents\Playground\the-unknown-universe-doodle-beat-em-up\public\characters")


def flood_remove_white(im: Image.Image, thresh: int = 238) -> Image.Image:
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    visited = bytearray(w * h)
    q = deque()

    def is_bg(r: int, g: int, b: int) -> bool:
        return r >= thresh and g >= thresh and b >= thresh and max(r, g, b) - min(r, g, b) <= 22

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if is_bg(r, g, b):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Feather 1-px bright anti-aliased fringe adjacent to transparent pixels
    out = im.copy()
    opx = out.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r > 215 and g > 215 and b > 215 and max(r, g, b) - min(r, g, b) <= 24:
                if any(px[nx, ny][3] == 0 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                    opx[x, y] = (r, g, b, 0)
    return out


def pack_single(src_path: Path, dst_path: Path, cell_w: int, cell_h: int, foot_y: int, target_h: int):
    im = flood_remove_white(Image.open(src_path))
    bb = im.getbbox()
    assert bb, f"Empty image: {src_path}"
    cropped = im.crop(bb)
    cw, ch = cropped.size
    scale = target_h / ch
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    if nw > cell_w - 24:
        s2 = (cell_w - 24) / nw
        nw = max(1, round(nw * s2))
        nh = max(1, round(nh * s2))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (cell_w, cell_h), (0, 0, 0, 0))
    px = (cell_w - nw) // 2
    py = foot_y - nh
    canvas.paste(resized, (px, py), resized)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    if dst_path.suffix.lower() == ".webp":
        canvas.save(dst_path, "WEBP", quality=94, method=6)
    else:
        canvas.save(dst_path, "PNG", optimize=True)
    print(f"Packed {dst_path.name}: {cell_w}x{cell_h}, sprite={nw}x{nh}, foot={foot_y}")


def pack_zgod_death(src_path: Path, dst_path: Path):
    ref = Image.open(PUB / "z-god-v1" / "hands-idle.png").convert("RGBA")
    ref_bb = ref.getbbox()
    ref_h = ref_bb[3] - ref_bb[1]
    print(f"Z-God reference standing visH={ref_h}")

    im = flood_remove_white(Image.open(src_path))
    w, h = im.size
    # Split into 4 horizontal connected columns by scanning column alpha occupancy
    px = im.load()
    col_has = [any(px[x, y][3] > 20 for y in range(h)) for x in range(w)]
    spans = []
    in_span = False
    start = 0
    for x, occ in enumerate(col_has):
        if occ and not in_span:
            start = x
            in_span = True
        elif not occ and in_span:
            if x - start > 30:
                spans.append((start, x))
            in_span = False
    if in_span and w - start > 30:
        spans.append((start, w))
    assert len(spans) == 4, f"Expected 4 frames in Z-God death sheet, found {len(spans)}: {spans}"

    # Scale uniformly across all 4 frames using Frame 0's standing height -> ref_h
    frame_crops = []
    for sx, ex in spans:
        sub = im.crop((sx, 0, ex, h))
        bb = sub.getbbox()
        frame_crops.append(sub.crop(bb))

    scale = ref_h / frame_crops[0].size[1]
    sheet = Image.new("RGBA", (768 * 4, 512), (0, 0, 0, 0))
    for i, crop in enumerate(frame_crops):
        cw, ch = crop.size
        nw = max(1, round(cw * scale))
        nh = max(1, round(ch * scale))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = i * 768 + (768 - nw) // 2
        oy = 480 - nh
        sheet.paste(resized, (ox, oy), resized)
    sheet.save(dst_path, "PNG", optimize=True)
    print(f"Packed {dst_path.name}: {sheet.size}, scale={scale:.3f}")


pack_single(BRAIN / "barrett_crouch_1797569116116.jpg", PUB / "playable-v3" / "barrett-crouch.png", 640, 512, 480, 232)
pack_single(BRAIN / "nico_crouch_1797569124181.jpg", PUB / "equipment-v4" / "nico-hands-crouch.png", 768, 512, 480, 218)
pack_single(BRAIN / "ezra_crouch_1797569164968.jpg", PUB / "playable-v3" / "ezra-crouch.png", 640, 512, 480, 248)
pack_single(BRAIN / "teleportation_c_crouch_1797569112202.jpg", PUB / "playable-v3" / "teleportation_c-crouch.png", 640, 512, 480, 224)
pack_single(BRAIN / "killer_kai_crouch_1797569167541.jpg", PUB / "killer-kai-v1" / "crouch.webp", 384, 256, 240, 152)
pack_zgod_death(BRAIN / "zgod_death_collapse_1797569150043.jpg", PUB / "z-god-v1" / "death-collapse.png")
