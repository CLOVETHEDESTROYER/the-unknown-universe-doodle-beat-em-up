"""
Pack 24-frame Street Fighter 2D atlases (<id>-sf.webp + <id>-sf.json) for the 7
newly unlocked Universe Fighter VS characters from their existing hand-drawn
campaign sprite sheets.
"""
import json
import os
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
OUT_DIR = os.path.join(PUBLIC, "fighters")

CELL_W = 288
CELL_H = 288
COLS = 6
ROWS = 4
FOOT_BASELINE = 274

FRAME_ORDER = [
    ("idle_1", 274),
    ("idle_2", 274),
    ("walk_1", 274),
    ("walk_2", 274),
    ("crouch", 274),
    ("jump", 246),
    ("block", 274),
    ("victory", 274),
    ("jab", 274),
    ("heavy", 274),
    ("kick", 274),
    ("low_kick", 274),
    ("air_kick", 242),
    ("hitstun", 274),
    ("ko_air", 225),
    ("ko_ground", 274),
    ("hadouken_charge", 274),
    ("hadouken_release", 274),
    ("shoryuken_launch", 274),
    ("shoryuken_apex", 256),
    ("tatsu_1", 246),
    ("tatsu_2", 246),
    ("tatsu_3", 236),
    ("tatsu_4", 250),
]

_img_cache = {}
_json_cache = {}


def load_img(rel_path: str) -> Image.Image:
    full = os.path.join(PUBLIC, rel_path)
    if full not in _img_cache:
        _img_cache[full] = Image.open(full).convert("RGBA")
    return _img_cache[full]


def grid_frame(rel_path: str, cols: int, rows: int, index: int, flip_x: bool = False, rotate: float = 0.0) -> Image.Image:
    im = load_img(rel_path)
    fw = im.width // cols
    fh = im.height // rows
    c = index % cols
    r = index // cols
    crop = im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
    if flip_x:
        crop = ImageOps.mirror(crop)
    if rotate:
        crop = crop.rotate(rotate, resample=Image.Resampling.BICUBIC, expand=True)
    return crop


def tp_frame(json_rel: str, img_rel: str, frame_index: int, flip_x: bool = False, rotate: float = 0.0) -> Image.Image:
    full_j = os.path.join(PUBLIC, json_rel)
    if full_j not in _json_cache:
        with open(full_j, "r", encoding="utf-8") as f:
            _json_cache[full_j] = json.load(f)
    data = _json_cache[full_j]
    frames = data["textures"][0]["frames"]
    info = frames[frame_index % len(frames)]
    rect = info["frame"]
    im = load_img(img_rel)
    crop = im.crop((rect["x"], rect["y"], rect["x"] + rect["w"], rect["y"] + rect["h"]))
    if flip_x:
        crop = ImageOps.mirror(crop)
    if rotate:
        crop = crop.rotate(rotate, resample=Image.Resampling.BICUBIC, expand=True)
    return crop


def trim_alpha(im: Image.Image) -> Image.Image:
    # Strip tiny stray low-alpha pixels (< 16) before computing bbox
    alpha = im.getchannel("A")
    mask = alpha.point(lambda a: 255 if a >= 16 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return im.crop((0, 0, 1, 1))
    return im.crop(bbox)


def fit_to_cell(im: Image.Image, target_scale: float, foot_y: int, max_w: int = 264, max_h: int = 260) -> Image.Image:
    trimmed = trim_alpha(im)
    tw, th = trimmed.size
    if tw <= 1 or th <= 1:
        return Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))

    scale = target_scale
    nw = max(1, int(round(tw * scale)))
    nh = max(1, int(round(th * scale)))

    # Clamp only if an oversized slash/cape/special pose would clip outside the cell
    if nw > max_w or nh > max_h:
        clamp = min(max_w / nw, max_h / nh)
        nw = max(1, int(round(nw * clamp)))
        nh = max(1, int(round(nh * clamp)))

    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    cell = Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))
    px = (CELL_W - nw) // 2
    py = foot_y - nh
    if py < 6:
        py = 6
    if py + nh > CELL_H - 4:
        py = CELL_H - 4 - nh
    cell.alpha_composite(resized, (px, py))
    return cell


