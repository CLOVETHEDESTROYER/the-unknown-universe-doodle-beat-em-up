"""Pack generated Christmas Crate sprite strip, Frosty Flurry 16-frame buddy,
14 holiday item/bonus icons, and 7 Holiday Specials character illustrations."""
from __future__ import annotations

import hashlib
import json
import shutil
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "art/christmas-crate-v1"
BRAIN_DIR = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")

SOURCES = {
    "crate": BRAIN_DIR / "christmas_crate_sheet_1796593939377.jpg",
    "buddy": BRAIN_DIR / "frosty_flurry_sheet_v2_1796593953713.jpg",
    "icons": BRAIN_DIR / "christmas_icons_sheet_notext_1796593973491.jpg",
    "cards": {
        "xgod-sleigh-ride": BRAIN_DIR / "xgod_sleigh_ride_1796593943456.jpg",
        "kai-nutcracker": BRAIN_DIR / "kai_nutcracker_1796593947324.jpg",
        "nico-snowball-fort": BRAIN_DIR / "nico_snowball_fort_1796593965681.jpg",
        "ezra-yule-hearth": BRAIN_DIR / "ezra_yule_hearth_1796593942757.jpg",
        "c-wrapping-portal": BRAIN_DIR / "c_wrapping_portal_1796593964076.jpg",
        "shadow-midnight-star": BRAIN_DIR / "shadow_midnight_star_1796593960004.jpg",
        "king-feast-carol": BRAIN_DIR / "king_feast_carol_1796593937196.jpg",
        "xgod-rudolph-stopmotion": BRAIN_DIR / "xgod_rudolph_stopmotion_1796615590323.jpg",
        "klause-rudolph-stopmotion": BRAIN_DIR / "klause_rudolph_stopmotion_1796615602120.jpg",
    },
}

SHOP_ICON_IDS = [
    "peppermint-ink",
    "sleighbell-trail",
    "aurora-burst",
    "santa-cap",
    "frost-visors",
    "jingle-boots",
    "blizzard-burst",
    "north-star-beam",
]

DISCOVERY_ICON_IDS = [
    "festive-cape",
    "reindeer-crown",
    "snowfall-celebration",
    "holiday-chronicle",
]


def remove_magenta_rgba(cell: Image.Image, flood_pink_glow: bool = False) -> Image.Image:
    """Convert #FF00FF chroma-key background (and hollow magenta loops) to clean RGBA alpha."""
    rgba = np.array(cell.convert("RGBA"), dtype=np.float32)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]

    # Core #FF00FF / alternating-cell magenta detector (spares crimson red where b is low, and cyan where r is low)
    magentaness = np.minimum(r, b) - g
    strict_bg = (magentaness > 82) & (r > 155) & (b > 140) & (g < 120)

    # Optional corner flood-fill for soft pinkish JPEG glow in background around open crate
    if flood_pink_glow:
        h, w = r.shape
        soft_bg = (magentaness > 48) & (r > 165) & (b > 135) & (r < b * 1.38) & (b > g * 1.42)
        visited = np.zeros((h, w), dtype=bool)
        q: deque[tuple[int, int]] = deque()
        for x in range(w):
            for y in (0, h - 1):
                if (strict_bg[y, x] or soft_bg[y, x]) and not visited[y, x]:
                    visited[y, x] = True
                    q.append((y, x))
        for y in range(h):
            for x in (0, w - 1):
                if (strict_bg[y, x] or soft_bg[y, x]) and not visited[y, x]:
                    visited[y, x] = True
                    q.append((y, x))
        while q:
            cy, cx = q.popleft()
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and (strict_bg[ny, nx] or soft_bg[ny, nx]):
                    visited[ny, nx] = True
                    q.append((ny, nx))
        bg_mask = strict_bg | visited
    else:
        bg_mask = strict_bg

    # Smooth feather ramp on anti-aliased boundary pixels
    alpha = np.where(bg_mask, 0.0, np.clip(1.0 - np.maximum(0.0, magentaness - 46.0) / 42.0, 0.0, 1.0) * 255.0)

    # Despill magenta tint from semi-transparent edge pixels
    fringe = (alpha > 0) & (alpha < 252) & (magentaness > 24)
    rgba[:, :, 0] = np.where(fringe, np.minimum(r, g + 36), r)
    rgba[:, :, 2] = np.where(fringe, np.minimum(b, g + 36), b)
    rgba[:, :, 3] = alpha

    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")


