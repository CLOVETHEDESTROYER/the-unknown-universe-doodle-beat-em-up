"""Extracts clean transparent 2D Street Fighter sprite atlases from generated 4x2 magenta-key sheets."""
import argparse
import json
import os
from collections import deque
from PIL import Image

FRAME_NAMES = [
    # Sheet 1: base (8 frames)
    "idle_1",
    "idle_2",
    "walk_1",
    "walk_2",
    "crouch",
    "jump",
    "block",
    "victory",
    # Sheet 2: normals (8 frames)
    "jab",
    "heavy",
    "kick",
    "low_kick",
    "air_kick",
    "hitstun",
    "ko_air",
    "ko_ground",
    # Sheet 3: specials (8 frames)
    "hadouken_charge",
    "hadouken_release",
    "shoryuken_launch",
    "shoryuken_apex",
    "tatsu_1",
    "tatsu_2",
    "tatsu_3",
    "tatsu_4",
]

CENTERED_FRAMES = {"jump", "air_kick", "ko_air", "shoryuken_apex", "tatsu_1", "tatsu_2", "tatsu_3", "tatsu_4"}


def is_magenta_bg(r, g, b, strict=False):
    """Detects pure or near-pure magenta chroma-key pixels (strict=True protects pink-clad fighters like Z-God!)."""
    if strict:
        return r >= 215 and b >= 210 and g <= 55 and abs(r - b) <= 40
    # Strong pink/magenta chroma where both R and B clearly dominate G
    rb_min = min(r, b)
    rb_diff = abs(r - b)
    if rb_min - g >= 58 and rb_diff <= 95 and rb_min >= 130:
        return True
    if r >= 185 and b >= 185 and g <= 135 and rb_diff <= 75:
        return True
    return False