def pack_fighter(fighter_id: str, frame_map: dict, standing_height: int = 208):
    # Derive a consistent scale from idle_1's opaque height
    idle_trim = trim_alpha(frame_map["idle_1"])
    base_scale = standing_height / max(1, idle_trim.height)

    sheet = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    frames_meta = {}

    for idx, (fname, foot_y) in enumerate(FRAME_ORDER):
        col = idx % COLS
        row = idx // COLS
        src = frame_map[fname]
        # For frames that came from a differently-scaled sheet (like TP sheets vs 512px sheets),
        # allow optional per-frame override tuple (img, scale_mult) or auto-normalize if height differs wildly.
        if isinstance(src, tuple):
            img_obj, custom_h = src
            t = trim_alpha(img_obj)
            scale = custom_h / max(1, t.height)
            cell = fit_to_cell(img_obj, scale, foot_y)
        else:
            # Grounded KO lying flat is wide & short, keep natural proportion via base_scale
            cell = fit_to_cell(src, base_scale, foot_y)

        sheet.alpha_composite(cell, (col * CELL_W, row * CELL_H))
        frames_meta[fname] = {
            "x": col * CELL_W,
            "y": row * CELL_H,
            "w": CELL_W,
            "h": CELL_H,
            "footY": foot_y,
        }

    webp_path = os.path.join(OUT_DIR, f"{fighter_id}-sf.webp")
    json_path = os.path.join(OUT_DIR, f"{fighter_id}-sf.json")
    sheet.save(webp_path, "WEBP", quality=92, method=6)
    meta = {
        "image": f"/fighters/{fighter_id}-sf.webp?v=1",
        "cellWidth": CELL_W,
        "cellHeight": CELL_H,
        "footBaseline": FOOT_BASELINE,
        "frames": frames_meta,
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(f"Packed {fighter_id}: {webp_path} ({os.path.getsize(webp_path) // 1024} KB)")


def build_ezra():
    # playable-v3: 640x512 cells (idle:1, crouch:1, attack:3, jump:4, run:8); equipment-v4/ezra-death-collapse: 6x1 (512x512)
    frames = {
        "idle_1": grid_frame("characters/playable-v3/ezra-idle.png", 1, 1, 0),
        "idle_2": grid_frame("characters/playable-v3/ezra-run.png", 8, 1, 0),
        "walk_1": grid_frame("characters/playable-v3/ezra-run.png", 8, 1, 2),
        "walk_2": grid_frame("characters/playable-v3/ezra-run.png", 8, 1, 6),
        "crouch": grid_frame("characters/playable-v3/ezra-crouch.png", 1, 1, 0),
        "jump": grid_frame("characters/playable-v3/ezra-jump.png", 4, 1, 1),
        "block": (grid_frame("characters/playable-v3/ezra-crouch.png", 1, 1, 0), 184),
        "victory": (tp_frame("characters/celebrations-v1/ezra.json", "characters/celebrations-v1/ezra.webp", 2), 214),
        "jab": grid_frame("characters/playable-v3/ezra-attack.png", 3, 1, 0),
        "heavy": grid_frame("characters/playable-v3/ezra-attack.png", 3, 1, 2),
        "kick": grid_frame("characters/playable-v3/ezra-attack.png", 3, 1, 1),
        "low_kick": (grid_frame("characters/ezra/dash.png", 4, 1, 1), 168),
        "air_kick": grid_frame("characters/playable-v3/ezra-jump.png", 4, 1, 2),
        "hitstun": (grid_frame("characters/ezra/dazed.png", 1, 1, 0), 200),
        "ko_air": (grid_frame("characters/equipment-v4/ezra-death-collapse.png", 6, 1, 2), 186),
        "ko_ground": (grid_frame("characters/equipment-v4/ezra-death-collapse.png", 6, 1, 5), 104),
        "hadouken_charge": (tp_frame("characters/signature-specials-v1/ezra.json", "characters/signature-specials-v1/ezra.png", 0), 206),
        "hadouken_release": (tp_frame("characters/signature-specials-v1/ezra.json", "characters/signature-specials-v1/ezra.png", 2), 206),
        "shoryuken_launch": grid_frame("characters/playable-v3/ezra-jump.png", 4, 1, 0),
        "shoryuken_apex": (tp_frame("characters/celebrations-v1/ezra.json", "characters/celebrations-v1/ezra.webp", 3), 220),
        "tatsu_1": (tp_frame("characters/mobility-v2/ezra.json", "characters/mobility-v2/ezra.webp", 0), 192),
        "tatsu_2": (tp_frame("characters/mobility-v2/ezra.json", "characters/mobility-v2/ezra.webp", 1), 178),
        "tatsu_3": (tp_frame("characters/mobility-v2/ezra.json", "characters/mobility-v2/ezra.webp", 2), 192),
        "tatsu_4": (tp_frame("characters/mobility-v2/ezra.json", "characters/mobility-v2/ezra.webp", 3), 188),
    }
    pack_fighter("ezra", frames, standing_height=212)


def build_elytron():
    # elytron-v1: 512px height, 5 frames = 2560x512 (idle, attack, crouch, crouch-attack, damage, death, jump, double-jump, dash, butt-bomb, celebrate, pulse-cast, charge); run/pulse-storm = 10 frames (5120x512); skid = 2 or 3? 1280/512 = 2.5 -> 512x512? No: 2560/4 = 640! Let's check: 2560/640 = 4 frames! 5120/640 = 8 frames! 1280/640 = 2 frames!
    frames = {
        "idle_1": grid_frame("characters/elytron-v1/idle.png", 4, 1, 0),
        "idle_2": grid_frame("characters/elytron-v1/idle.png", 4, 1, 2),
        "walk_1": grid_frame("characters/elytron-v1/run.png", 8, 1, 1),
        "walk_2": grid_frame("characters/elytron-v1/run.png", 8, 1, 5),
        "crouch": grid_frame("characters/elytron-v1/crouch.png", 4, 1, 1),
        "jump": grid_frame("characters/elytron-v1/jump.png", 4, 1, 1),
        "block": grid_frame("characters/elytron-v1/skid.png", 2, 1, 0),
        "victory": grid_frame("characters/elytron-v1/celebrate.png", 4, 1, 2),
        "jab": grid_frame("characters/elytron-v1/attack.png", 4, 1, 1),
        "heavy": grid_frame("characters/elytron-v1/attack.png", 4, 1, 2),
        "kick": grid_frame("characters/elytron-v1/dash.png", 4, 1, 1),
        "low_kick": grid_frame("characters/elytron-v1/crouch-attack.png", 4, 1, 2),
        "air_kick": grid_frame("characters/elytron-v1/butt-bomb.png", 4, 1, 1),
        "hitstun": grid_frame("characters/elytron-v1/damage.png", 4, 1, 1),
        "ko_air": grid_frame("characters/elytron-v1/death.png", 4, 1, 1),
        "ko_ground": grid_frame("characters/elytron-v1/death.png", 4, 1, 3),
        "hadouken_charge": grid_frame("characters/elytron-v1/pulse-cast.png", 4, 1, 0),
        "hadouken_release": grid_frame("characters/elytron-v1/pulse-cast.png", 4, 1, 2),
        "shoryuken_launch": grid_frame("characters/elytron-v1/double-jump.png", 4, 1, 0),
        "shoryuken_apex": grid_frame("characters/elytron-v1/double-jump.png", 4, 1, 2),
        "tatsu_1": grid_frame("characters/elytron-v1/pulse-storm.png", 8, 1, 1),
        "tatsu_2": grid_frame("characters/elytron-v1/pulse-storm.png", 8, 1, 3),
        "tatsu_3": grid_frame("characters/elytron-v1/pulse-storm.png", 8, 1, 5),
        "tatsu_4": grid_frame("characters/elytron-v1/pulse-storm.png", 8, 1, 7),
    }
    pack_fighter("elytron", frames, standing_height=208)


def build_teleportation_c():
    # Use consistent purple-outlined playable-v3 / equipment-v4 / signature-specials-v1 / mobility-v2 / celebrations-v1 art!
    frames = {
        "idle_1": grid_frame("characters/playable-v3/teleportation_c-idle.png", 1, 1, 0),
        "idle_2": grid_frame("characters/playable-v3/teleportation_c-arrival.png", 1, 1, 0),
        "walk_1": grid_frame("characters/playable-v3/teleportation_c-arrival.png", 1, 1, 0),
        "walk_2": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 2), 204),
        "crouch": grid_frame("characters/playable-v3/teleportation_c-crouch.png", 1, 1, 0),
        "jump": grid_frame("characters/playable-v3/teleportation_c-jump.png", 4, 1, 1),
        "block": grid_frame("characters/playable-v3/teleportation_c-land.png", 1, 1, 0),
        "victory": (tp_frame("characters/celebrations-v1/teleportation_c.json", "characters/celebrations-v1/teleportation_c.webp", 2), 212),
        "jab": (tp_frame("characters/signature-specials-v1/teleportation_c.json", "characters/signature-specials-v1/teleportation_c.png", 1), 208),
        "heavy": (tp_frame("characters/signature-specials-v1/teleportation_c.json", "characters/signature-specials-v1/teleportation_c.png", 2), 210),
        "kick": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 3), 206),
        "low_kick": (grid_frame("characters/playable-v3/teleportation_c-crouch.png", 1, 1, 0), 174),
        "air_kick": grid_frame("characters/playable-v3/teleportation_c-jump.png", 4, 1, 2),
        "hitstun": (grid_frame("characters/equipment-v4/teleportation_c-death-collapse.png", 6, 1, 0), 204),
        "ko_air": (grid_frame("characters/equipment-v4/teleportation_c-death-collapse.png", 6, 1, 2), 184),
        "ko_ground": (grid_frame("characters/equipment-v4/teleportation_c-death-collapse.png", 6, 1, 5), 102),
        "hadouken_charge": (tp_frame("characters/signature-specials-v1/teleportation_c.json", "characters/signature-specials-v1/teleportation_c.png", 0), 206),
        "hadouken_release": (tp_frame("characters/signature-specials-v1/teleportation_c.json", "characters/signature-specials-v1/teleportation_c.png", 2), 206),
        "shoryuken_launch": grid_frame("characters/playable-v3/teleportation_c-jump.png", 4, 1, 0),
        "shoryuken_apex": (tp_frame("characters/celebrations-v1/teleportation_c.json", "characters/celebrations-v1/teleportation_c.webp", 3), 218),
        "tatsu_1": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 0), 192),
        "tatsu_2": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 1), 178),
        "tatsu_3": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 2), 192),
        "tatsu_4": (tp_frame("characters/mobility-v2/teleportation_c.json", "characters/mobility-v2/teleportation_c.webp", 3), 188),
    }
    pack_fighter("teleportation_c", frames, standing_height=208)


