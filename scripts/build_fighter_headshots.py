"""Builds crisp 256x256 Street Fighter close-up headshot portraits for all 12 Unknown Universe characters."""
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "fighters", "portraits")
QA_DIR = r"C:\Users\analo\.gemini\antigravity\brain\87e31531-a6e7-4a80-8db4-908b541021ff\scratch"
SIZE = 256

# Each entry: (id, rel_src_path, norm_crop_box (x0, y0, x1, y1), accent_rgb, optional_bg_for_alpha, flip_x)
# Carefully framed around each character's head, face, eyes & upper shoulders (classic SF2 select headshot!)
PORTRAIT_SPECS = [
    # === PLAYABLE FIGHTERS (5) ===
    ("xgod", "public/cards/xgod-current-v2.webp", (0.14, 0.145, 0.56, 0.425), (132, 247, 41), None, False),
    ("killer_kai", "public/cards/killer-kai-card-v2.webp", (0.21, 0.14, 0.59, 0.395), (34, 238, 255), None, False),
    ("nico", "public/cards/nico-card.png", (0.165, 0.145, 0.505, 0.375), (250, 204, 21), None, False),
    ("barrett", "public/cards/barrett-card.png", (0.29, 0.16, 0.62, 0.38), (251, 146, 60), None, False),
    ("zgod", "public/cards/z-god-card.png", (0.24, 0.225, 0.76, 0.57), (244, 114, 182), None, False),

    # === UPCOMING / LOCKED ROSTER (7) ===
    ("ezra", "public/cards/ezra-card.png", (0.165, 0.165, 0.505, 0.395), (249, 115, 22), None, False),
    ("elytron", "public/cards/kaden-card.png", (0.16, 0.158, 0.51, 0.392), (250, 204, 21), None, False),
    ("teleportation_c", "public/cards/teleportation-c-card.png", (0.14, 0.165, 0.52, 0.42), (168, 85, 247), None, False),
    ("shadow_kid", "public/cards/shadow-kid-card-v1.png", (0.17, 0.155, 0.54, 0.40), (192, 132, 252), None, False),
    ("turkey_king", "public/cards/turkey-king-card.png", (0.21, 0.142, 0.51, 0.342), (245, 158, 11), None, False),
    ("killer_klause", "public/seasonal/christmas-v1/killer-klause/portrait.webp", (0.10, 0.01, 0.62, 0.47), (239, 68, 68), (28, 38, 58), False),
    ("void_regent", "public/bosses/void_regent_walk_v3.png", (0.052, 0.015, 0.152, 0.285), (168, 85, 247), (24, 14, 44), True),
]


def make_arcade_backdrop(size, accent_rgb, base_rgb):
    """Creates a dramatic diagonal Street Fighter arcade radial backdrop behind transparent sprites."""
    bg = Image.new("RGBA", (size, size), (*base_rgb, 255))
    draw = ImageDraw.Draw(bg)
    cx, cy = size * 0.5, size * 0.48
    for r in range(size, 0, -4):
        t = r / size
        col = (
            int(base_rgb[0] * t + accent_rgb[0] * (1 - t) * 0.65),
            int(base_rgb[1] * t + accent_rgb[1] * (1 - t) * 0.65),
            int(base_rgb[2] * t + accent_rgb[2] * (1 - t) * 0.65),
            255,
        )
        draw.ellipse((cx - r * 0.72, cy - r * 0.72, cx + r * 0.72, cy + r * 0.72), fill=col)
    return bg


def apply_arcade_vignette(img):
    """Adds a crisp subtle edge vignette so close-up headshots read boldly in the select grid."""
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.rectangle((0, 0, w - 1, h - 1), fill=72)
    d.ellipse((14, 10, w - 14, h - 10), fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=22))
    shade = Image.new("RGBA", (w, h), (10, 8, 22, 255))
    shade.putalpha(mask)
    return Image.alpha_composite(img.convert("RGBA"), shade)


def build_all():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(QA_DIR, exist_ok=True)

    qa_cols, qa_rows = 6, 2
    pad = 12
    qa_w = qa_cols * SIZE + (qa_cols + 1) * pad
    qa_h = qa_rows * SIZE + (qa_rows + 1) * pad
    qa_sheet = Image.new("RGB", (qa_w, qa_h), (14, 11, 28))

    for idx, (cid, rel_src, norm_box, accent, alpha_bg, flip_x) in enumerate(PORTRAIT_SPECS):
        src_path = os.path.join(ROOT, rel_src)
        im = Image.open(src_path).convert("RGBA")
        w, h = im.size
        x0 = int(round(norm_box[0] * w))
        y0 = int(round(norm_box[1] * h))
        x1 = int(round(norm_box[2] * w))
        y1 = int(round(norm_box[3] * h))

        # Force exact square crop around box center so aspect ratio is never distorted!
        cx = (x0 + x1) * 0.5
        cy = (y0 + y1) * 0.5
        side = max(x1 - x0, y1 - y0)
        sx0 = max(0, min(w - side, int(round(cx - side * 0.5))))
        sy0 = max(0, min(h - side, int(round(cy - side * 0.5))))
        sx1 = min(w, sx0 + int(round(side)))
        sy1 = min(h, sy0 + int(round(side)))

        crop = im.crop((sx0, sy0, sx1, sy1))
        if flip_x:
            crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        crop = crop.resize((SIZE, SIZE), Image.Resampling.LANCZOS)

        if alpha_bg is not None:
            bg = make_arcade_backdrop(SIZE, accent, alpha_bg)
            crop = Image.alpha_composite(bg, crop)

        # Gentle contrast/color pop for arcade punch
        rgb = crop.convert("RGB")
        rgb = ImageEnhance.Contrast(rgb).enhance(1.06)
        rgb = ImageEnhance.Color(rgb).enhance(1.08)
        final_img = apply_arcade_vignette(rgb).convert("RGB")

        out_path = os.path.join(OUT_DIR, f"{cid}.webp")
        final_img.save(out_path, "WEBP", quality=92, method=6)
        print(f"[Headshot] {cid:16s} -> {out_path} ({os.path.getsize(out_path)} bytes)")

        col = idx % qa_cols
        row = idx // qa_cols
        qa_sheet.paste(final_img, (pad + col * (SIZE + pad), pad + row * (SIZE + pad)))

    qa_path = os.path.join(QA_DIR, "headshots_qa.png")
    qa_sheet.save(qa_path, "PNG")
    print(f"\n[QA] Saved 6x2 headshots QA contact sheet: {qa_path}")


if __name__ == "__main__":
    build_all()