def remove_magenta_background(cell_img, strict=False):
    rgba = cell_img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Pass 1: Clear all strongly-magenta pixels (exterior AND enclosed gaps between legs/arms!)
    alpha_mask = [[255] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 10 or is_magenta_bg(r, g, b, strict=strict):
                alpha_mask[y][x] = 0

    # Pass 2: Soft flood-fill from image borders for slightly anti-aliased pinkish border fringes
    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if alpha_mask[y][x] == 0:
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x] and alpha_mask[y][x] == 0:
                visited[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if alpha_mask[ny][nx] == 0:
                    visited[ny][nx] = True
                    q.append((nx, ny))
                elif (
                    (strict and r >= 185 and b >= 180 and g <= 95 and abs(r - b) <= 45)
                    or (not strict and min(r, b) - g >= 32 and abs(r - b) <= 90 and min(r, b) >= 105)
                ):
                    alpha_mask[ny][nx] = 0
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Pass 3: Strip tiny isolated noise specks (< 25 px) and remove magenta fringe on remaining edge pixels
    for y in range(h):
        for x in range(w):
            if alpha_mask[y][x] == 0:
                px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, _ = px[x, y]
                # De-fringe any residual pinkish tint touching transparent pixels
                touches_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and alpha_mask[ny][nx] == 0:
                        touches_bg = True
                        break
                is_fringe = (
                    (strict and r >= 165 and b >= 160 and g <= 105 and abs(r - b) <= 50)
                    or (not strict and min(r, b) - g >= 20 and abs(r - b) <= 85)
                )
                if touches_bg and is_fringe:
                    # Pull edge fringe cleanly toward crisp ink outline
                    avg = int((r * 0.25 + g * 0.5 + b * 0.25) * 0.45)
                    px[x, y] = (avg, avg, avg, 210)

    # Keep only meaningful connected components (drop stray bleed from neighboring cells at margins!)
    comp_id = [[-1] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 0 and comp_id[y][x] == -1:
                cid = len(comps)
                cq = deque([(x, y)])
                comp_id[y][x] = cid
                pts = []
                minx = maxx = x
                miny = maxy = y
                while cq:
                    cx, cy = cq.popleft()
                    pts.append((cx, cy))
                    if cx < minx:
                        minx = cx
                    if cx > maxx:
                        maxx = cx
                    if cy < miny:
                        miny = cy
                    if cy > maxy:
                        maxy = cy
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and comp_id[ny][nx] == -1 and px[nx, ny][3] > 0:
                            comp_id[ny][nx] = cid
                            cq.append((nx, ny))
                comps.append((len(pts), minx, miny, maxx, maxy, pts))

    if comps:
        comps.sort(key=lambda c: c[0], reverse=True)
        main_size = comps[0][0]
        # Drop tiny noise or foreign blobs glued purely to the outer 6px cell border!
        for size, minx, miny, maxx, maxy, pts in comps[1:]:
            touch_edge = minx <= 3 or maxx >= w - 4 or miny <= 3 or maxy >= h - 4
            if size < max(35, int(main_size * 0.008)) or (touch_edge and size < int(main_size * 0.12)):
                for cx, cy in pts:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = rgba.getbbox()
    if bbox is None:
        return Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    return rgba.crop(bbox)


def slice_4x2(path, strict=False):
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    cw = w / 4.0
    ch = h / 2.0
    frames = []
    for row in range(2):
        for col in range(4):
            x0 = int(round(col * cw))
            y0 = int(round(row * ch))
            x1 = int(round((col + 1) * cw))
            y1 = int(round((row + 1) * ch))
            cell = img.crop((x0, y0, x1, y1))
            frames.append(remove_magenta_background(cell, strict=strict))
    return frames


def build_atlas(fighter_id, base_path, normals_path, specials_path, out_dir, qa_dir, strict=False):
    sheet_base = slice_4x2(base_path, strict=strict)
    sheet_normals = slice_4x2(normals_path, strict=strict)
    sheet_specials = slice_4x2(specials_path, strict=strict)
    all_raw = sheet_base + sheet_normals + sheet_specials
    assert len(all_raw) == len(FRAME_NAMES)

    # Normalize each sheet independently against its own standing hero pose so character scale NEVER pops between sheets!
    target_stand_h = 208.0
    scale_base = target_stand_h / max(1, sheet_base[0].size[1])         # idle_1
    scale_normals = target_stand_h / max(1, sheet_normals[0].size[1])   # jab
    scale_specials = target_stand_h / max(1, sheet_specials[0].size[1]) # hadouken_charge
    frame_scales = ([scale_base] * 8) + ([scale_normals] * 8) + ([scale_specials] * 8)

    cell_w, cell_h = 288, 288
    cols, rows = 6, 4
    atlas = Image.new("RGBA", (cols * cell_w, rows * cell_h), (0, 0, 0, 0))
    qa_bg = Image.new("RGBA", (cols * cell_w, rows * cell_h), (26, 22, 42, 255))

    # Subtle checkerboard on QA sheet so alpha edges & ink outlines are easy to audit!
    qpx = qa_bg.load()
    for y in range(qa_bg.size[1]):
        for x in range(qa_bg.size[0]):
            if ((x // 16) + (y // 16)) % 2 == 0:
                qpx[x, y] = (38, 33, 58, 255)

    frames_meta = {}
    foot_baseline = cell_h - 14

    for idx, (name, raw) in enumerate(zip(FRAME_NAMES, all_raw)):
        rw, rh = raw.size
        # Keep consistent character proportions per sheet, clamping only extreme wide/tall specials so nothing clips!
        sc = frame_scales[idx]
        max_w = cell_w - 16
        max_h = cell_h - 18
        if rw * sc > max_w:
            sc = min(sc, max_w / rw)
        if rh * sc > max_h:
            sc = min(sc, max_h / rh)

        nw = max(1, int(round(rw * sc)))
        nh = max(1, int(round(rh * sc)))
        resized = raw.resize((nw, nh), Image.Resampling.LANCZOS)

        col = idx % cols
        row = idx // cols
        ox = col * cell_w
        oy = row * cell_h

        px_x = ox + (cell_w - nw) // 2
        if name in CENTERED_FRAMES:
            px_y = oy + (cell_h - nh) // 2
        else:
            px_y = oy + (foot_baseline - nh)

        atlas.alpha_composite(resized, (px_x, px_y))
        qa_bg.alpha_composite(resized, (px_x, px_y))

        frames_meta[name] = {
            "x": ox,
            "y": oy,
            "w": cell_w,
            "h": cell_h,
            "footY": foot_baseline if name not in CENTERED_FRAMES else cell_h // 2 + nh // 2,
        }

    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(qa_dir, exist_ok=True)
    webp_path = os.path.join(out_dir, f"{fighter_id}-sf.webp")
    json_path = os.path.join(out_dir, f"{fighter_id}-sf.json")
    qa_path = os.path.join(qa_dir, f"{fighter_id}_atlas_qa.png")

    atlas.save(webp_path, "WEBP", quality=92, method=6)
    qa_bg.save(qa_path, "PNG")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "image": f"/fighters/{fighter_id}-sf.webp",
                "cellWidth": cell_w,
                "cellHeight": cell_h,
                "footBaseline": foot_baseline,
                "frames": frames_meta,
            },
            f,
            indent=2,
        )
    print(f"[Atlas] Wrote {webp_path} ({os.path.getsize(webp_path)} bytes), {json_path}, QA: {qa_path}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--id", required=True)
    p.add_argument("--base", required=True)
    p.add_argument("--normals", required=True)
    p.add_argument("--specials", required=True)
    p.add_argument("--out-dir", required=True)
    p.add_argument("--qa-dir", required=True)
    p.add_argument("--strict-magenta", action="store_true")
    args = p.parse_args()
    build_atlas(
        args.id,
        args.base,
        args.normals,
        args.specials,
        args.out_dir,
        args.qa_dir,
        strict=args.strict_magenta,
    )


if __name__ == "__main__":
    main()