def build_shadow_kid():
    # shadow-kid-v1: 512x384 cells; 4 cols x 1 row for idle/jump/crouch/hurt/death/victory; 4 cols x 2 rows for run/throw; mobility-atlas 4x4 (512x384)
    frames = {
        "idle_1": grid_frame("characters/shadow-kid-v1/idle.png", 4, 1, 0),
        "idle_2": grid_frame("characters/shadow-kid-v1/idle.png", 4, 1, 2),
        "walk_1": grid_frame("characters/shadow-kid-v1/run.png", 4, 2, 1),
        "walk_2": grid_frame("characters/shadow-kid-v1/run.png", 4, 2, 5),
        "crouch": grid_frame("characters/shadow-kid-v1/crouch.png", 4, 1, 2),
        "jump": grid_frame("characters/shadow-kid-v1/jump.png", 4, 1, 1),
        "block": grid_frame("characters/shadow-kid-v1/crouch.png", 4, 1, 0),
        "victory": grid_frame("characters/shadow-kid-v1/victory.png", 4, 1, 2),
        "jab": grid_frame("characters/shadow-kid-v1/throw.png", 4, 2, 1),
        "heavy": grid_frame("characters/shadow-kid-v1/throw.png", 4, 2, 4),
        "kick": grid_frame("characters/shadow-kid-v1/throw.png", 4, 2, 5),
        "low_kick": grid_frame("characters/shadow-kid-v1/crouch.png", 4, 1, 3),
        "air_kick": grid_frame("characters/shadow-kid-v1/jump.png", 4, 1, 2),
        "hitstun": grid_frame("characters/shadow-kid-v1/hurt.png", 4, 1, 1),
        "ko_air": grid_frame("characters/shadow-kid-v1/death.png", 4, 1, 1),
        "ko_ground": grid_frame("characters/shadow-kid-v1/death.png", 4, 1, 3),
        "hadouken_charge": grid_frame("characters/shadow-kid-v1/throw.png", 4, 2, 2),
        "hadouken_release": grid_frame("characters/shadow-kid-v1/throw.png", 4, 2, 6),
        "shoryuken_launch": grid_frame("characters/shadow-kid-v1/jump.png", 4, 1, 0),
        "shoryuken_apex": grid_frame("characters/shadow-kid-v1/victory.png", 4, 1, 3),
        "tatsu_1": grid_frame("characters/shadow-kid-v1/mobility-atlas.png", 4, 4, 0),
        "tatsu_2": grid_frame("characters/shadow-kid-v1/mobility-atlas.png", 4, 4, 1),
        "tatsu_3": grid_frame("characters/shadow-kid-v1/mobility-atlas.png", 4, 4, 2),
        "tatsu_4": grid_frame("characters/shadow-kid-v1/mobility-atlas.png", 4, 4, 3),
    }
    pack_fighter("shadow_kid", frames, standing_height=196)