def pack_christmas_crate(preview: Image.Image) -> dict:
    src = ART_DIR / "sources/christmas-crate-sheet.jpg"
    src.parent.mkdir(parents=True, exist_ok=True)
    if SOURCES["crate"].exists():
        shutil.copy2(SOURCES["crate"], src)

    im = Image.open(src).convert("RGB")
    w, h = im.size
    inset = 10  # Trim thin black 2x2 divider line cleanly
    raw_cells = [
        im.crop(
            (
                (i % 2) * (w // 2) + inset,
                (i // 2) * (h // 2) + inset,
                ((i % 2) + 1) * (w // 2) - inset,
                ((i // 2) + 1) * (h // 2) - inset,
            )
        )
        for i in range(4)
    ]
    frames = [remove_magenta_rgba(c, flood_pink_glow=True) for c in raw_cells]
    boxes = [f.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox() for f in frames]
    assert all(boxes), "All 4 Christmas Crate frames must contain solid pixels"

    scale = min(338 / max(b[2] - b[0] for b in boxes), 346 / max(b[3] - b[1] for b in boxes))
    strip = Image.new("RGBA", (384 * 4, 384))
    for i, (frame, box) in enumerate(zip(frames, boxes)):
        scaled = frame.resize(
            (round(frame.width * scale), round(frame.height * scale)),
            Image.Resampling.LANCZOS,
        )
        x = round(192 - (box[0] + box[2]) / 2 * scale)
        y = round(366 - box[3] * scale)
        slot = Image.new("RGBA", (384, 384))
        slot.alpha_composite(scaled, (x, y))
        strip.alpha_composite(slot, (i * 384, 0))
        thumb = slot.resize((190, 190), Image.Resampling.LANCZOS)
        preview.paste(thumb, (20 + i * 205, 42), thumb)

    assert strip.getextrema()[3][0] == 0, "Christmas crate strip must preserve transparent alpha"
    out_dir = ROOT / "public/workshop/crates-v2"
    out_dir.mkdir(parents=True, exist_ok=True)
    strip_path = out_dir / "christmas.webp"
    poster_path = out_dir / "christmas-poster.webp"
    strip.save(strip_path, lossless=True, method=6)
    strip.crop((0, 0, 384, 384)).save(poster_path, lossless=True, method=6)
    return {
        "strip": str(strip_path.relative_to(ROOT)),
        "poster": str(poster_path.relative_to(ROOT)),
        "bytes": strip_path.stat().st_size + poster_path.stat().st_size,
    }


def pack_frosty_flurry(preview: Image.Image) -> dict:
    src = ART_DIR / "sources/frosty-flurry-sheet.jpg"
    if SOURCES["buddy"].exists():
        shutil.copy2(SOURCES["buddy"], src)

    im = Image.open(src).convert("RGB")
    w, h = im.size
    cells = []
    boxes = []
    for n in range(16):
        r_idx, c_idx = divmod(n, 4)
        crop = im.crop(
            (
                round(c_idx * w / 4) + 4,
                round(r_idx * h / 4) + 4,
                round((c_idx + 1) * w / 4) - 4,
                round((r_idx + 1) * h / 4) - 4,
            )
        )
        rgba = remove_magenta_rgba(crop, flood_pink_glow=False)
        box = rgba.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        assert box, f"Frosty Flurry frame {n} missing pixels"
        cells.append(rgba)
        boxes.append(box)

    # Shared scale across idle+fly (0..11) and assist cast (12..15) so proportions stay rock-solid
    scale_body = 216 / max(max(b[2] - b[0], b[3] - b[1]) for b in boxes[:12])
    scale_cast = 236 / max(max(b[2] - b[0], b[3] - b[1]) for b in boxes[12:])
    sheet = Image.new("RGBA", (256 * 4, 256 * 4))
    packed = []
    for n, (cell, box) in enumerate(zip(cells, boxes)):
        sc = scale_body if n < 12 else scale_cast
        trimmed = cell.crop(box)
        resized = trimmed.resize(
            (max(1, round(trimmed.width * sc)), max(1, round(trimmed.height * sc))),
            Image.Resampling.LANCZOS,
        )
        frame = Image.new("RGBA", (256, 256))
        frame.alpha_composite(resized, ((256 - resized.width) // 2, (256 - resized.height) // 2))
        packed.append(frame)
        sheet.alpha_composite(frame, ((n % 4) * 256, (n // 4) * 256))

    assert sheet.getextrema()[3][0] == 0, "Frosty Flurry sheet must have transparent alpha"
    buddy_dir = ROOT / "public/buddies/v2"
    buddy_dir.mkdir(parents=True, exist_ok=True)
    sheet_path = buddy_dir / "frosty-flurry.webp"
    poster_path = buddy_dir / "frosty-flurry-poster.webp"
    sheet.save(sheet_path, lossless=True, method=6)
    packed[0].save(poster_path, lossless=True, method=6)

    manifest_path = buddy_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["frosty-flurry"] = {
        "name": "Frosty Flurry",
        "columns": 4,
        "rows": 4,
        "size": 256,
        "frames": 16,
        "hasEffect": False,
        "buddy": True,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    for idx, f_idx in enumerate((0, 5, 9, 14)):
        thumb = packed[f_idx].resize((140, 140), Image.Resampling.LANCZOS)
        preview.paste(thumb, (860 + (idx % 2) * 145, 48 + (idx // 2) * 145), thumb)

    return {
        "sheet": str(sheet_path.relative_to(ROOT)),
        "poster": str(poster_path.relative_to(ROOT)),
        "bytes": sheet_path.stat().st_size + poster_path.stat().st_size,
    }


def pack_holiday_icons(preview: Image.Image) -> dict:
    src = ART_DIR / "sources/christmas-icons-sheet.jpg"
    if SOURCES["icons"].exists():
        shutil.copy2(SOURCES["icons"], src)

    im = Image.open(src).convert("RGB")
    w, h = im.size
    kai_dir = ROOT / "public/workshop/kai-v1"
    bonus_dir = ROOT / "public/workshop/bonuses-v1"
    kai_dir.mkdir(parents=True, exist_ok=True)
    bonus_dir.mkdir(parents=True, exist_ok=True)

    all_ids = SHOP_ICON_IDS + DISCOVERY_ICON_IDS
    packed_icons: dict[str, Image.Image] = {}
    for idx, item_id in enumerate(all_ids):
        r_idx, c_idx = divmod(idx, 4)
        crop = im.crop(
            (
                round(c_idx * w / 4) + 8,
                round(r_idx * h / 3) + 8,
                round((c_idx + 1) * w / 4) - 8,
                round((r_idx + 1) * h / 3) - 8,
            )
        )
        rgba = remove_magenta_rgba(crop, flood_pink_glow=True)
        box = rgba.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        assert box, f"Holiday icon {item_id} missing pixels"
        trimmed = rgba.crop(box)
        sc = min(226 / trimmed.width, 226 / trimmed.height)
        resized = trimmed.resize(
            (max(1, round(trimmed.width * sc)), max(1, round(trimmed.height * sc))),
            Image.Resampling.LANCZOS,
        )
        canvas = Image.new("RGBA", (256, 256))
        canvas.alpha_composite(resized, ((256 - resized.width) // 2, (256 - resized.height) // 2))
        assert canvas.getextrema()[3][0] == 0
        packed_icons[item_id] = canvas

        if item_id in SHOP_ICON_IDS:
            canvas.save(kai_dir / f"{item_id}-poster.webp", lossless=True, method=6)
        else:
            canvas.save(bonus_dir / f"{item_id}.webp", lossless=True, method=6)

        thumb = canvas.resize((92, 92), Image.Resampling.LANCZOS)
        preview.paste(thumb, (20 + (idx % 7) * 102, 260 + (idx // 7) * 102), thumb)

    # Compose 2 cohesive 256x256 icons for the one-time Holiday Gift Stockings using our generated holiday art!
    gold_icon = Image.open(bonus_dir / "gold-cache.webp").convert("RGBA").resize((176, 176), Image.Resampling.LANCZOS)
    gems_icon = Image.open(bonus_dir / "gem-pouch.webp").convert("RGBA").resize((126, 126), Image.Resampling.LANCZOS)
    bells_badge = packed_icons["sleighbell-trail"].resize((124, 124), Image.Resampling.LANCZOS)
    stocking = Image.new("RGBA", (256, 256))
    stocking.alpha_composite(gold_icon, (18, 56))
    stocking.alpha_composite(gems_icon, (116, 108))
    stocking.alpha_composite(bells_badge, (72, 8))
    stocking.save(bonus_dir / "yuletide-stocking.webp", lossless=True, method=6)

    crate_icon = Image.open(ROOT / "public/workshop/crates-v2/christmas-poster.webp").convert("RGBA").resize((196, 196), Image.Resampling.LANCZOS)
    cap_badge = packed_icons["santa-cap"].resize((112, 112), Image.Resampling.LANCZOS)
    care_pack = Image.new("RGBA", (256, 256))
    care_pack.alpha_composite(crate_icon, (24, 52))
    care_pack.alpha_composite(cap_badge, (128, 8))
    care_pack.save(bonus_dir / "north-pole-care-pack.webp", lossless=True, method=6)

    for extra_idx, extra_im in enumerate((stocking, care_pack), start=12):
        thumb = extra_im.resize((92, 92), Image.Resampling.LANCZOS)
        preview.paste(thumb, (20 + (extra_idx % 7) * 102, 260 + (extra_idx // 7) * 102), thumb)

    # Compose 4 crisp 256x256 Workshop icons for the Holiday Combat Upgrades from our generated holiday art!
    # 1. Snowball Rounds: blaster + tumbling snowball volley badge
    blaster_base = Image.open(ROOT / "public/workshop/v1/blaster-poster.webp").convert("RGBA").resize((176, 176), Image.Resampling.LANCZOS)
    snow_volley = packed_icons["blizzard-burst"].resize((164, 164), Image.Resampling.LANCZOS)
    snowball_rounds = Image.new("RGBA", (256, 256))
    snowball_rounds.alpha_composite(blaster_base, (8, 66))
    snowball_rounds.alpha_composite(snow_volley, (84, 8))
    snowball_rounds.save(kai_dir / "snowball-rounds-poster.webp", lossless=True, method=6)

    # 2. Ornament Cluster Bombs: crimson-tinted grenade + festive wreath & golden sleighbells
    raw_grenade = Image.open(ROOT / "public/metal-slug-v1/grenade.webp").convert("RGBA").resize((174, 174), Image.Resampling.LANCZOS)
    g_arr = np.array(raw_grenade, dtype=np.float32)
    lum = 0.299 * g_arr[:, :, 0] + 0.587 * g_arr[:, :, 1] + 0.114 * g_arr[:, :, 2]
    g_arr[:, :, 0] = np.clip(lum * 1.48 + 38, 0, 255)
    g_arr[:, :, 1] = np.clip(lum * 0.42, 0, 255)
    g_arr[:, :, 2] = np.clip(lum * 0.52 + 12, 0, 255)
    ruby_grenade = Image.fromarray(g_arr.astype(np.uint8), "RGBA")
    wreath_ring = packed_icons["aurora-burst"].resize((216, 216), Image.Resampling.LANCZOS)
    bell_cap = packed_icons["sleighbell-trail"].resize((104, 104), Image.Resampling.LANCZOS)
    ornament_bomb = Image.new("RGBA", (256, 256))
    ornament_bomb.alpha_composite(wreath_ring, (20, 24))
    ornament_bomb.alpha_composite(ruby_grenade, (41, 56))
    ornament_bomb.alpha_composite(bell_cap, (132, 8))
    ornament_bomb.save(kai_dir / "ornament-grenades-poster.webp", lossless=True, method=6)

    # 3. Icicle Shatter Rounds: 3 fanning crystal ice lances
    lance_center = packed_icons["north-star-beam"].resize((192, 192), Image.Resampling.LANCZOS)
    lance_left = packed_icons["north-star-beam"].resize((148, 148), Image.Resampling.LANCZOS).rotate(24, resample=Image.Resampling.BICUBIC, expand=True)
    lance_right = packed_icons["north-star-beam"].resize((148, 148), Image.Resampling.LANCZOS).rotate(-24, resample=Image.Resampling.BICUBIC, expand=True)
    icicle_shatter = Image.new("RGBA", (256, 256))
    icicle_shatter.alpha_composite(lance_left, (4, 48))
    icicle_shatter.alpha_composite(lance_right, (68, 56))
    icicle_shatter.alpha_composite(lance_center, (32, 22))
    icicle_shatter.save(kai_dir / "icicle-shatter-poster.webp", lossless=True, method=6)

    # 4. Snowglobe Barrier: crystal snowglobe + glowing shield emblem
    globe_base = packed_icons["snowfall-celebration"].resize((222, 222), Image.Resampling.LANCZOS)
    frost_rim = packed_icons["blizzard-burst"].resize((108, 108), Image.Resampling.LANCZOS)
    snowglobe_barrier = Image.new("RGBA", (256, 256))
    snowglobe_barrier.alpha_composite(globe_base, (17, 18))
    snowglobe_barrier.alpha_composite(frost_rim, (136, 134))
    snowglobe_barrier.save(kai_dir / "snowglobe-barrier-poster.webp", lossless=True, method=6)

    for c_idx, c_im in enumerate((snowball_rounds, ornament_bomb, icicle_shatter, snowglobe_barrier)):
        thumb = c_im.resize((88, 88), Image.Resampling.LANCZOS)
        preview.paste(thumb, (748 + (c_idx % 2) * 96, 262 + (c_idx // 2) * 96), thumb)

    return {"shopIcons": len(SHOP_ICON_IDS) + 4, "discoveryIcons": len(DISCOVERY_ICON_IDS) + 2}


def pack_holiday_cards(preview: Image.Image) -> list[dict]:
    cards_dir = ROOT / "public/workshop/crates-v2/cards"
    cards_dir.mkdir(parents=True, exist_ok=True)
    delivered = []
    for idx, (card_id, src_path) in enumerate(SOURCES["cards"].items()):
        dst_src = ART_DIR / f"sources/{card_id}.jpg"
        if src_path.exists():
            shutil.copy2(src_path, dst_src)
        raw = ImageOps.exif_transpose(Image.open(dst_src)).convert("RGB")
        full = ImageOps.fit(raw, (1024, 1536), Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        full_path = cards_dir / f"{card_id}.webp"
        poster_path = cards_dir / f"{card_id}-poster.webp"
        full.save(full_path, quality=88, method=6)
        poster = full.resize((512, 768), Image.Resampling.LANCZOS)
        poster.save(poster_path, quality=78, method=6)

        thumb = poster.resize((122, 183), Image.Resampling.LANCZOS)
        preview.paste(thumb, (20 + idx * 128, 495))
        delivered.append(
            {
                "id": card_id,
                "sourceSha256": hashlib.sha256(dst_src.read_bytes()).hexdigest(),
                "fullBytes": full_path.stat().st_size,
                "posterBytes": poster_path.stat().st_size,
            }
        )
    return delivered


def main() -> None:
    ART_DIR.mkdir(parents=True, exist_ok=True)
    preview = Image.new("RGB", (1180, 760), "#132930")
    draw = ImageDraw.Draw(preview)
    draw.text((20, 14), "CHRISTMAS CRATE STRIP (4 FRAMES) + FROSTY FLURRY BUDDY (16 FRAMES)", fill="#fff1c7")
    draw.text((20, 238), "14 HOLIDAY WORKSHOP ICONS & ONE-TIME GIFT DISCOVERIES", fill="#9ef6ff")
    draw.text((20, 468), "9 HOLIDAY SPECIALS COLLECTIBLE CHARACTER ILLUSTRATIONS (1024x1536)", fill="#fde047")

    crate_info = pack_christmas_crate(preview)
    buddy_info = pack_frosty_flurry(preview)
    icons_info = pack_holiday_icons(preview)
    cards_info = pack_holiday_cards(preview)

    preview_path = ART_DIR / "preview-sheet.jpg"
    preview.save(preview_path, quality=92)
    report = {
        "crate": crate_info,
        "buddy": buddy_info,
        "icons": icons_info,
        "cards": cards_info,
    }
    (ART_DIR / "generation.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"crateBytes": crate_info["bytes"], "buddyBytes": buddy_info["bytes"], "icons": icons_info, "cards": len(cards_info)}))


if __name__ == "__main__":
    main()
