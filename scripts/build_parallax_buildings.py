"""Slices generated hand-drawn biome building art and builds 6-frame animated WebP
spritesheets (+ looping GIF previews) for LivingParallaxBackdrop across Levels 1, 2, 3, 4, and 6."""
import math
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = r"C:\Users\analo\Documents\Playground\the-unknown-universe-street-fighter"
BRAIN = r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff"
OUT_DIR = os.path.join(ROOT, "public", "parallax-buildings")
SCRATCH = os.path.join(BRAIN, "scratch")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SCRATCH, exist_ok=True)

FRAME_W, FRAME_H = 384, 384
NUM_FRAMES = 6


def is_magenta(r, g, b):
    rb_min = min(r, b)
    rb_diff = abs(r - b)
    if rb_min - g >= 55 and rb_diff <= 95 and rb_min >= 125:
        return True
    if r >= 185 and b >= 185 and g <= 135 and rb_diff <= 75:
        return True
    return False


def is_pure_chroma_magenta(r, g, b):
    """Strict pure neon magenta (#FF00FF) safe for enclosed architectural gaps (fences/arches)
    without ever touching pastel lavender/pink windows inside a building."""
    return r >= 220 and b >= 220 and g <= 65 and abs(r - b) <= 35


def remove_magenta_bg(cell_img, clear_enclosed=True):
    """Flood-fills magenta background cleanly from borders + enclosed sky gaps (skipped for lavender-window cottages)."""
    rgba = cell_img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    alpha = [[255] * w for _ in range(h)]
    visited = [[False] * w for _ in range(h)]
    q = deque()

    # Pass 1: Flood-fill exterior sky from all 4 image borders using full magenta detector
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a < 10 or is_magenta(r, g, b):
                alpha[y][x] = 0
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if a < 10 or is_magenta(r, g, b):
                    alpha[y][x] = 0
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if a < 10 or is_magenta(r, g, b) or (min(r, b) - g >= 34 and abs(r - b) <= 95 and min(r, b) >= 110):
                    alpha[ny][nx] = 0
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Pass 2: Clear enclosed magenta gaps inside wrought-iron fences / belfry arches / pipes
    if clear_enclosed:
        for y in range(h):
            for x in range(w):
                if alpha[y][x] == 255:
                    r, g, b, _ = px[x, y]
                    if is_magenta(r, g, b) or (min(r, b) - g >= 40 and abs(r - b) <= 85 and min(r, b) >= 115):
                        alpha[y][x] = 0
    else:
        for y in range(h):
            for x in range(w):
                if alpha[y][x] == 255:
                    r, g, b, _ = px[x, y]
                    if is_pure_chroma_magenta(r, g, b):
                        alpha[y][x] = 0

    for y in range(h):
        for x in range(w):
            if alpha[y][x] == 0:
                px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, _ = px[x, y]
                touches_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and alpha[ny][nx] == 0:
                        touches_bg = True
                        break
                if touches_bg and min(r, b) - g >= 22 and abs(r - b) <= 90:
                    avg = int((r * 0.25 + g * 0.5 + b * 0.25) * 0.42)
                    px[x, y] = (avg, avg, avg, 220)

    bbox = rgba.getbbox()
    return rgba.crop(bbox) if bbox else Image.new("RGBA", (64, 64), (0, 0, 0, 0))


def place_bottom_center(img, max_w=340, max_h=308, bottom_pad=4):
    """Fits a building sprite neatly onto a 384x384 bottom-aligned frame with top headroom for smoke/spires."""
    w, h = img.size
    sc = min(max_w / max(1, w), max_h / max(1, h))
    nw, nh = max(1, int(round(w * sc))), max(1, int(round(h * sc)))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
    ox = (FRAME_W - nw) // 2
    oy = FRAME_H - bottom_pad - nh
    canvas.alpha_composite(resized, (ox, oy))
    return canvas, (ox, oy, nw, nh)