def build_turkey_king():
    # turkey-king-v3: movement 4x3 (640), combat 4x4 (640), death 4x1 (640), victory 4x1 (640), storm 3x2 (768)
    frames = {
        "idle_1": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 0),
        "idle_2": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 1),
        "walk_1": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 3),
        "walk_2": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 6),
        "crouch": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 8),
        "jump": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 9),
        "block": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 11),
        "victory": grid_frame("characters/turkey-king-v3/victory.png", 4, 1, 2),
        "jab": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 1),
        "heavy": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 3),
        "kick": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 4),
        "low_kick": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 2),
        "air_kick": grid_frame("characters/turkey-king-v3/movement.png", 4, 3, 10),
        "hitstun": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 12),
        "ko_air": grid_frame("characters/turkey-king-v3/death.png", 4, 1, 1),
        "ko_ground": grid_frame("characters/turkey-king-v3/death.png", 4, 1, 3),
        "hadouken_charge": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 7),
        "hadouken_release": grid_frame("characters/turkey-king-v3/combat.png", 4, 4, 9),
        "shoryuken_launch": (grid_frame("characters/turkey-king-v3/storm.png", 3, 2, 1), 220),
        "shoryuken_apex": (grid_frame("characters/turkey-king-v3/storm.png", 3, 2, 4), 228),
        "tatsu_1": grid_frame("characters/turkey-king-v3/flight-walk.png", 6, 1, 0),
        "tatsu_2": grid_frame("characters/turkey-king-v3/flight-walk.png", 6, 1, 2),
        "tatsu_3": grid_frame("characters/turkey-king-v3/flight-walk.png", 6, 1, 4),
        "tatsu_4": grid_frame("characters/turkey-king-v3/flight-walk.png", 6, 1, 5),
    }
    pack_fighter("turkey_king", frames, standing_height=216)


