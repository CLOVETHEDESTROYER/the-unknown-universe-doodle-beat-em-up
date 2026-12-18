from collections import deque
from pathlib import Path
from PIL import Image

BRAIN = Path(r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff")
PUB = Path(r"C:\Users\analo\Documents\Playground\the-unknown-universe-doodle-beat-em-up\public")
OUT = PUB / "metal-slug-v1"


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
            if is_bg(r, g, b) and not visited[y * w + x]:
                visited[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b) and not visited[y * w + x]:
                visited[y * w + x] = 1
                q.append((x, y))
    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny * w + nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg(r, g, b):
                    visited[ny * w + nx] = 1
                    q.append((nx, ny))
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


def pack_generated(src: Path, dst: Path):
    im = flood_remove_white(Image.open(src))
    bb = im.getbbox()
    cropped = im.crop(bb)
    cw, ch = cropped.size
    # Match doodle-slug-piloted.webp (~200x210)
    scale = 210 / max(cw, ch)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    resized.save(dst, "WEBP", quality=94, method=6)
    print(f"Packed generated {dst.name}: {resized.size}")
    return im


# 1. Pack the 4 AI-generated mech pilots
barrett_full = pack_generated(BRAIN / "slug_pilot_barrett_1797569307731.jpg", OUT / "doodle-slug-piloted-barrett.webp")
nico_full = pack_generated(BRAIN / "slug_pilot_nico_1797569318588.jpg", OUT / "doodle-slug-piloted-nico.webp")
tele_full = pack_generated(BRAIN / "slug_pilot_teleportation_c_1797569309952.jpg", OUT / "doodle-slug-piloted-teleportation_c.webp")
elytron_full = pack_generated(BRAIN / "slug_pilot_elytron_1797569310713.jpg", OUT / "doodle-slug-piloted-elytron.webp")

# 2. Build a crisp 1024x1024 open-hatch tank base from tele_full (unobstructed cyan hatch rim & clean open hatch lid!)
w, h = tele_full.size
tank_back = tele_full.copy()
tpx = tank_back.load()
# In tele_full, Teleportation C sits cleanly ABOVE the cyan rim (y ~ 346) and to the right of the open hatch lid (x ~ 370).
# Erase Teleportation C (jet-black + purple outline) while keeping the cyan hatch lid & turret completely untouched!
for y in range(0, 368):
    for x in range(340, w):
        r, g, b, a = tpx[x, y]
        if a == 0:
            continue
        # Keep cyan/teal hatch rim & turret body (blue & green noticeably higher than red)
        is_cyan = b > r + 28 and g > r + 18
        if is_cyan:
            continue
        # Keep gold turret front on far right (x > 610, y > 335)
        if x > 600 and y > 335 and r > 150 and g > 110:
            continue
        # Keep open hatch lid black outer rim on left (x < 395)
        if x < 392 and y < 340 and r < 40 and g < 40 and b < 40:
            continue
        # Erase Teleportation C (dark body, purple glow, white eyes/C)
        if y < 354:
            tpx[x, y] = (0, 0, 0, 0)

# Extract clean front cyan hatch collar & tank hull (everything below the curved front lip of the hatch)
tank_front = Image.new("RGBA", (w, h), (0, 0, 0, 0))
fpx = tank_front.load()
spx = tele_full.load()
for y in range(342, h):
    for x in range(0, w):
        r, g, b, a = spx[x, y]
        if a == 0:
            continue
        # Above y=378 inside the hatch opening (x 360..625), only keep the cyan rim & its black border
        if y < 378 and 355 <= x <= 628:
            # Hatch front lip curves lowest at center (x~495, y~362)
            lip_y = 356 + int(8 * (1 - ((x - 495) / 140.0) ** 2))
            if y < lip_y:
                continue
        fpx[x, y] = (r, g, b, a)

def composite_pilot(hero_id: str, src_path: Path, frame_box=None, crop_frac=0.66, target_h=380, dx=0, dy=0):
    im = Image.open(src_path).convert("RGBA")
    if frame_box:
        im = im.crop(frame_box)
    bb = im.getbbox()
    im = im.crop(bb)
    cw, ch = im.size
    # Take generous upper body (66%) so waist extends cleanly BEHIND the front cyan hatch collar (zero hard cut line!)
    upper = im.crop((0, 0, cw, round(ch * crop_frac)))
    uw, uh = upper.size
    scale = target_h / uh
    nw, nh = max(1, round(uw * scale)), max(1, round(uh * scale))
    pilot = upper.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = tank_back.copy()
    # Seat pilot inside hatch (center x ~ 495, waist extends down to y ~ 410 behind front cyan collar!)
    px = 495 - nw // 2 + dx
    py = 415 - nh + dy
    # Clip any pilot pixels that poke outside the tank hull width below the rim
    p_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    p_layer.paste(pilot, (px, py), pilot)
    plx = p_layer.load()
    for yy in range(362, h):
        for xx in range(0, w):
            if yy >= 362 and (xx < 350 or xx > 630 or yy > 430):
                plx[xx, yy] = (0, 0, 0, 0)
    canvas.alpha_composite(p_layer, (0, 0))
    canvas.alpha_composite(tank_front, (0, 0))

    bb2 = canvas.getbbox()
    cropped = canvas.crop(bb2)
    fw, fh = cropped.size
    sc = 210 / max(fw, fh)
    final = cropped.resize((max(1, round(fw * sc)), max(1, round(fh * sc))), Image.Resampling.LANCZOS)
    dst = OUT / f"doodle-slug-piloted-{hero_id}.webp"
    final.save(dst, "WEBP", quality=94, method=6)
    print(f"Composited {dst.name}: {final.size}")


composite_pilot("ezra", PUB / "characters/playable-v3/ezra-idle.png", crop_frac=0.62, target_h=375, dx=0, dy=0)
composite_pilot("zgod", PUB / "characters/z-god-v1/hands-idle.png", crop_frac=0.70, target_h=345, dx=-4, dy=4)
composite_pilot("shadow_kid", PUB / "characters/shadow-kid-v1/idle.png", frame_box=(0, 0, 512, 384), crop_frac=0.64, target_h=365, dx=4, dy=0)
composite_pilot("turkey_king", PUB / "characters/turkey-king-v3/idle.png", crop_frac=0.64, target_h=375, dx=6, dy=-2)
composite_pilot("killer_klause", PUB / "seasonal/christmas-v1/killer-klause/idle.png", crop_frac=0.62, target_h=385, dx=14, dy=0)