def recolor_for_sunlit_l1(img, mode="cottage"):
    """Transforms a dark biome building cleanly into a bright, warm Level 1 storybook neighborhood building
    while preserving 100% of the original hand-drawn ink outlines & colored-pencil shading."""
    arr = np.array(img).astype(np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    mask = a > 20

    if mode == "cottage":
        # Mossy green roof -> cozy warm slate-coral shingle roof; lavender windows -> bright golden sunlit windows!
        is_lavender = mask & (r > 135) & (b > 135) & (r - g > 15) & (b - g > 10)
        is_green_moss = mask & (g > r + 10) & (g > b + 6)
        # Warm golden sunlit windows
        arr[is_lavender, 0] = np.clip(r[is_lavender] * 1.18 + 30, 0, 255)
        arr[is_lavender, 1] = np.clip(g[is_lavender] * 1.32 + 48, 0, 255)
        arr[is_lavender, 2] = np.clip(b[is_lavender] * 0.45, 0, 255)
        # Warm slate-blue & terracotta roof shingles (keeps organic texture!)
        arr[is_green_moss, 0] = np.clip(g[is_green_moss] * 0.88 + 22, 0, 255)
        arr[is_green_moss, 1] = np.clip(g[is_green_moss] * 0.68 + 14, 0, 255)
        arr[is_green_moss, 2] = np.clip(b[is_green_moss] * 1.15 + 32, 0, 255)
        # Brighten stone walls slightly toward warm cream-tan
        stone = mask & (~is_lavender) & (~is_green_moss) & ((r + g + b) > 120)
        arr[stone, 0] = np.clip(r[stone] * 1.16 + 14, 0, 255)
        arr[stone, 1] = np.clip(g[stone] * 1.10 + 10, 0, 255)
        arr[stone, 2] = np.clip(b[stone] * 0.98 + 6, 0, 255)
    elif mode == "schoolhouse":
        # Haunted teal-stone chapel -> sunlit warm coral-terracotta brick schoolhouse with warm golden windows!
        is_cyan_win = mask & (b > 135) & (g > 135) & (b > r + 25)
        # Cyan windows -> warm sunlit amber/gold windows
        arr[is_cyan_win, 0] = np.clip(b[is_cyan_win] * 1.10 + 25, 0, 255)
        arr[is_cyan_win, 1] = np.clip(g[is_cyan_win] * 0.96 + 20, 0, 255)
        arr[is_cyan_win, 2] = np.clip(r[is_cyan_win] * 0.65 + 25, 0, 255)
        # Cool grey-blue stone -> warm sunlit dusty-rose brick & cream stone
        stone = mask & (~is_cyan_win) & ((r + g + b) > 105)
        arr[stone, 0] = np.clip(r[stone] * 1.38 + 26, 0, 255)
        arr[stone, 1] = np.clip(g[stone] * 1.04 + 10, 0, 255)
        arr[stone, 2] = np.clip(b[stone] * 0.92 + 4, 0, 255)
    elif mode == "workshop":
        # Dark foundry -> warm sunlit daytime brick rooftop workshop!
        bright = mask & ((r + g + b) > 95)
        arr[bright, 0] = np.clip(r[bright] * 1.24 + 20, 0, 255)
        arr[bright, 1] = np.clip(g[bright] * 1.22 + 22, 0, 255)
        arr[bright, 2] = np.clip(b[bright] * 1.26 + 26, 0, 255)

    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    return ImageEnhance.Contrast(out).enhance(1.06)


def draw_comic_smoke_puff(draw, cx, cy, rad, fill_rgb, outline_rgb, alpha=220):
    """Draws a crisp hand-inked multi-lobe comic smoke cloud."""
    lobes = [
        (cx - rad * 0.42, cy + rad * 0.14, rad * 0.64),
        (cx + rad * 0.42, cy + rad * 0.12, rad * 0.60),
        (cx, cy - rad * 0.22, rad * 0.72),
    ]
    # Dark ink outer silhouette
    for lx, ly, lr in lobes:
        draw.ellipse([lx - lr - 2.5, ly - lr - 2.5, lx + lr + 2.5, ly + lr + 2.5], fill=(*outline_rgb, alpha))
    # Inner cloud fill
    for lx, ly, lr in lobes:
        draw.ellipse([lx - lr, ly - lr, lx + lr, ly + lr], fill=(*fill_rgb, alpha))
    # Subtle highlight crescent
    hi = tuple(min(255, c + 28) for c in fill_rgb)
    draw.ellipse([cx - rad * 0.38, cy - rad * 0.62, cx + rad * 0.28, cy - rad * 0.08], fill=(*hi, int(alpha * 0.85)))


def draw_glow_pulse(base_img, mask_fn, tint_rgb, strength):
    """Applies a soft glowing halo / flicker pulse cleanly to window or rift pixels."""
    arr = np.array(base_img).astype(np.float32)
    mask = mask_fn(arr)
    if not np.any(mask):
        return base_img
    glow_layer = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
    g_arr = np.zeros_like(arr)
    g_arr[mask, 0] = tint_rgb[0]
    g_arr[mask, 1] = tint_rgb[1]
    g_arr[mask, 2] = tint_rgb[2]
    g_arr[mask, 3] = min(255, int(210 * strength))
    glow_img = Image.fromarray(g_arr.astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(radius=6))
    # Brighten core pixels directly too
    arr[mask, 0] = np.clip(arr[mask, 0] + tint_rgb[0] * 0.26 * strength, 0, 255)
    arr[mask, 1] = np.clip(arr[mask, 1] + tint_rgb[1] * 0.26 * strength, 0, 255)
    arr[mask, 2] = np.clip(arr[mask, 2] + tint_rgb[2] * 0.26 * strength, 0, 255)
    res = Image.fromarray(arr.astype(np.uint8), "RGBA")
    res.alpha_composite(glow_img)
    return res


def draw_waving_pennant(base_img, pennant_img, px, py, phase, scale=0.34):
    """Pastes a hand-drawn pennant with smooth wave flutter distortion for frame animation."""
    pw, ph = int(pennant_img.size[0] * scale), int(pennant_img.size[1] * scale)
    pen = pennant_img.resize((pw, ph), Image.Resampling.LANCZOS)
    p_arr = np.array(pen)
    warped = np.zeros_like(p_arr)
    # Keep flagpole columns (x < 22% width) rock-steady; wave the cloth tail smoothly!
    pole_x = int(pw * 0.24)
    for x in range(pw):
        if x <= pole_x:
            dy = 0
        else:
            frac = (x - pole_x) / max(1, pw - pole_x)
            dy = int(round(math.sin(phase * math.tau - frac * 2.6) * 4.2 * frac))
        for y in range(ph):
            ny = y + dy
            if 0 <= ny < ph:
                warped[ny, x] = p_arr[y, x]
    base_img.alpha_composite(Image.fromarray(warped, "RGBA"), (px, py))


def draw_spinning_turbine(draw, cx, cy, radius, angle_rad):
    """Draws a crisp hand-inked rooftop wind-turbine/pinwheel vane rotating smoothly."""
    ink = (29, 22, 43, 255)
    # Mast stand
    draw.rectangle([cx - 4, cy, cx + 4, cy + radius + 12], fill=(92, 85, 115, 255), outline=ink, width=2)
    # 4 hand-drawn blades
    for k in range(4):
        a = angle_rad + k * (math.pi / 2)
        a_l = a - 0.24
        a_r = a + 0.24
        tip_x = cx + math.cos(a) * radius
        tip_y = cy + math.sin(a) * radius
        mid_lx = cx + math.cos(a_l) * (radius * 0.68)
        mid_ly = cy + math.sin(a_l) * (radius * 0.68)
        mid_rx = cx + math.cos(a_r) * (radius * 0.68)
        mid_ry = cy + math.sin(a_r) * (radius * 0.68)
        blade_col = (242, 198, 92, 255) if k % 2 == 0 else (217, 107, 82, 255)
        draw.polygon([(cx, cy), (mid_lx, mid_ly), (tip_x, tip_y), (mid_rx, mid_ry)], fill=blade_col, outline=ink)
    # Center hub cap
    draw.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(235, 230, 245, 255), outline=ink, width=2)