def build_killer_klause():
    # seasonal/christmas-v1/killer-klause: 640x640 cells across movement(4x4), run-v2(4x2), combat(4x4), combo-v2(4x3), flip-v4(4x2), special(4x4)
    frames = {
        "idle_1": grid_frame("seasonal/christmas-v1/killer-klause/idle.png", 1, 1, 0),
        "idle_2": grid_frame("seasonal/christmas-v1/killer-klause/movement.png", 4, 4, 1),
        "walk_1": grid_frame("seasonal/christmas-v1/killer-klause/run-v2.png", 4, 2, 1),
        "walk_2": grid_frame("seasonal/christmas-v1/killer-klause/run-v2.png", 4, 2, 5),
        "crouch": grid_frame("seasonal/christmas-v1/killer-klause/movement.png", 4, 4, 8),
        "jump": grid_frame("seasonal/christmas-v1/killer-klause/movement.png", 4, 4, 9),
        "block": grid_frame("seasonal/christmas-v1/killer-klause/movement.png", 4, 4, 11),
        "victory": grid_frame("seasonal/christmas-v1/killer-klause/combat.png", 4, 4, 14),
        "jab": grid_frame("seasonal/christmas-v1/killer-klause/combo-v2.png", 4, 3, 1),
        "heavy": grid_frame("seasonal/christmas-v1/killer-klause/combo-v2.png", 4, 3, 6),
        "kick": grid_frame("seasonal/christmas-v1/killer-klause/combo-v2.png", 4, 3, 9),
        "low_kick": grid_frame("seasonal/christmas-v1/killer-klause/combat.png", 4, 4, 2),
        "air_kick": grid_frame("seasonal/christmas-v1/killer-klause/movement.png", 4, 4, 10),
        "hitstun": grid_frame("seasonal/christmas-v1/killer-klause/combat.png", 4, 4, 12),
        "ko_air": grid_frame("seasonal/christmas-v1/killer-klause/combat.png", 4, 4, 13),
        "ko_ground": grid_frame("seasonal/christmas-v1/killer-klause/special.png", 4, 4, 11),
        "hadouken_charge": grid_frame("seasonal/christmas-v1/killer-klause/special.png", 4, 4, 1),
        "hadouken_release": grid_frame("seasonal/christmas-v1/killer-klause/special.png", 4, 4, 5),
        "shoryuken_launch": grid_frame("seasonal/christmas-v1/killer-klause/combo-v2.png", 4, 3, 5),
        "shoryuken_apex": grid_frame("seasonal/christmas-v1/killer-klause/combo-v2.png", 4, 3, 10),
        "tatsu_1": grid_frame("seasonal/christmas-v1/killer-klause/flip-v4.png", 4, 2, 1),
        "tatsu_2": grid_frame("seasonal/christmas-v1/killer-klause/flip-v4.png", 4, 2, 3),
        "tatsu_3": grid_frame("seasonal/christmas-v1/killer-klause/flip-v4.png", 4, 2, 5),
        "tatsu_4": grid_frame("seasonal/christmas-v1/killer-klause/flip-v4.png", 4, 2, 7),
    }
    pack_fighter("killer_klause", frames, standing_height=218)


def build_void_regent():
    # Void Regent sheets face LEFT -> mirror every frame horizontally so he faces RIGHT!
    # walk_v3: 4x1 (768x512), attack_v3: 4x1 (768x512), deaths-v1/void_regent.json: 4 frames
    frames = {
        "idle_1": grid_frame("bosses/void_regent_walk_v3.png", 4, 1, 0, flip_x=True),
        "idle_2": grid_frame("bosses/void_regent_walk_v3.png", 4, 1, 1, flip_x=True),
        "walk_1": grid_frame("bosses/void_regent_walk_v3.png", 4, 1, 2, flip_x=True),
        "walk_2": grid_frame("bosses/void_regent_walk_v3.png", 4, 1, 3, flip_x=True),
        "crouch": (grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 0, flip_x=True), 192),
        "jump": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 1, flip_x=True),
        "block": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 3, flip_x=True),
        "victory": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 1, flip_x=True),
        "jab": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True),
        "heavy": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True, rotate=-6),
        "kick": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 0, flip_x=True, rotate=-8),
        "low_kick": (grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 0, flip_x=True), 186),
        "air_kick": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True, rotate=-14),
        "hitstun": (tp_frame("bosses/deaths-v1/void_regent.json", "bosses/deaths-v1/void_regent.png", 0, flip_x=True), 216),
        "ko_air": (tp_frame("bosses/deaths-v1/void_regent.json", "bosses/deaths-v1/void_regent.png", 1, flip_x=True), 178),
        "ko_ground": (tp_frame("bosses/deaths-v1/void_regent.json", "bosses/deaths-v1/void_regent.png", 3, flip_x=True), 116),
        "hadouken_charge": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 1, flip_x=True),
        "hadouken_release": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True),
        "shoryuken_launch": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 0, flip_x=True),
        "shoryuken_apex": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 1, flip_x=True, rotate=6),
        "tatsu_1": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True, rotate=-10),
        "tatsu_2": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 1, flip_x=True, rotate=-18),
        "tatsu_3": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 2, flip_x=True, rotate=10),
        "tatsu_4": grid_frame("bosses/void_regent_attack_v3.png", 4, 1, 3, flip_x=True),
    }
    pack_fighter("void_regent", frames, standing_height=226)


if __name__ == "__main__":
    build_ezra()
    build_elytron()
    build_teleportation_c()
    build_shadow_kid()
    build_turkey_king()
    build_killer_klause()
    build_void_regent()
    print("All 7 fighter atlases packed successfully!")