def save_anim_sheet_and_gif(name, frames, fps=5):
    """Saves both a horizontal WebP spritesheet (for Phaser) and a looping transparent GIF."""
    sheet = Image.new("RGBA", (FRAME_W * len(frames), FRAME_H), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        sheet.alpha_composite(fr, (i * FRAME_W, 0))
    webp_path = os.path.join(OUT_DIR, f"{name}.webp")
    gif_path = os.path.join(OUT_DIR, f"{name}.gif")
    sheet.save(webp_path, "WEBP", quality=90, method=6)
    # Save looping GIF preview cleanly (disposal=2 clears previous frame for crisp transparency)
    gif_frames = [f.convert("RGBA") for f in frames]
    gif_frames[0].save(
        gif_path,
        save_all=True,
        append_images=gif_frames[1:],
        duration=int(round(1000 / fps)),
        loop=0,
        disposal=2,
    )
    print(f"[ParallaxPack] {name}: {webp_path} ({os.path.getsize(webp_path)//1024} KB), GIF ({os.path.getsize(gif_path)//1024} KB)")


def main():
    biome_sheet = Image.open(os.path.join(BRAIN, "biome_buildings_sprite_sheet_1796270132905.jpg")).convert("RGBA")
    bw, bh = biome_sheet.size
    hw, hh = bw // 2, bh // 2

    raw_mausoleum = remove_magenta_bg(biome_sheet.crop((0, 0, hw, hh)), clear_enclosed=True)
    raw_foundry = remove_magenta_bg(biome_sheet.crop((hw, 0, bw, hh)), clear_enclosed=True)
    raw_cottage = remove_magenta_bg(biome_sheet.crop((0, hh, hw, bh)), clear_enclosed=False)
    raw_citadel = remove_magenta_bg(biome_sheet.crop((hw, hh, bw, bh)), clear_enclosed=True)

    bunker_img = Image.open(os.path.join(ROOT, "public", "metal-slug-v1", "bunker-facade.webp")).convert("RGBA")
    pennant_img = Image.open(os.path.join(ROOT, "public", "metal-slug-v1", "pennant.webp")).convert("RGBA")
    lantern_img = Image.open(os.path.join(ROOT, "public", "metal-slug-v1", "lantern.webp")).convert("RGBA")

    contact_previews = []

    # -------------------------------------------------------------------------
    # 1. LEVEL 1 — ANIMATED SUNLIT CHIMNEY COTTAGE (smoke + waving pennant + twinkling windows)
    # -------------------------------------------------------------------------
    l1_cottage_raw = recolor_for_sunlit_l1(raw_cottage, "cottage")
    l1_cottage_base, (cx0, cy0, cw0, ch0) = place_bottom_center(l1_cottage_raw, 332, 286)
    l1_cottage_frames = []
    chimney_x = cx0 + int(cw0 * 0.855)
    chimney_y = cy0 + int(ch0 * 0.04)
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l1_cottage_base.copy()
        # Soft window glow flicker
        strength = 0.25 + 0.55 * (0.5 + 0.5 * math.sin(phase * math.tau))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 0] > 205) & (a[:, :, 1] > 155) & (a[:, :, 2] < 115),
            (255, 224, 110),
            strength,
        )
        # Rising comic smoke puffs out of chimney
        smoke_layer = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(smoke_layer)
        for p_idx in range(3):
            t = (phase + p_idx / 3.0) % 1.0
            sx = chimney_x + t * 34 + math.sin(t * 5.0) * 6
            sy = chimney_y - 6 - t * 68
            rad = 9 + t * 14
            alpha = int(max(30, (1.0 - t * 0.82) * 235))
            draw_comic_smoke_puff(sd, sx, sy, rad, (242, 238, 248), (42, 32, 58), alpha)
        fr.alpha_composite(smoke_layer)
        # Waving rooftop pennant on left gable peak!
        draw_waving_pennant(fr, pennant_img, cx0 + int(cw0 * 0.19), cy0 - 34, phase, scale=0.30)
        l1_cottage_frames.append(fr)
    save_anim_sheet_and_gif("l1-cottage-anim", l1_cottage_frames, fps=5)
    contact_previews.append(("L1 Chimney House (Anim)", l1_cottage_frames[1]))

    # -------------------------------------------------------------------------
    # 2. LEVEL 1 — ANIMATED BRICK TOWNHOUSE WITH SWAYING LANTERNS & PENNANT
    # -------------------------------------------------------------------------
    # Build a crisp sunlit 2-story rooftop townhouse from hand-drawn bunker-facade + pitched shingle roof
    town_raw = ImageEnhance.Brightness(bunker_img).enhance(1.22)
    town_raw = ImageEnhance.Color(town_raw).enhance(1.18)
    tw_base = Image.new("RGBA", (360, 340), (0, 0, 0, 0))
    td = ImageDraw.Draw(tw_base)
    # Hand-inked pitched slate roof + brick chimney on top of bunker-facade
    roof_pts = [(10, 74), (56, 20), (304, 20), (350, 74)]
    td.polygon(roof_pts, fill=(94, 86, 128, 255), outline=(28, 20, 42, 255))
    td.line([(12, 74), (56, 20), (304, 20), (348, 74), (12, 74)], fill=(28, 20, 42, 255), width=5)
    for ry in (36, 52, 66):
        td.line([(36, ry), (324, ry)], fill=(64, 56, 94, 180), width=2)
    # Brick chimney on right roof
    td.rectangle([262, 2, 294, 34], fill=(148, 86, 82, 255), outline=(28, 20, 42, 255), width=4)
    td.rectangle([257, 0, 299, 10], fill=(182, 166, 178, 255), outline=(28, 20, 42, 255), width=3)
    tw_base.alpha_composite(town_raw.resize((330, 272), Image.Resampling.LANCZOS), (15, 68))
    l1_town_base, (tx0, ty0, tw0, th0) = place_bottom_center(tw_base, 318, 286)
    l1_town_frames = []
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l1_town_base.copy()
        strength = 0.25 + 0.55 * (0.5 + 0.5 * math.cos(phase * math.tau))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 0] > 210) & (a[:, :, 1] > 165) & (a[:, :, 2] < 130),
            (255, 215, 95),
            strength,
        )
        # Swaying hand-drawn glowing lanterns hanging under the eaves!
        sway = math.sin(phase * math.tau) * 11.0
        lan_small = lantern_img.resize((34, 42), Image.Resampling.LANCZOS)
        lan_rot = lan_small.rotate(sway, resample=Image.Resampling.BICUBIC, expand=True)
        fr.alpha_composite(lan_rot, (tx0 + 18, ty0 + int(th0 * 0.24)))
        fr.alpha_composite(lan_rot, (tx0 + tw0 - 54, ty0 + int(th0 * 0.24)))
        # Waving rooftop pennant!
        draw_waving_pennant(fr, pennant_img, tx0 + int(tw0 * 0.26), ty0 - 38, phase + 0.3, scale=0.30)
        l1_town_frames.append(fr)
    save_anim_sheet_and_gif("l1-townhouse-anim", l1_town_frames, fps=5)
    contact_previews.append(("L1 Lantern Townhouse (Anim)", l1_town_frames[2]))

    # -------------------------------------------------------------------------
    # 3. LEVEL 1 — ANIMATED ROOFTOP WORKSHOP WITH SPINNING WIND TURBINE + STEAM
    # -------------------------------------------------------------------------
    l1_work_raw = recolor_for_sunlit_l1(raw_foundry, "workshop")
    l1_work_base, (wx0, wy0, ww0, wh0) = place_bottom_center(l1_work_raw, 336, 272)
    l1_work_frames = []
    stack1_x, stack1_y = wx0 + int(ww0 * 0.165), wy0 + 4
    stack2_x, stack2_y = wx0 + int(ww0 * 0.275), wy0 + 16
    vane_x, vane_y = wx0 + int(ww0 * 0.68), wy0 + int(wh0 * 0.08)
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l1_work_base.copy()
        # Rotating rooftop wind turbine (smooth 90 deg per cycle -> seamless 4-blade 360 loop!)
        over = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(over)
        draw_spinning_turbine(od, vane_x, vane_y, 26, phase * (math.pi / 2))
        # Soft sunlit steam puffs from twin stacks
        for st_x, st_y, off in [(stack1_x, stack1_y, 0.0), (stack2_x, stack2_y, 0.5)]:
            for p_idx in range(2):
                t = (phase + off + p_idx * 0.5) % 1.0
                sx = st_x + t * 28
                sy = st_y - 4 - t * 56
                draw_comic_smoke_puff(od, sx, sy, 8 + t * 11, (245, 242, 250), (46, 36, 62), int((1 - t * 0.78) * 220))
        fr.alpha_composite(over)
        l1_work_frames.append(fr)
    save_anim_sheet_and_gif("l1-workshop-anim", l1_work_frames, fps=6)
    contact_previews.append(("L1 Turbine Workshop (Anim)", l1_work_frames[1]))

    # -------------------------------------------------------------------------
    # 4. LEVEL 1 — STATIC HAND-DRAWN SUNLIT BELL-TOWER SCHOOLHOUSE
    # -------------------------------------------------------------------------
    l1_school_raw = recolor_for_sunlit_l1(raw_mausoleum, "schoolhouse")
    l1_school_frame, _ = place_bottom_center(l1_school_raw, 336, 316)
    l1_school_frame.save(os.path.join(OUT_DIR, "l1-schoolhouse.webp"), "WEBP", quality=92, method=6)
    contact_previews.append(("L1 Bell Schoolhouse", l1_school_frame))

    # -------------------------------------------------------------------------
    # 5. LEVEL 2 — ANIMATED MOONLIT MAUSOLEUM (pulsing cyan stained glass + fluttering bats!)
    # -------------------------------------------------------------------------
    l2_base, (mx0, my0, mw0, mh0) = place_bottom_center(raw_mausoleum, 344, 318)
    l2_frames = []
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l2_base.copy()
        strength = 0.25 + 0.75 * (0.5 + 0.5 * math.sin(phase * math.tau))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 2] > 165) & (a[:, :, 1] > 160) & (a[:, :, 0] < 165),
            (95, 240, 255),
            strength,
        )
        # Tiny silhouetted gothic bats circling the steeple!
        ov = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for bi, (rad_x, rad_y, off) in enumerate([(72, 22, 0.0), (54, 18, 0.48)]):
            ang = (phase + off) * math.tau
            bx = mx0 + mw0 * 0.5 + math.cos(ang) * rad_x
            by = my0 + 42 + math.sin(ang) * rad_y
            wing = 6 if (fi + bi) % 2 == 0 else -4
            od.polygon([(bx - 10, by - wing), (bx - 3, by - 2), (bx, by + 2), (bx + 3, by - 2), (bx + 10, by - wing), (bx, by + 5)], fill=(20, 26, 38, 235))
        fr.alpha_composite(ov)
        l2_frames.append(fr)
    save_anim_sheet_and_gif("l2-mausoleum-anim", l2_frames, fps=5)
    contact_previews.append(("L2 Moonlit Mausoleum (Anim)", l2_frames[2]))

    # -------------------------------------------------------------------------
    # 6. LEVEL 3 — ANIMATED CINDER RAMPART FOUNDRY (smokestacks + glowing molten grates + embers!)
    # -------------------------------------------------------------------------
    l3_base, (fx0, fy0, fw0, fh0) = place_bottom_center(raw_foundry, 344, 294)
    l3_frames = []
    fs1_x, fs1_y = fx0 + int(fw0 * 0.165), fy0 + 4
    fs2_x, fs2_y = fx0 + int(fw0 * 0.275), fy0 + 18
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l3_base.copy()
        strength = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(phase * math.tau * 2))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 0] > 205) & (a[:, :, 1] > 95) & (a[:, :, 2] < 85),
            (255, 145, 35),
            strength,
        )
        ov = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for st_x, st_y, off in [(fs1_x, fs1_y, 0.0), (fs2_x, fs2_y, 0.35)]:
            for p_idx in range(3):
                t = (phase + off + p_idx / 3.0) % 1.0
                sx = st_x + t * 44 + math.sin(t * 6) * 5
                sy = st_y - 6 - t * 72
                draw_comic_smoke_puff(od, sx, sy, 9 + t * 15, (86, 62, 68), (28, 14, 18), int((1 - t * 0.72) * 235))
                # Rising bright orange furnace embers!
                ex = st_x + t * 52 + (p_idx - 1) * 14
                ey = st_y - 12 - t * 84
                od.ellipse([ex - 3, ey - 3, ex + 3, ey + 3], fill=(255, 195, 65, int((1 - t) * 255)))
        fr.alpha_composite(ov)
        l3_frames.append(fr)
    save_anim_sheet_and_gif("l3-foundry-anim", l3_frames, fps=6)
    contact_previews.append(("L3 Cinder Foundry (Anim)", l3_frames[2]))

    # -------------------------------------------------------------------------
    # 7. LEVEL 4 — ANIMATED WITCHWOOD COTTAGE (lavender chimney wisps + fairy fireflies!)
    # -------------------------------------------------------------------------
    l4_base, (wx4, wy4, ww4, wh4) = place_bottom_center(raw_cottage, 344, 298)
    l4_frames = []
    wc_x, wc_y = wx4 + int(ww4 * 0.855), wy4 + int(wh4 * 0.04)
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l4_base.copy()
        strength = 0.25 + 0.70 * (0.5 + 0.5 * math.sin(phase * math.tau))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 0] > 165) & (a[:, :, 2] > 165) & (a[:, :, 0] - a[:, :, 1] > 15),
            (235, 165, 255),
            strength,
        )
        ov = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for p_idx in range(3):
            t = (phase + p_idx / 3.0) % 1.0
            sx = wc_x + math.sin(t * math.tau + p_idx) * 14 + t * 18
            sy = wc_y - 6 - t * 66
            draw_comic_smoke_puff(od, sx, sy, 8 + t * 12, (226, 188, 250), (54, 34, 72), int((1 - t * 0.75) * 225))
        # Floating fairy fireflies over the mossy roof!
        for ff in range(5):
            ang = (phase + ff * 0.2) * math.tau
            fx = wx4 + 45 + ff * 62 + math.cos(ang) * 14
            fy = wy4 + 34 + (ff % 3) * 32 + math.sin(ang * 2) * 10
            od.ellipse([fx - 6, fy - 6, fx + 6, fy + 6], fill=(224, 175, 255, 110))
            od.ellipse([fx - 3, fy - 3, fx + 3, fy + 3], fill=(255, 245, 210, 245))
        fr.alpha_composite(ov)
        l4_frames.append(fr)
    save_anim_sheet_and_gif("l4-cottage-anim", l4_frames, fps=5)
    contact_previews.append(("L4 Witchwood Cottage (Anim)", l4_frames[1]))

    # -------------------------------------------------------------------------
    # 8. LEVEL 6 — ANIMATED DREAD CITADEL KEEP (surging void rifts + orbiting runes!)
    # -------------------------------------------------------------------------
    l6_base, (dx6, dy6, dw6, dh6) = place_bottom_center(raw_citadel, 346, 308)
    l6_frames = []
    for fi in range(NUM_FRAMES):
        phase = fi / NUM_FRAMES
        fr = l6_base.copy()
        strength = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(phase * math.tau))
        fr = draw_glow_pulse(
            fr,
            lambda a: (a[:, :, 3] > 180) & (a[:, :, 2] > 195) & ((a[:, :, 1] > 140) | (a[:, :, 0] > 155)),
            (175, 115, 255),
            strength,
        )
        ov = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        # Orbiting floating amethyst void orbs above the jagged citadel spires!
        for oi in range(4):
            ang = (phase + oi * 0.25) * math.tau
            ox = dx6 + dw6 * 0.5 + math.cos(ang) * 95
            oy = dy6 + 24 + math.sin(ang) * 20
            od.ellipse([ox - 8, oy - 8, ox + 8, oy + 8], fill=(168, 85, 247, 130))
            od.ellipse([ox - 4, oy - 4, ox + 4, oy + 4], fill=(103, 232, 249, 250))
        fr.alpha_composite(ov)
        l6_frames.append(fr)
    save_anim_sheet_and_gif("l6-citadel-anim", l6_frames, fps=6)
    contact_previews.append(("L6 Dread Citadel (Anim)", l6_frames[2]))

    # Build a 4x2 visual QA contact sheet!
    cols, rows = 4, 2
    cw, ch = 300, 320
    qa = Image.new("RGBA", (cols * cw, rows * ch), (28, 22, 44, 255))
    qd = ImageDraw.Draw(qa)
    for idx, (label, im) in enumerate(contact_previews):
        c, r = idx % cols, idx // cols
        x0, y0 = c * cw, r * ch
        thumb = im.resize((276, 276), Image.Resampling.LANCZOS)
        qa.alpha_composite(thumb, (x0 + 12, y0 + 34))
        qd.text((x0 + 14, y0 + 10), label, fill=(255, 226, 120, 255))
    qa_path = os.path.join(SCRATCH, "parallax_buildings_qa.png")
    qa.save(qa_path)
    print(f"[ParallaxPack] QA contact sheet saved: {qa_path}")


if __name__ == "__main__":
    main()
